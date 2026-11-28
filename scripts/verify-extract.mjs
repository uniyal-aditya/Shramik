/**
 * Offline checks for api/extract.js — no provider key and no network needed.
 *
 *   node scripts/verify-extract.mjs
 *
 * Stubs global fetch with a fake chat-completions response, so the handler runs
 * end to end: method/task/body validation, provider retry, JSON parsing, and the
 * per-field validation that keeps a bad model answer out of the booking form.
 */
import handler, { asCategory, normaliseFields, parseModelJson } from '../api/extract.js';

let passed = 0;
const failures = [];

function check(name, condition, detail) {
  if (condition) {
    passed += 1;
    console.log(`PASS  ${name}`);
  } else {
    failures.push(name);
    console.log(`FAIL  ${name}${detail ? `  ->  ${detail}` : ''}`);
  }
}

function mockRes() {
  const res = {
    statusCode: 0,
    headers: {},
    body: undefined,
    status(code) {
      this.statusCode = code;
      return this;
    },
    setHeader(key, value) {
      this.headers[key.toLowerCase()] = value;
      return this;
    },
    end(payload) {
      this.body = payload;
      return this;
    },
  };
  return res;
}

const run = async (method, body, { origin } = {}) => {
  const req = { method, body, headers: origin ? { origin } : {} };
  const res = mockRes();
  await handler(req, res);
  return { status: res.statusCode, headers: res.headers, body: res.body ? JSON.parse(res.body) : undefined };
};

const reply = (content) => ({
  ok: true,
  status: 200,
  json: async () => ({ choices: [{ message: { content } }] }),
});

const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());

/* ---------------------------------------------------------------- pure helpers */

check('parses plain JSON', parseModelJson('{"fields":{"mobile":"9812345670"}}')?.fields?.mobile === '9812345670');
check(
  'parses fenced JSON',
  parseModelJson('```json\n{"fields":{"village":"Raipur"}}\n```')?.fields?.village === 'Raipur',
);
check('rejects prose', parseModelJson('I think the farmer said tomorrow') === null);

check('category alias', asCategory('Super Seeder') === 'super_seeder');
check('category id passthrough', asCategory('rotavator') === 'rotavator');
check('unknown category', asCategory('laser leveller') === undefined);

const cleaned = normaliseFields(
  {
    farmerName: '  Mohan Singh ',
    mobile: '+91 98123 45670',
    village: 'Raipur',
    categoryHint: 'Rotavator',
    landArea: '2.5 acres',
    requiredDate: today,
    startTime: '7:05',
    durationHours: 99,
    needsOperator: 'yes',
    source: 'WhatsApp',
    notes: 'x'.repeat(400),
    madeUpField: 'ignored',
  },
  today,
);

check('trims name', cleaned.fields.farmerName === 'Mohan Singh');
check('normalises mobile', cleaned.fields.mobile === '9812345670');
check('maps category', cleaned.fields.categoryHint === 'rotavator');
check('parses acreage from string', cleaned.fields.landArea === 2.5);
check('pads time', cleaned.fields.startTime === '07:05');
check('drops out-of-range hours', cleaned.fields.durationHours === undefined);
check('coerces "yes"', cleaned.fields.needsOperator === true);
check('lowercases source', cleaned.fields.source === 'whatsapp');
check('caps notes', cleaned.fields.notes?.length === 200);
check('ignores unknown keys', !('madeUpField' in cleaned.fields));

const rejected = normaliseFields(
  { mobile: '12345', requiredDate: '2020-01-01', landArea: -4, categoryHint: 'hovercraft' },
  today,
);
check('rejects short mobile', rejected.fields.mobile === undefined);
check('rejects past date', rejected.fields.requiredDate === undefined);
check('rejects negative area', rejected.fields.landArea === undefined);
check(
  'warns about each bad value',
  ['mobile number', 'Date', 'Field size'].every((word) =>
    rejected.warnings.some((warning) => warning.includes(word)),
  ) && rejected.warnings.some((warning) => warning.includes('Machinery type')),
  rejected.warnings.join(' | '),
);

/* -------------------------------------------------------------------- handler */

delete process.env.AI_API_KEY;
delete process.env.OPENAI_API_KEY;

check('GET is rejected', (await run('GET', undefined)).status === 405);
check(
  'wrong task is rejected',
  (await run('POST', { text: 'rotavator 2 acre kal', task: 'summarise' })).status === 400,
);
check('empty text is rejected', (await run('POST', { text: '   ', task: 'extract_booking' })).status === 400);
check('oversized text is rejected', (await run('POST', { text: 'a'.repeat(5000), task: 'extract_booking' })).status === 413);

const unconfigured = await run('POST', { text: 'rotavator 2 acre kal', task: 'extract_booking' });
check('missing key returns 503, not a crash', unconfigured.status === 503, unconfigured.body?.error);

// With a key, the provider is stubbed.
process.env.AI_API_KEY = 'test-key';
process.env.AI_BASE_URL = 'https://provider.invalid/v1';
process.env.AI_MODEL = 'test-model';

globalThis.fetch = async () =>
  reply(
    JSON.stringify({
      fields: {
        farmerName: 'Mohan Singh',
        mobile: '+91 98123 45670',
        village: 'Raipur',
        categoryHint: 'Rotavator',
        landArea: '2 acre',
        requiredDate: today,
        needsOperator: true,
      },
      warnings: ['Date taken from "kal".'],
    }),
  );

const happy = await run('POST', {
  text: 'Mohan Singh, Raipur, rotavator 2 acre kal subah, operator bhi chahiye',
  task: 'extract_booking',
});
check('happy path returns 200', happy.status === 200, happy.body?.error);
check('happy path has fields', typeof happy.body?.fields === 'object');
check('happy path has warnings array', Array.isArray(happy.body?.warnings));
check(
  'response contains only the allowed keys',
  Object.keys(happy.body?.fields ?? {}).every((key) =>
    ['farmerName', 'mobile', 'village', 'categoryHint', 'landArea', 'requiredDate', 'startTime', 'durationHours', 'needsTractor', 'needsOperator', 'source', 'notes'].includes(key),
  ),
);

// 400 from the provider triggers the plain retry, then succeeds.
let attempts = 0;
globalThis.fetch = async (_url, options) => {
  attempts += 1;
  const payload = JSON.parse(options.body);
  if (attempts === 1 && 'response_format' in payload) {
    return { ok: false, status: 400, json: async () => ({ error: 'unsupported response_format' }) };
  }
  return reply(JSON.stringify({ fields: { village: 'Raipur', mobile: '9812345670' }, warnings: [] }));
};
const retried = await run('POST', { text: 'Raipur 9812345670 rotavator', task: 'extract_booking' });
check('retries without json mode on 400', attempts === 2 && retried.status === 200, `${attempts} attempt(s)`);

globalThis.fetch = async () => reply('Sorry, I cannot help with that.');
check(
  'unparseable model output is a 502',
  (await run('POST', { text: 'rotavator', task: 'extract_booking' })).status === 502,
);

globalThis.fetch = async () => ({ ok: false, status: 500, json: async () => ({}) });
check(
  'provider failure is a 502',
  (await run('POST', { text: 'rotavator', task: 'extract_booking' })).status === 502,
);

globalThis.fetch = async () => {
  const error = new Error('aborted');
  error.name = 'AbortError';
  throw error;
};
check(
  'timeout is a 504',
  (await run('POST', { text: 'rotavator', task: 'extract_booking' })).status === 504,
);

globalThis.fetch = async () => reply(JSON.stringify({ fields: { village: 'Raipur' } }));
const cors = await run('POST', { text: 'rotavator', task: 'extract_booking' }, { origin: 'https://evil.example' });
check('foreign origin gets no CORS header', cors.headers['access-control-allow-origin'] === undefined);

process.env.AI_PROXY_ALLOWED_ORIGINS = 'http://localhost:5173';
const allowed = await run('POST', { text: 'rotavator', task: 'extract_booking' }, { origin: 'http://localhost:5173' });
check('allowed origin is echoed', allowed.headers['access-control-allow-origin'] === 'http://localhost:5173');
check('response is not cached', allowed.headers['cache-control'] === 'no-store');

console.log(`\n${passed}/${passed + failures.length} checks passed`);
if (failures.length) {
  console.log(`failed: ${failures.join(', ')}`);
  process.exit(1);
}
