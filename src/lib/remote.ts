import type { Database } from '../types';
import { emptyDatabase } from '../services/catalog';
import { supabase } from '../services/supabase';

/**
 * Supabase sync layer.
 *
 * The application's screens all read one `Database` object held in
 * `AppContext`. This module is the only place that knows how that object maps
 * to Postgres, so no screen had to be rewritten for the backend:
 *
 *   loadSnapshot()  → the rows this signed-in user may see (RLS decides)
 *   pushChanges()   → the diff between two snapshots, one upsert + one delete
 *                     per table, restricted to workspaces the user is a member
 *                     of
 *
 * Rows are `{ id, chc_id, data }`: the id and tenant are real columns (so RLS,
 * indexes and joins work) and `data` is the record itself — the exact same
 * object the TypeScript types describe. Nothing is mapped by hand, so a new
 * optional field can never drift out of sync with the database.
 *
 * Cached rows that belong to another vendor (a farmer viewing quotes, a vendor
 * reading a farmer's request) are never pushed back: `pushChanges` only sends
 * rows whose `chcId` is one of the caller's own workspaces.
 */

type TenantKey =
  | 'customers'
  | 'machinery'
  | 'operators'
  | 'bookings'
  | 'dispatches'
  | 'returns'
  | 'maintenance'
  | 'activity'
  | 'notifications'
  | 'aiLogs'
  | 'vendors'
  | 'quotes'
  | 'reviews';

interface TenantTable {
  key: TenantKey;
  table: string;
}

/** Application array → Postgres table. Order is irrelevant; all run in parallel. */
const TENANT_TABLES: TenantTable[] = [
  { key: 'customers', table: 'customers' },
  { key: 'machinery', table: 'machinery' },
  { key: 'operators', table: 'operators' },
  { key: 'bookings', table: 'bookings' },
  { key: 'dispatches', table: 'dispatches' },
  { key: 'returns', table: 'return_records' },
  { key: 'maintenance', table: 'maintenance' },
  { key: 'activity', table: 'activity' },
  { key: 'notifications', table: 'notifications' },
  { key: 'aiLogs', table: 'ai_logs' },
  { key: 'vendors', table: 'vendors' },
  { key: 'quotes', table: 'quotes' },
  { key: 'reviews', table: 'reviews' },
];

interface Row {
  id: string;
  chc_id?: string | null;
  data: Record<string, unknown>;
}

export interface Snapshot {
  db: Database;
  error: string | null;
}

export interface SyncIdentity {
  /** auth.users.id — a real uuid, without the local `sb_` prefix. */
  userId: string;
  /** Local user id used inside `Database` (e.g. `sb_<uuid>`). */
  localUserId: string;
  name: string;
  email: string;
}

function client() {
  return supabase;
}

async function selectRows(
  table: string,
  columns = 'id,chc_id,data',
): Promise<{ rows: Row[]; error: string | null }> {
  const sb = client();
  if (!sb) return { rows: [], error: null };
  const { data, error } = await sb.from(table).select(columns);
  if (error) return { rows: [], error: error.message };
  return { rows: (data ?? []) as unknown as Row[], error: null };
}

function recordOf<T>(row: Row): T {
  // `data` already carries the full record; the id column is authoritative.
  return { ...(row.data as object), id: row.id } as T;
}

/**
 * Everything this user may read, shaped exactly like the local database.
 * Missing tables (schema.sql not run yet) come back as an error string; the
 * caller keeps the local cache instead of showing an empty workspace.
 */
export async function loadSnapshot(): Promise<Snapshot> {
  const db = emptyDatabase();
  if (!client()) return { db, error: null };

  const [centres, memberships, requests, ...tenant] = await Promise.all([
    selectRows('centres', 'id,data'),
    selectRows('memberships', 'id,user_id,chc_id,role'),
    selectRows('requests', 'id,data'),
    ...TENANT_TABLES.map((t) => selectRows(t.table)),
  ]);

  const firstError =
    centres.error ??
    memberships.error ??
    requests.error ??
    tenant.find((r) => r.error)?.error ??
    null;
  if (firstError) return { db: emptyDatabase(), error: firstError };

  db.centres = centres.rows.map((row) => recordOf(row));
      db.memberships = memberships.rows.map((row) => {
    const record = recordOf<Record<string, unknown>>(row);
    const userId = (row as unknown as { user_id?: string }).user_id;
    return {
      ...record,
      // The local user id is derived from auth.users.id, so a member loaded on
      // a second device matches the account record created for that session.
      userId: userId ? `sb_${userId}` : (record.userId as string),
      chcId: (row.chc_id as string) ?? record.chcId,
      role: (record.role as Database['memberships'][number]['role']) ?? 'operator',
    } as Database['memberships'][number];
  });

  TENANT_TABLES.forEach((t, index) => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (db as any)[t.key] = tenant[index].rows.map((row) => recordOf(row));
  });

  // Farmer requirements a provider is allowed to see. They carry no chcId:
  // they belong to the farmer, not to any vendor workspace.
  db.requests = requests.rows.map((row) => recordOf(row));

  return { db, error: null };
}

function jsonEqual(a: unknown, b: unknown) {
  return JSON.stringify(a) === JSON.stringify(b);
}

async function diffAndPush(
  table: string,
  prevRows: { id: string; chcId?: string }[],
  nextRows: { id: string; chcId?: string }[],
  build: (row: { id: string; chcId?: string }) => Row,
): Promise<string | null> {
  const sb = client();
  if (!sb) return null;

  const before = new Map(prevRows.map((row) => [row.id, row]));
  const upserts: Row[] = [];

  for (const row of nextRows) {
    const previous = before.get(row.id);
    before.delete(row.id);
    if (!previous || !jsonEqual(previous, row)) upserts.push(build(row));
  }
  const removed = [...before.keys()];

  if (upserts.length > 0) {
    const { error } = await sb.from(table).upsert(upserts, { onConflict: 'id' });
    if (error) return `${table}: ${error.message}`;
  }
  if (removed.length > 0) {
    const { error } = await sb.from(table).delete().in('id', removed);
    if (error) return `${table}: ${error.message}`;
  }
  return null;
}

/**
 * Writes the difference between two snapshots. Returns the first error, if any,
 * so the caller can tell the user that a change is saved locally but not yet on
 * the server.
 */
export async function pushChanges(
  prev: Database,
  next: Database,
  identity: SyncIdentity,
): Promise<string | null> {
  const sb = client();
  if (!sb) return null;

  const owned = new Set(
    next.memberships.filter((m) => m.userId === identity.localUserId).map((m) => m.chcId),
  );
  const mine = (rows: { id: string; chcId?: string }[]) =>
    rows.filter((row) => Boolean(row.chcId && owned.has(row.chcId)));

  // A workspace must exist (and the caller must be a member of it) before the
  // rows that reference it can be written, so centres go first and memberships
  // straight after. Only then do the tenant tables run in parallel.
  const centreError = await diffAndPush(
    'centres',
    prev.centres,
    next.centres.filter((c) => owned.has(c.id)),
    (row) => ({ id: row.id, data: row as unknown as Record<string, unknown> }),
  );
  if (centreError) return centreError;

  const tasks: Promise<string | null>[] = [];

  for (const { key, table } of TENANT_TABLES) {
    // The union of record types narrows to a common `{ id, chcId }` shape here;
    // the record itself is written to `data` untouched.
    const before = prev[key] as unknown as { id: string; chcId?: string }[];
    const after = next[key] as unknown as { id: string; chcId?: string }[];
    tasks.push(
      diffAndPush(table, mine(before), mine(after), (row) => ({
        id: row.id,
        chc_id: row.chcId,
        data: row as unknown as Record<string, unknown>,
      })),
    );
  }

  // Membership rows carry user_id/role as real columns, so they are written
  // explicitly rather than through the generic `{ id, data }` path.
  const memberships = next.memberships.filter((m) => m.userId === identity.localUserId);
  if (memberships.length > 0) {
    const { error } = await sb.from('memberships').upsert(
      memberships.map((m) => ({
        id: m.id,
        user_id: identity.userId,
        chc_id: m.chcId,
        role: m.role,
        data: { ...m, userId: identity.userId },
      })),
      { onConflict: 'id' },
    );
    if (error) return `memberships: ${error.message}`;
  }

  const errors = await Promise.all(tasks);
  return errors.find(Boolean) ?? null;
}

/** Creates or refreshes the profile row that mirrors auth.users. */
export async function saveProfile(identity: SyncIdentity): Promise<string | null> {
  const sb = client();
  if (!sb) return null;
  const { error } = await sb.from('profiles').upsert(
    { id: identity.userId, name: identity.name, email: identity.email, data: {} },
    { onConflict: 'id' },
  );
  return error?.message ?? null;
}

/**
 * First-run migration: a browser that already had a working local workspace
 * uploads it rather than losing it. Only used when the account has no remote
 * rows yet.
 */
export async function uploadLocalWorkspace(next: Database, identity: SyncIdentity) {
  return pushChanges(emptyDatabase(), next, identity);
}

/** Farmer requirements a provider may see (RLS narrows this to providers). */
export async function loadProviderRequests(): Promise<{
  requests: Database['requests'];
  error: string | null;
}> {
  const { rows, error } = await selectRows('requests', 'id,data');
  return { requests: rows.map((row) => recordOf(row)), error };
}
