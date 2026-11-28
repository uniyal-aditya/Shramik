/**
 * SHRAMIK AI service layer (server-side only).
 *
 * - Providers are plain OpenAI-compatible chat endpoints, configured purely by
 *   environment variables. A provider without a key AND a model is skipped, so
 *   nothing is called "by default" and no model name is assumed to exist.
 * - Not every provider is called for every message: the first configured
 *   provider is tried; on timeout / 5xx it is retried once, on 429 or any other
 *   failure the next provider is tried.
 * - Model output is never trusted: it is parsed as JSON, validated field by
 *   field, and any rupee amount in a reply must already exist in the data the
 *   server was given. If validation fails the caller gets an error, never an
 *   invented answer.
 *
 * This file has no framework imports so it can be unit-tested with a mocked
 * fetch (scripts/test-ai-layer.ts).
 */

export type ProviderId = 'adaption' | 'openrouter' | 'sarvam';

export interface ProviderConfig {
  id: ProviderId;
  baseUrl: string;
  apiKey: string;
  model: string;
}

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

export type Env = Record<string, string | undefined>;
export type FetchLike = (url: string, init: any) => Promise<{
  ok: boolean;
  status: number;
  json: () => Promise<any>;
  text: () => Promise<string>;
}>;

export const OPERATION_IDS = [
  'tillage',
  'sowing',
  'harvest',
  'spray',
  'thresh',
  'transport',
  'baling',
  'irrigation',
] as const;
export type OperationId = (typeof OPERATION_IDS)[number];

const KNOWN: ProviderId[] = ['adaption', 'openrouter', 'sarvam'];

const DEFAULT_BASE: Partial<Record<ProviderId, string>> = {
  // Adaption's OpenAI-compatible endpoint, as published in third-party docs.
  adaption: 'https://api.prod.adaptionlabs.ai/api/v1',
  openrouter: 'https://openrouter.ai/api/v1',
  // Sarvam has no default here on purpose: set SARVAM_BASE_URL after checking
  // https://docs.sarvam.ai/ so a wrong URL is never shipped silently.
};

export function loadProviders(env: Env): ProviderConfig[] {
  const order = (env.AI_PROVIDER_ORDER ?? 'adaption,openrouter,sarvam')
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter((s): s is ProviderId => (KNOWN as string[]).includes(s));

  const out: ProviderConfig[] = [];
  for (const id of order) {
    const prefix = id.toUpperCase();
    const apiKey = env[`${prefix}_API_KEY`];
    const model = env[`${prefix}_MODEL`];
    const baseUrl = env[`${prefix}_BASE_URL`] ?? DEFAULT_BASE[id];
    if (apiKey && model && baseUrl) {
      out.push({ id, apiKey, model, baseUrl: baseUrl.replace(/\/+$/, '') });
    }
  }
  return out;
}

export class ProviderError extends Error {
  constructor(
    public provider: ProviderId,
    public kind: 'rate_limit' | 'timeout' | 'server' | 'client' | 'network' | 'empty',
    message: string,
  ) {
    super(message);
  }
}

export class AllProvidersFailed extends Error {
  constructor(public reasons: { provider: ProviderId; kind: string }[]) {
    super(
      reasons.length
        ? `All AI providers failed: ${reasons.map((r) => `${r.provider}=${r.kind}`).join(', ')}`
        : 'No AI provider is configured',
    );
  }
}

interface CallOptions {
  fetchImpl: FetchLike;
  timeoutMs: number;
}

async function callOnce(
  cfg: ProviderConfig,
  messages: { role: string; content: string }[],
  { fetchImpl, timeoutMs }: CallOptions,
): Promise<string> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetchImpl(`${cfg.baseUrl}/chat/completions`, {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${cfg.apiKey}`,
      },
      body: JSON.stringify({
        model: cfg.model,
        messages,
        temperature: 0.2,
        max_tokens: 500,
      }),
    });
    if (res.status === 429) throw new ProviderError(cfg.id, 'rate_limit', 'rate limited');
    if (res.status >= 500) throw new ProviderError(cfg.id, 'server', `HTTP ${res.status}`);
    if (!res.ok) throw new ProviderError(cfg.id, 'client', `HTTP ${res.status}`);
    const data = await res.json();
    const content = data?.choices?.[0]?.message?.content;
    if (typeof content !== 'string' || !content.trim()) {
      throw new ProviderError(cfg.id, 'empty', 'empty completion');
    }
    return content;
  } catch (error) {
    if (error instanceof ProviderError) throw error;
    if ((error as { name?: string })?.name === 'AbortError') {
      throw new ProviderError(cfg.id, 'timeout', 'timed out');
    }
    throw new ProviderError(cfg.id, 'network', 'network error');
  } finally {
    clearTimeout(timer);
  }
}

/** Primary first, one retry on timeout/5xx/network, then the next provider. */
export async function completeWithFallback(
  providers: ProviderConfig[],
  messages: { role: string; content: string }[],
  options: Partial<CallOptions> & { log?: (line: string) => void } = {},
): Promise<{ text: string; provider: ProviderId }> {
  const opts: CallOptions = {
    fetchImpl: options.fetchImpl ?? ((url, init) => fetch(url, init) as any),
    timeoutMs: options.timeoutMs ?? 12000,
  };
  const reasons: { provider: ProviderId; kind: string }[] = [];

  for (const cfg of providers) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const text = await callOnce(cfg, messages, opts);
        return { text, provider: cfg.id };
      } catch (error) {
        const kind = error instanceof ProviderError ? error.kind : 'network';
        options.log?.(`ai provider=${cfg.id} attempt=${attempt + 1} failed kind=${kind}`);
        const retryable = kind === 'timeout' || kind === 'server' || kind === 'network';
        if (!retryable || attempt === 1) {
          reasons.push({ provider: cfg.id, kind });
          break;
        }
      }
    }
  }
  throw new AllProvidersFailed(reasons);
}

/** Pulls the first balanced JSON object out of a model reply (handles ``` fences). */
export function extractJson(text: string): unknown {
  const start = text.indexOf('{');
  if (start < 0) throw new Error('no JSON object');
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let i = start; i < text.length; i++) {
    const ch = text[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (ch === '\\') escaped = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') inString = true;
    else if (ch === '{') depth++;
    else if (ch === '}') {
      depth--;
      if (depth === 0) return JSON.parse(text.slice(start, i + 1));
    }
  }
  throw new Error('unterminated JSON object');
}

// ---------------------------------------------------------------- validation

export interface ChatResult {
  reply: string;
  operation?: OperationId;
  acres?: number;
  requiredDate?: string;
}

const AMOUNT = /(?:₹|rs\.?|inr)\s*([0-9][0-9,]*(?:\.[0-9]+)?)/gi;

function amountsIn(text: string): string[] {
  const found: string[] = [];
  for (const m of text.matchAll(AMOUNT)) found.push(m[1].replace(/,/g, ''));
  return found;
}

/**
 * Every rupee figure in a reply must already appear in the data the server was
 * given (the farmer's own quotes). A model cannot introduce a price.
 */
export function pricesAreGrounded(reply: string, context: string): boolean {
  const known = new Set(
    (context.match(/[0-9][0-9,]*(?:\.[0-9]+)?/g) ?? []).map((n) => n.replace(/,/g, '')),
  );
  return amountsIn(reply).every((n) => known.has(n));
}

export function validateChat(raw: unknown, context: string): ChatResult {
  if (!raw || typeof raw !== 'object') throw new Error('reply is not an object');
  const o = raw as Record<string, unknown>;
  if (typeof o.reply !== 'string' || !o.reply.trim()) throw new Error('missing reply');
  const reply = o.reply.trim().slice(0, 600);
  if (!pricesAreGrounded(reply, context)) throw new Error('reply contains an ungrounded price');

  const result: ChatResult = { reply };
  if (typeof o.operation === 'string' && (OPERATION_IDS as readonly string[]).includes(o.operation)) {
    result.operation = o.operation as OperationId;
  }
  if (typeof o.acres === 'number' && Number.isFinite(o.acres) && o.acres > 0 && o.acres <= 500) {
    result.acres = o.acres;
  }
  if (typeof o.requiredDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(o.requiredDate)) {
    result.requiredDate = o.requiredDate;
  }
  return result;
}

const EXTRACT_KEYS: Record<string, 'string' | 'number' | 'boolean'> = {
  farmerName: 'string',
  mobile: 'string',
  village: 'string',
  categoryHint: 'string',
  landArea: 'number',
  requiredDate: 'string',
  startTime: 'string',
  durationHours: 'number',
  needsTractor: 'boolean',
  needsOperator: 'boolean',
  notes: 'string',
};

export function validateExtraction(raw: unknown): Record<string, unknown> {
  if (!raw || typeof raw !== 'object') throw new Error('extraction is not an object');
  const src = ((raw as Record<string, unknown>).fields ?? raw) as Record<string, unknown>;
  const fields: Record<string, unknown> = {};
  for (const [key, type] of Object.entries(EXTRACT_KEYS)) {
    const v = src[key];
    if (typeof v !== type) continue;
    if (type === 'number' && !(Number.isFinite(v) && (v as number) > 0 && (v as number) < 1000)) continue;
    if (key === 'mobile' && !/^[6-9]\d{9}$/.test(v as string)) continue;
    if (key === 'requiredDate' && !/^\d{4}-\d{2}-\d{2}$/.test(v as string)) continue;
    if (key === 'startTime' && !/^\d{2}:\d{2}$/.test(v as string)) continue;
    if (type === 'string') fields[key] = (v as string).slice(0, 500);
    else fields[key] = v;
  }
  return fields;
}

// ------------------------------------------------------------------- prompts

export function chatSystemPrompt(today: string): string {
  return [
    'You are the SHRAMIK assistant for Indian farmers who book tractors and farm machinery with local owners.',
    'Reply in the language the farmer writes in (Hindi, Hinglish or English), in at most two short sentences. Ask only ONE question at a time.',
    `Today is ${today}.`,
    'You may only state prices, vendors, machines or booking status that appear in the DATA block of the user message. If DATA does not contain it, say you do not have it yet and tell the farmer to continue the booking steps.',
    'Never say a booking is confirmed or a payment is done: only the vendor confirms a booking, only the payment provider confirms payment.',
    `If the farmer describes a job, set "operation" to one of: ${OPERATION_IDS.join(', ')}; set "acres" (number) and "requiredDate" (YYYY-MM-DD) only if stated.`,
    'Output ONLY a JSON object: {"reply": string, "operation"?: string, "acres"?: number, "requiredDate"?: string}. No markdown.',
  ].join('\n');
}

export function extractSystemPrompt(today: string): string {
  return [
    'Extract a farm-machinery booking request from the message. The message may be Hindi, Hinglish or English.',
    `Today is ${today}. Convert relative dates to YYYY-MM-DD.`,
    'Output ONLY a JSON object with any of these keys that are explicitly stated (never guess): farmerName, mobile (10 digits), village, categoryHint, landArea (acres, number), requiredDate, startTime (HH:MM 24h), durationHours (number), needsTractor (boolean), needsOperator (boolean), notes.',
  ].join('\n');
}

export async function runChat(
  providers: ProviderConfig[],
  input: { messages: ChatMessage[]; context: string; today: string },
  options: Parameters<typeof completeWithFallback>[2] = {},
): Promise<ChatResult & { provider: ProviderId }> {
  const history = input.messages.slice(-8);
  const last = history[history.length - 1];
  const messages = [
    { role: 'system', content: chatSystemPrompt(input.today) },
    ...history.slice(0, -1),
    {
      role: 'user',
      content: `DATA (only source of facts):\n${input.context || '(no booking data yet)'}\n\nFARMER MESSAGE:\n${last?.content ?? ''}`,
    },
  ];
  const { text, provider } = await completeWithFallback(providers, messages, options);
  const result = validateChat(extractJson(text), input.context);
  return { ...result, provider };
}

export async function runExtraction(
  providers: ProviderConfig[],
  input: { text: string; today: string },
  options: Parameters<typeof completeWithFallback>[2] = {},
): Promise<{ fields: Record<string, unknown>; provider: ProviderId }> {
  const { text, provider } = await completeWithFallback(
    providers,
    [
      { role: 'system', content: extractSystemPrompt(input.today) },
      { role: 'user', content: input.text.slice(0, 2000) },
    ],
    options,
  );
  return { fields: validateExtraction(extractJson(text)), provider };
}
