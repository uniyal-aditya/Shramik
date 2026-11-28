// Run: npx tsx scripts/test-ai-layer.ts   (no network, no keys; fetch is mocked)
import assert from 'node:assert/strict';
import {
  AllProvidersFailed,
  completeWithFallback,
  extractJson,
  loadProviders,
  pricesAreGrounded,
  runChat,
  validateExtraction,
  type FetchLike,
  type ProviderConfig,
} from '../api/_lib/ai';

const P = (id: any): ProviderConfig => ({ id, baseUrl: `https://${id}.test/v1`, apiKey: 'k', model: 'm' });
const reply = (content: string): FetchLike => async () => ({
  ok: true, status: 200, json: async () => ({ choices: [{ message: { content } }] }), text: async () => '',
});
const status = (s: number): FetchLike => async () => ({ ok: false, status: s, json: async () => ({}), text: async () => '' });

let passed = 0;
const t = async (name: string, fn: () => Promise<void> | void) => { await fn(); passed++; console.log('ok -', name); };

await t('providers need key + model; order from env; sarvam needs explicit base url', () => {
  const env = { ADAPTION_API_KEY: 'a', ADAPTION_MODEL: 'x', OPENROUTER_API_KEY: 'b', SARVAM_API_KEY: 's', SARVAM_MODEL: 'y',
    AI_PROVIDER_ORDER: 'openrouter,adaption,sarvam' };
  const ids = loadProviders(env).map((p) => p.id);
  assert.deepEqual(ids, ['adaption']); // openrouter has no model, sarvam has no base url
});

await t('429 on primary falls through to the next provider without retrying it', async () => {
  let calls: string[] = [];
  const f: FetchLike = async (url, init) => { calls.push(url); return url.includes('adaption') ? status(429)(url, init) : reply('{"reply":"ok"}')(url, init); };
  const r = await completeWithFallback([P('adaption'), P('openrouter')], [], { fetchImpl: f });
  assert.equal(r.provider, 'openrouter');
  assert.equal(calls.filter((c) => c.includes('adaption')).length, 1);
});

await t('5xx is retried once, then next provider', async () => {
  let n = 0;
  const f: FetchLike = async (url, init) => { if (url.includes('adaption')) { n++; return status(503)(url, init); } return reply('{}')(url, init); };
  const r = await completeWithFallback([P('adaption'), P('openrouter')], [], { fetchImpl: f });
  assert.equal(n, 2); assert.equal(r.provider, 'openrouter');
});

await t('all providers failing throws AllProvidersFailed with kinds only (no keys)', async () => {
  await assert.rejects(
    () => completeWithFallback([P('adaption')], [], { fetchImpl: status(401) }),
    (e: any) => e instanceof AllProvidersFailed && !String(e.message).includes('k"') && e.reasons[0].kind === 'client',
  );
  await assert.rejects(() => completeWithFallback([], []), AllProvidersFailed);
});

await t('timeout is reported as timeout', async () => {
  const slow: FetchLike = (_u, init) => new Promise((_res, rej) => init.signal.addEventListener('abort', () => rej(Object.assign(new Error('x'), { name: 'AbortError' }))));
  await assert.rejects(() => completeWithFallback([P('adaption')], [], { fetchImpl: slow, timeoutMs: 20 }), (e: any) => e.reasons[0].kind === 'timeout');
});

await t('extractJson handles fences and braces inside strings', () => {
  assert.deepEqual(extractJson('```json\n{"reply":"a } b","acres":2}\n```'), { reply: 'a } b', acres: 2 });
  assert.throws(() => extractJson('no json here'));
});

await t('price guard: only amounts present in DATA are allowed', () => {
  const ctx = 'Quote A total 3200; lines: 2000, 500, 300, 400';
  assert.equal(pricesAreGrounded('Total ₹3,200 hai', ctx), true);
  assert.equal(pricesAreGrounded('Total ₹2,500 hai', ctx), false);
  assert.equal(pricesAreGrounded('Koi daam nahi bataya', ctx), true);
});

await t('runChat rejects an invented price and never returns it', async () => {
  await assert.rejects(() => runChat([P('adaption')], { messages: [{ role: 'user', content: 'daam?' }], context: 'total 3200', today: '2026-11-28' },
    { fetchImpl: reply('{"reply":"Sirf ₹999 lagega"}') }));
});

await t('runChat validates operation/acres/date and drops bad values', async () => {
  const r = await runChat([P('adaption')], { messages: [{ role: 'user', content: '2 acre jutai kal' }], context: '', today: '2026-11-28' },
    { fetchImpl: reply('{"reply":"Kitne acre?","operation":"tillage","acres":-3,"requiredDate":"kal"}') });
  assert.equal(r.operation, 'tillage'); assert.equal(r.acres, undefined); assert.equal(r.requiredDate, undefined);
  const bad = await runChat([P('adaption')], { messages: [{ role: 'user', content: 'x' }], context: '', today: '2026-11-28' },
    { fetchImpl: reply('{"reply":"ok","operation":"drop table"}') });
  assert.equal(bad.operation, undefined);
});

await t('extraction keeps only typed, well-formed fields', () => {
  const f = validateExtraction({ fields: { mobile: '12345', landArea: 2, requiredDate: '2026-12-01', needsTractor: 'yes', evil: 'x', village: 'Doiwala' } });
  assert.deepEqual(f, { landArea: 2, requiredDate: '2026-12-01', village: 'Doiwala' });
});

console.log(`\n${passed} tests passed`);
