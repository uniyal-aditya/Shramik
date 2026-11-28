import type { BookingSource } from '../types';
import { addDays, todayISO } from '../utils/dates';

/**
 * AI booking request extraction.
 *
 * Provider independence: if VITE_AI_PROXY_URL is configured, the request is sent
 * to that server-side proxy which holds the provider API key. The browser never
 * sees a key. Without a configured proxy the deterministic local parser is used
 * and the UI says so — no invented AI output is ever presented.
 */

export interface ExtractedDraft {
  farmerName?: string;
  mobile?: string;
  village?: string;
  categoryHint?: string;
  landArea?: number;
  requiredDate?: string;
  startTime?: string;
  durationHours?: number;
  needsTractor?: boolean;
  needsOperator?: boolean;
  source?: BookingSource;
  notes?: string;
}

export interface ExtractionResult {
  fields: ExtractedDraft;
  provider: 'proxy' | 'local-rules';
  warnings: string[];
}

const PROXY_URL = import.meta.env.VITE_AI_PROXY_URL as string | undefined;

export function aiConfigured(): boolean {
  return Boolean(PROXY_URL);
}

const KEYWORDS: { id: string; words: string[] }[] = [
  { id: 'super_seeder', words: ['super seeder', 'super-seeder', 'सुपर सीडर'] },
  { id: 'happy_seeder', words: ['happy seeder', 'happy-seeder', 'हैप्पी सीडर'] },
  { id: 'combine_harvester', words: ['combine', 'harvester', 'हार्वेस्टर'] },
  { id: 'rotavator', words: ['rotavator', 'rotavater', 'रोटावेटर'] },
  { id: 'power_tiller', words: ['power tiller', 'tiller', 'टिलर'] },
  { id: 'sprayer', words: ['sprayer', 'spray', 'स्प्रेयर'] },
  { id: 'thresher', words: ['thresher', 'थ्रेशर'] },
  { id: 'cultivator', words: ['cultivator', 'कल्टीवेटर'] },
  { id: 'tractor', words: ['tractor', 'ट्रैक्टर'] },
];

const WEEKDAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];

const NUM_WORDS: Record<string, number> = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  ek: 1, do: 2, teen: 3, char: 4,
};

function parseArea(text: string): number | undefined {
  const m = text.match(/(\d+(?:\.\d+)?)\s*(?:acre|acres|एकड़)/i);
  if (m) return Number(m[1]);
  const word = text
    .toLowerCase()
    .match(/\b(one|two|three|four|five|six|seven|eight|nine|ten)\s*(?:acre|acres)/);
  if (word) return NUM_WORDS[word[1]];
  const bigha = text.match(/(\d+(?:\.\d+)?)\s*(?:bigha|bighas)/i);
  if (bigha) return Math.round(Number(bigha[1]) * 0.4 * 10) / 10;
  return undefined;
}

function parseDate(text: string): string | undefined {
  const lower = text.toLowerCase();
  const today = todayISO();
  if (/\btoday\b|आज/.test(lower)) return today;
  if (/\btomorrow\b|कल/.test(lower)) return addDays(today, 1);
  if (/\bday after tomorrow\b|परसों/.test(lower)) return addDays(today, 2);
  const iso = lower.match(/\b(\d{4}-\d{2}-\d{2})\b/);
  if (iso) return iso[1];
  const dmy = lower.match(/\b(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})\b/);
  if (dmy) {
    const year = dmy[3].length === 2 ? `20${dmy[3]}` : dmy[3];
    return `${year}-${dmy[2].padStart(2, '0')}-${dmy[1].padStart(2, '0')}`;
  }
  for (let i = 0; i < WEEKDAYS.length; i++) {
    if (lower.includes(WEEKDAYS[i])) {
      const now = new Date();
      const diff = (i - now.getDay() + 7) % 7 || 7;
      return addDays(today, diff);
    }
  }
  const nextWeek = lower.match(/next week/);
  if (nextWeek) return addDays(today, 7);
  return undefined;
}

function parseTime(text: string): { startTime?: string; durationHours?: number } {
  const lower = text.toLowerCase();
  let startTime: string | undefined;
  const explicit = lower.match(/(\d{1,2})(?::(\d{2}))?\s*(am|pm)/);
  if (explicit) {
    let hour = Number(explicit[1]) % 12;
    if (explicit[3] === 'pm') hour += 12;
    startTime = `${String(hour).padStart(2, '0')}:${explicit[2] ?? '00'}`;
  } else if (/\bmorning\b|सुबह/.test(lower)) startTime = '08:00';
  else if (/\bafternoon\b|दोपहर/.test(lower)) startTime = '13:00';
  else if (/\bevening\b|शाम/.test(lower)) startTime = '16:00';

  let durationHours: number | undefined;
  const hrs = lower.match(/(\d+)\s*(?:hour|hours|hrs|घंटे)/);
  if (hrs) durationHours = Number(hrs[1]);
  else if (/full day|whole day|पूरा दिन/.test(lower)) durationHours = 8;
  else if (/\bhalf day\b/.test(lower)) durationHours = 4;
  return { startTime, durationHours };
}

function parseName(text: string): string | undefined {
  const labelled = text.match(/(?:farmer|customer|name)\s*[:\-]\s*([A-Za-z\u0900-\u097F][A-Za-z\u0900-\u097F ]{2,40})/i);
  if (labelled) return labelled[1].trim();
  const pattern = text.match(
    /([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)\s+(?:from|of|resident of|se|ke|ki)\s+([A-Z][A-Za-z]+)/,
  );
  if (pattern) return pattern[1];
  const wants = text.match(/^([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)\s+(?:needs|wants|requires|booked|called)/);
  if (wants) return wants[1];
  return undefined;
}

function parseVillage(text: string): string | undefined {
  const labelled = text.match(/village\s*[:\-]\s*([A-Za-z\u0900-\u097F][A-Za-z\u0900-\u097F ]{2,40})/i);
  if (labelled) return labelled[1].trim();
  const from = text.match(/(?:from|resident of)\s+([A-Z][A-Za-z]+)/);
  if (from) return from[1];
  return undefined;
}

export function localExtract(text: string): ExtractionResult {
  const warnings: string[] = [];
  const fields: ExtractedDraft = {};

  const name = parseName(text);
  if (name) fields.farmerName = name;
  else warnings.push('Farmer name could not be identified — please fill it in.');

  const mobile = text.match(/\b([6-9]\d{9})\b/);
  if (mobile) fields.mobile = mobile[1];
  else warnings.push('No 10-digit mobile number found.');

  const village = parseVillage(text);
  if (village) fields.village = village;
  else warnings.push('Village could not be identified.');

  const lower = text.toLowerCase();
  const match = KEYWORDS.find((k) => k.words.some((w) => lower.includes(w)));
  if (match) fields.categoryHint = match.id;
  else warnings.push('Machinery type was not recognised.');

  const area = parseArea(text);
  if (area) fields.landArea = area;
  else warnings.push('Land area was not mentioned.');

  const date = parseDate(text);
  if (date) fields.requiredDate = date;
  else warnings.push('Date was not mentioned — please choose one.');

  const { startTime, durationHours } = parseTime(text);
  if (startTime) fields.startTime = startTime;
  if (durationHours) fields.durationHours = durationHours;

  fields.needsTractor = /tractor/i.test(text) && !/no tractor|without tractor/i.test(text);
  fields.needsOperator = /driver|operator|चालक/i.test(text);

  const source: BookingSource = /whatsapp/i.test(text)
    ? 'whatsapp'
    : /call|phoned|phone/i.test(text)
      ? 'phone'
      : /walk[- ]?in|visited/i.test(text)
        ? 'walk_in'
        : 'phone';
  fields.source = source;
  fields.notes = text.trim().slice(0, 500);

  return { fields, provider: 'local-rules', warnings };
}

const ALLOWED_KEYS = new Set([
  'farmerName', 'mobile', 'village', 'categoryHint', 'landArea', 'requiredDate',
  'startTime', 'durationHours', 'needsTractor', 'needsOperator', 'source', 'notes',
]);

/** Sends the text to the configured server-side proxy. Throws on failure. */
export async function extractBookingRequest(text: string): Promise<ExtractionResult> {
  if (!PROXY_URL) return localExtract(text);
  try {
    const res = await fetch(PROXY_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, task: 'extract_booking' }),
    });
    if (!res.ok) throw new Error(`Proxy responded ${res.status}`);
    const data = (await res.json()) as { fields?: Record<string, unknown>; warnings?: string[] };
    const fields: ExtractedDraft = {};
    for (const [key, value] of Object.entries(data.fields ?? {})) {
      if (ALLOWED_KEYS.has(key)) {
        (fields as Record<string, unknown>)[key] = value;
      }
    }
    return {
      fields,
      provider: 'proxy',
      warnings: data.warnings ?? ['Please verify every extracted field before saving.'],
    };
  } catch (error) {
    const fallback = localExtract(text);
    return {
      ...fallback,
      warnings: [
        `AI proxy unavailable (${error instanceof Error ? error.message : 'request failed'}). Local parser used instead.`,
        ...fallback.warnings,
      ],
    };
  }
}

export function summariseRequests(
  rows: { farmerName: string; village: string; category: string; requiredDate: string }[],
): string {
  if (rows.length === 0) return 'No pending requests.';
  const byCategory = new Map<string, number>();
  for (const r of rows) byCategory.set(r.category, (byCategory.get(r.category) ?? 0) + 1);
  const parts = Array.from(byCategory.entries()).map(([name, count]) => `${count} × ${name}`);
  return `${rows.length} requests pending: ${parts.join(', ')}. Earliest requirement ${rows
    .map((r) => r.requiredDate)
    .sort()[0]}.`;
}
