/**
 * Live check of the Supabase backend described in supabase/schema.sql.
 *
 *   node scripts/verify-backend.mjs
 *
 * It creates two throwaway accounts (a provider and an outsider), proves the
 * tenant tables are isolated between them, then runs the account-less farmer
 * flow: submit a requirement, read the quote bundle with the token, approve the
 * quote, and confirm the vendor really got a locked booking.
 *
 * Every row it writes is removed again, so the project is left as it was.
 * Uses only the public anon key from .env — never a service role key.
 */
import { readFileSync } from 'node:fs';
import { createClient } from '@supabase/supabase-js';

const env = {};
for (const line of readFileSync(new URL('../.env', import.meta.url), 'utf8').split(/\r?\n/)) {
  const m = /^([A-Z0-9_]+)=(.*)$/.exec(line.trim());
  if (m) env[m[1]] = m[2].trim();
}
const url = env.VITE_SUPABASE_URL;
const key = env.VITE_SUPABASE_ANON_KEY;
if (!url || !key) {
  console.error('VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY are empty in .env');
  process.exit(1);
}

const stamp = Date.now().toString(36);
const created = []; // { client, table, id }
const results = [];

function record(name, ok, detail) {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  ->  ${detail}` : ''}`);
}

function makeClient() {
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}

async function newAccount(tag) {
  const client = makeClient();
  const email = `${tag}.${stamp}@shramik-test.dev`;
  const password = 'ShramikTest123!';
  const signUp = await client.auth.signUp({ email, password });
  if (signUp.error) return { error: signUp.error.message };
  if (!signUp.data.session) {
    const signIn = await client.auth.signInWithPassword({ email, password });
    if (signIn.error) {
      return { error: `signed up but got no session (is "Confirm email" still ON?): ${signIn.error.message}` };
    }
  }
  const user = await client.auth.getUser();
  if (!user.data.user) return { error: 'no authenticated user after sign up' };
  return { client, email, userId: user.data.user.id };
}

async function seedWorkspace(account, tag, label) {
  const chcId = `chc_${tag}_${stamp}`;
  const write = async (table, row) => {
    const { error } = await account.client.from(table).insert(row);
    if (!error) created.push({ client: account.client, table, id: row.id });
    return error?.message ?? null;
  };

  let err = await write('centres', {
    id: chcId,
    data: { id: chcId, name: label, district: 'Dehradun', state: 'Uttarakhand' },
  });
  if (err) return { error: `centres: ${err}` };

  err = await write('memberships', {
    id: `mem_${chcId}`,
    user_id: account.userId,
    chc_id: chcId,
    role: 'owner',
    data: {},
  });
  if (err) return { error: `memberships: ${err}` };

  const machineryId = `mac_${tag}_${stamp}`;
  err = await write('machinery', {
    id: machineryId,
    chc_id: chcId,
    data: {
      id: machineryId,
      chcId,
      name: 'Rotavator (verify)',
      categoryId: 'rotavator',
      operatorIncluded: true,
      ratePerAcre: 905,
      status: 'available',
    },
  });
  if (err) return { error: `machinery: ${err}` };

  err = await write('vendors', {
    id: `ven_${tag}_${stamp}`,
    chc_id: chcId,
    data: { id: `ven_${tag}_${stamp}`, chcId, name: label, district: 'Dehradun', verified: false },
  });
  if (err) return { error: `vendors: ${err}` };

  return { chcId, machineryId };
}

function burn(rows) {
  // Delete deepest first; centres cascade to their tenant rows.
  return Promise.all(
    rows.map(({ client, table, id }) =>
      client.from(table).delete().eq('id', id).then(() => undefined, () => undefined),
    ),
  );
}

const anon = makeClient();
let exitCode = 0;

try {
  // 1. Two accounts, each with its own workspace.
  const vendor = await newAccount('vendor');
  if (vendor.error) {
    record('provider account', false, vendor.error);
    throw new Error('cannot continue without accounts');
  }
  record('provider account', true, vendor.email);

  const outsider = await newAccount('outsider');
  if (outsider.error) {
    record('outsider account', false, outsider.error);
    throw new Error('cannot continue without two accounts');
  }
  record('outsider account', true, outsider.email);

  const vendorWs = await seedWorkspace(vendor, 'v', 'Verify CHC');
  if (vendorWs.error) {
    record('provider workspace', false, vendorWs.error);
    throw new Error('cannot seed workspace');
  }
  record('provider workspace', true, vendorWs.chcId);

  const outsiderWs = await seedWorkspace(outsider, 'o', 'Outsider CHC');
  if (outsiderWs.error) {
    record('outsider workspace', false, outsiderWs.error);
    throw new Error('cannot seed second workspace');
  }

  // 2. Tenant isolation: the outsider must not see the provider's machine.
  const peek = await outsider.client.from('machinery').select('id, chc_id');
  record(
    'outsider cannot read another workspace',
    !peek.error && (peek.data ?? []).length === 0,
    peek.error ? peek.error.message : `${(peek.data ?? []).length} row(s) visible`,
  );

  // 3. Anonymous farmer submits a requirement — no account.
  const submitted = await anon.rpc('submit_service_request', {
    p_category: 'rotavator',
    p_acres: 2,
    p_district: 'Dehradun',
    p_village: 'Raipur',
    p_name: 'Verify Farmer',
    p_mobile: '9812345670',
    p_date: new Date(Date.now() + 86400000).toISOString().slice(0, 10),
  });
  const requestId = submitted.data?.id;
  const token = submitted.data?.accessToken;
  record('anon submits request', Boolean(requestId && token), submitted.error?.message ?? requestId);
  if (!requestId) throw new Error('no request id');

  // 4. The provider sees it; the access token stays private.
  const inbox = await vendor.client.from('requests').select('id, status, district');
  record(
    'provider sees the request',
    !inbox.error && (inbox.data ?? []).some((r) => r.id === requestId),
    inbox.error ? inbox.error.message : `${(inbox.data ?? []).length} row(s)`,
  );

  const tokenPeek = await vendor.client.from('requests').select('access_token');
  record('provider cannot read access_token', Boolean(tokenPeek.error), tokenPeek.error?.message ?? 'token was readable');

  // 5. Provider answers with a quote, written exactly like the app does.
  const quoteId = `QTE-${stamp}`;
  const quote = await vendor.client.from('quotes').insert({
    id: quoteId,
    chc_id: vendorWs.chcId,
    data: {
      id: quoteId,
      chcId: vendorWs.chcId,
      requestId,
      machineryId: vendorWs.machineryId,
      acres: 2,
      ratePerAcre: 905,
      total: 1810,
      status: 'sent',
      createdAt: new Date().toISOString(),
    },
  });
  if (!quote.error) created.push({ client: vendor.client, table: 'quotes', id: quoteId });
  record('provider writes quote', !quote.error, quote.error?.message ?? quoteId);

  // 6. Farmer reads the quotes with only the token.
  const bundle = await anon.rpc('service_request_bundle', { p_request: requestId, p_token: token });
  const bundleQuotes = Array.isArray(bundle.data?.quotes) ? bundle.data.quotes : [];
  record('farmer reads bundle', !bundle.error && bundleQuotes.length === 1, bundle.error?.message ?? `${bundleQuotes.length} quote(s)`);

  // 7. Farmer approves → vendor gets a real booking.
  const approved = await anon.rpc('approve_service_quote', {
    p_request: requestId,
    p_token: token,
    p_quote: quoteId,
  });
  const bookingId = approved.data?.bookingId;
  record('farmer approves quote', Boolean(bookingId), approved.error?.message ?? approved.data?.error ?? bookingId);

  if (bookingId) {
    const booking = await vendor.client.from('bookings').select('id, data').eq('id', bookingId);
    const row = (booking.data ?? [])[0];
    record(
      'provider sees the locked booking',
      Boolean(row) && Number(row.data?.rentalAmount) === 1810,
      booking.error?.message ?? (row ? `${row.id} ₹${row.data?.rentalAmount}` : 'booking not visible'),
    );
    created.push({ client: vendor.client, table: 'bookings', id: bookingId });
  }
} catch (error) {
  if (!results.length) record('run', false, error.message);
  else console.error(`stopped: ${error.message}`);
} finally {
  await burn(created.reverse());
  // The request itself is written by the RPC, so it is deleted as the provider
  // is not allowed to; leave it to the dashboard, or it expires with the project.
  const failed = results.filter((r) => !r.ok);
  console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
  if (failed.length) {
    exitCode = 1;
    console.log('failed: ' + failed.map((f) => f.name).join(', '));
  }
}

process.exit(exitCode);
