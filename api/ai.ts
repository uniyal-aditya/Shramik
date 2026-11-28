/**
 * POST /api/ai — the server-side proxy behind VITE_AI_PROXY_URL (set it to /api/ai).
 *
 * Tasks:
 *   { task: 'extract_booking', text }                  -> { fields, provider, warnings }
 *   { task: 'chat', messages: [{role, content}], context } -> { reply, operation?, acres?, requiredDate?, provider }
 *
 * API keys are read from server environment variables only. On any failure the
 * response is an error with a stable code; the browser then falls back to its
 * local rules and says so. Nothing is ever fabricated here.
 */
import { AllProvidersFailed, loadProviders, runChat, runExtraction, type ChatMessage } from './_lib/ai';

const WINDOW_MS = 60_000;
const MAX_PER_WINDOW = 20;
const hits = new Map<string, number[]>();

/** Best-effort per-instance limiter; serverless instances do not share memory. */
function limited(ip: string): boolean {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  recent.push(now);
  hits.set(ip, recent);
  return recent.length > MAX_PER_WINDOW;
}

function send(res: any, status: number, body: unknown) {
  res.status(status).setHeader('Cache-Control', 'no-store').json(body);
}

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') return send(res, 405, { error: 'method_not_allowed' });

  const ip = String(req.headers?.['x-forwarded-for'] ?? 'unknown').split(',')[0].trim();
  if (limited(ip)) return send(res, 429, { error: 'too_many_requests' });

  const body = typeof req.body === 'string' ? safeParse(req.body) : req.body;
  if (!body || typeof body !== 'object') return send(res, 400, { error: 'bad_request' });
  if (JSON.stringify(body).length > 12_000) return send(res, 413, { error: 'too_large' });

  const env = (globalThis as any).process?.env ?? {};
  const providers = loadProviders(env);
  if (providers.length === 0) return send(res, 503, { error: 'ai_not_configured' });

  const today = new Date().toISOString().slice(0, 10);
  const log = (line: string) => console.warn(line);

  try {
    if (body.task === 'extract_booking' && typeof body.text === 'string') {
      const out = await runExtraction(providers, { text: body.text, today }, { log });
      return send(res, 200, {
        fields: out.fields,
        provider: out.provider,
        warnings: ['Please verify every extracted field before saving.'],
      });
    }

    if (body.task === 'chat' && Array.isArray(body.messages)) {
      const messages: ChatMessage[] = body.messages
        .filter(
          (m: any) =>
            m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string',
        )
        .map((m: any) => ({ role: m.role, content: m.content.slice(0, 600) }));
      if (messages.length === 0 || messages[messages.length - 1].role !== 'user') {
        return send(res, 400, { error: 'bad_request' });
      }
      const context = typeof body.context === 'string' ? body.context.slice(0, 4000) : '';
      const out = await runChat(providers, { messages, context, today }, { log });
      return send(res, 200, out);
    }

    return send(res, 400, { error: 'unknown_task' });
  } catch (error) {
    log(`ai request failed: ${error instanceof Error ? error.message : 'unknown'}`);
    if (error instanceof AllProvidersFailed) return send(res, 502, { error: 'ai_unavailable' });
    return send(res, 502, { error: 'ai_invalid_response' });
  }
}

function safeParse(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}
