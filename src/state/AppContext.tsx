import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type {
  Booking,
  BookingInput,
  BookingStatus,
  ChcCentre,
  Database,
  Machinery,
  MaintenanceRecord,
  NotificationItem,
  Operator,
  ReviewVerdict,
  Role,
  SyncOp,
  User,
  VendorProfile,
} from '../types';
import type { User as SupabaseAuthUser } from '@supabase/supabase-js';
import { idbGet, idbSet } from '../lib/db';
import { CATEGORIES, emptyDatabase } from '../services/catalog';
import {
  buildQuote,
  canRequestTransition,
  isQuotable,
  isServiceable,
  newRequestId,
  quoteIsSellable,
  requestIsOpen,
} from '../services/marketplace';
import { hashPassword, isValidEmail, passwordIssues } from '../services/auth';
import { oauthRedirectUrl, supabase } from '../services/supabase';
import {
  loadSnapshot,
  loadProviderRequests,
  pushChanges,
  saveProfile,
  uploadLocalWorkspace,
  type SyncIdentity,
} from '../lib/remote';
import {
  approveServiceQuote,
  loadFarmerBundle,
  submitServiceRequest,
} from '../services/farmers';
import { reconcileMachinery } from '../services/reconcile';
import {
  ACTIVE_STATUSES,
  canTransition,
  checkAllocation,
  type AllocationRequest,
  type Conflict,
} from '../services/scheduling';
import { translate, type Lang } from '../i18n';
import { addDays, nowISO, todayISO, uid } from '../utils/dates';

const DB_KEY = 'db';
const SESSION_KEY = 'chcflow.session';
const LANG_KEY = 'chcflow.lang';

export interface ActionResult {
  ok: boolean;
  error?: string;
  conflicts?: Conflict[];
  id?: string;
}

export interface Toast {
  id: string;
  message: string;
  kind: 'success' | 'error' | 'info';
}

interface RegisterInput {
  name: string;
  email: string;
  password: string;
  chcName: string;
  district: string;
  state: string;
  phone: string;
  address: string;
}

interface ReturnInput {
  endMeter: number;
  condition: 'good' | 'minor_damage' | 'major_damage';
  damageNotes?: string;
  missingAccessories?: string;
  fuelLevel?: string;
  notes?: string;
}

interface DispatchInput {
  startMeter: number;
  condition: string;
  notes?: string;
}

interface AppValue {
  ready: boolean;
  db: Database;
  user: User | null;
  chc: ChcCentre | null;
  role: Role | null;
  online: boolean;
  lang: Lang;
  t: (key: string) => string;
  setLang: (lang: Lang) => void;
  toasts: Toast[];
  pushToast: (message: string, kind?: Toast['kind']) => void;
  dismissToast: (id: string) => void;
  login: (email: string, password: string) => Promise<ActionResult>;
  register: (input: RegisterInput) => Promise<ActionResult>;
  logout: () => void;
  resetPassword: (email: string, newPassword: string) => Promise<ActionResult>;
  changePassword: (current: string, next: string) => Promise<ActionResult>;
  updateCentre: (patch: Partial<ChcCentre>) => void;
  updateProfileName: (name: string) => void;
  saveBooking: (input: BookingInput, existingId?: string) => ActionResult;
  transitionBooking: (id: string, to: BookingStatus, note?: string) => ActionResult;
  assignResources: (
    id: string,
    allocation: { machineryId: string; operatorId?: string; tractorId?: string },
  ) => ActionResult;
  dispatchBooking: (id: string, input: DispatchInput) => ActionResult;
  recordReturn: (id: string, input: ReturnInput) => ActionResult;
  addBookingNote: (id: string, note: string) => void;
  setPayment: (id: string, paymentStatus: Booking['paymentStatus'], amount?: number) => void;
  logAiExtraction: (input: { provider: string; input: string; output: string }) => void;
  addMachinery: (input: Omit<Machinery, 'id' | 'chcId' | 'createdAt'>) => ActionResult;
  updateMachinery: (id: string, patch: Partial<Machinery>) => ActionResult;
  setMachineryInactive: (id: string, inactive: boolean) => void;
  addOperator: (input: Omit<Operator, 'id' | 'chcId' | 'createdAt'>) => ActionResult;
  updateOperator: (id: string, patch: Partial<Operator>) => ActionResult;
  setOperatorActive: (id: string, active: boolean) => void;
  addMaintenance: (input: {
    machineryId: string;
    type: MaintenanceRecord['type'];
    date: string;
    description: string;
    cost: number;
    nextServiceDate?: string;
    completed?: boolean;
  }) => ActionResult;
  completeMaintenance: (id: string, input: { cost?: number; nextServiceDate?: string }) => void;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  flushSync: () => void;
  retrySyncOp: (opId: string) => void;
  signInWithGoogle: () => Promise<ActionResult>;
  clearOperationalData: () => void;

  /* ---- marketplace: farmer request → vendor quote → locked booking ---- */
  /** 'supabase' when a real backend is configured, 'local' for the offline demo. */
  backend: 'local' | 'supabase';
  saveVendorProfile: (patch: Partial<VendorProfile>) => ActionResult;
  createServiceRequest: (input: {
    categoryId: string;
    acres: number;
    district: string;
    village: string;
    farmerName: string;
    mobile: string;
    requiredDate: string;
  }) => Promise<ActionResult>;
  sendQuote: (input: {
    requestId: string;
    machineryId: string;
    operatorId?: string;
    note?: string;
  }) => ActionResult;
  approveQuote: (quoteId: string) => Promise<ActionResult>;
  /** Re-reads the open requests a provider may quote (Supabase only). */
  refreshProviderRequests: () => Promise<void>;
  /** Re-reads one farmer request and its quotes (Supabase only). */
  refreshFarmerRequest: (requestId: string) => Promise<void>;
  declineQuote: (quoteId: string) => void;
  submitReview: (input: {
    bookingId: string;
    verdict: ReviewVerdict;
    tags: string[];
  }) => ActionResult;
}

const AppContext = createContext<AppValue | null>(null);

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

/** Merges rows into a list by id, keeping the incoming record authoritative. */
function mergeById<T extends { id: string }>(target: T[], rows: T[] | undefined | null) {
  for (const row of rows ?? []) {
    const index = target.findIndex((item) => item.id === row.id);
    if (index >= 0) target[index] = { ...target[index], ...row };
    else target.push(row);
  }
}

function reconcileAll(db: Database) {
  for (const centre of db.centres) reconcileMachinery(db, centre.id);
}

function logActivity(
  db: Database,
  chcId: string,
  actor: string,
  action: string,
  entity: string,
  entityId: string,
) {
  db.activity.unshift({
    id: uid('act'),
    chcId,
    at: nowISO(),
    actor,
    action,
    entity,
    entityId,
  });
  db.activity = db.activity.slice(0, 400);
}

function notify(
  db: Database,
  chcId: string,
  title: string,
  body: string,
  kind: NotificationItem['kind'],
) {
  db.notifications.unshift({
    id: uid('ntf'),
    chcId,
    at: nowISO(),
    title,
    body,
    read: false,
    kind,
  });
  db.notifications = db.notifications.slice(0, 100);
}

function nextBookingId(db: Database, chcId: string): string {
  const year = todayISO().slice(0, 4);
  const prefix = `BKG-${year}-`;
  const max = db.bookings
    .filter((b) => b.chcId === chcId && b.id.startsWith(prefix))
    .reduce((m, b) => Math.max(m, parseInt(b.id.slice(prefix.length), 10) || 0), 0);
  return `${prefix}${String(max + 1).padStart(3, '0')}`;
}

const DB_VERSION = 2;
const LEGACY_DEMO_CHC = 'chc_demo_uttarakhand';
const LEGACY_DEMO_CENTRE_NAME = 'Uttarakhand Agricultural Machinery Centre';

/** Drops the demonstration workspace written by earlier builds, keeping real records. */
function migrateDatabase(stored: Database): Database {
  const next: Database = {
    ...emptyDatabase(),
    ...stored,
    version: DB_VERSION,
    categories: stored.categories?.length ? stored.categories : CATEGORIES,
  };
  if ((stored.version ?? 1) >= DB_VERSION) return next;

  const demoChcIds = new Set(
    stored.centres
      .filter((c) => c.id === LEGACY_DEMO_CHC || c.name === LEGACY_DEMO_CENTRE_NAME)
      .map((c) => c.id),
  );
  if (demoChcIds.size === 0) return next;

  const keep = <T extends { chcId: string }>(rows: T[] | undefined) =>
    (rows ?? []).filter((row) => !demoChcIds.has(row.chcId));
  const removedUsers = new Set(
    stored.memberships.filter((m) => demoChcIds.has(m.chcId)).map((m) => m.userId),
  );

  next.centres = stored.centres.filter((c) => !demoChcIds.has(c.id));
  next.memberships = stored.memberships.filter((m) => !demoChcIds.has(m.chcId));
  next.users = stored.users.filter((u) => !removedUsers.has(u.id));
  next.customers = keep(stored.customers);
  next.machinery = keep(stored.machinery);
  next.operators = keep(stored.operators);
  next.bookings = keep(stored.bookings);
  next.dispatches = keep(stored.dispatches);
  next.returns = keep(stored.returns);
  next.maintenance = keep(stored.maintenance);
  next.activity = keep(stored.activity);
  next.notifications = keep(stored.notifications);
  next.aiLogs = keep(stored.aiLogs);
  next.syncQueue = keep(stored.syncQueue);
  return next;
}

/**
 * Maps a Supabase (Google) identity onto a local user record. The first sign-in
 * creates an empty CHC workspace owned by that user; records stay on this device.
 */
function applySupabaseIdentity(db: Database, authUser: SupabaseAuthUser): string {
  const email = (authUser.email ?? '').trim().toLowerCase();
  const meta = authUser.user_metadata ?? {};
  const metaName =
    (typeof meta.full_name === 'string' && meta.full_name) ||
    (typeof meta.name === 'string' && meta.name) ||
    '';
  const name = (metaName || email.split('@')[0] || 'CHC user').trim();

  let user =
    (email ? db.users.find((u) => u.email.toLowerCase() === email) : undefined) ??
    db.users.find((u) => u.id === `sb_${authUser.id}`);

  if (!user) {
    user = {
      id: `sb_${authUser.id}`,
      name,
      email,
      passwordHash: '',
      authProvider: 'google',
      createdAt: nowISO(),
    };
    db.users.push(user);
  } else {
    if (!user.name) user.name = name;
    if (email) user.email = email;
  }

  const localUser = user;
  if (!db.memberships.some((m) => m.userId === localUser.id)) {
    const chcId = uid('chc');
    const firstName = name.split(' ')[0] || 'New';
    db.centres.push({
      id: chcId,
      name: `${firstName}'s Custom Hiring Centre`,
      district: '',
      state: '',
      phone: '',
      address: '',
      createdAt: nowISO(),
    });
    db.memberships.push({ id: uid('mem'), userId: localUser.id, chcId, role: 'owner' });
    logActivity(db, chcId, localUser.name, 'Created CHC workspace', 'centre', chcId);
  }
  return localUser.id;
}

function allocationFromBooking(booking: Booking): AllocationRequest {
  return {
    machineryId: booking.machineryId,
    operatorId: booking.operatorId,
    tractorId: booking.tractorId,
    requiredDate: booking.requiredDate,
    startTime: booking.startTime,
    durationHours: booking.durationHours,
    excludeBookingId: booking.id,
  };
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [db, setDb] = useState<Database>(() => emptyDatabase());
  const dbRef = useRef<Database>(db);
  const [ready, setReady] = useState(false);
  const [userId, setUserId] = useState<string | null>(() => localStorage.getItem(SESSION_KEY));
  const [online, setOnline] = useState(typeof navigator !== 'undefined' ? navigator.onLine : true);
  const [lang, setLangState] = useState<Lang>(
    () => (localStorage.getItem(LANG_KEY) as Lang) || 'en',
  );
  const [toasts, setToasts] = useState<Toast[]>([]);
  const booted = useRef(false);
  /** Non-null once a Supabase session is active; every commit is pushed through it. */
  const syncIdentityRef = useRef<SyncIdentity | null>(null);

  const pushToast = useCallback((message: string, kind: Toast['kind'] = 'success') => {
    const id = uid('toast');
    setToasts((prev) => [...prev.slice(-2), { id, message, kind }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const commit = useCallback((fn: (draft: Database) => void) => {
    const current = dbRef.current;
    const next = clone(current);
    fn(next);
    for (const centre of next.centres) reconcileMachinery(next, centre.id);
    dbRef.current = next;
    setDb(next);
    void idbSet(DB_KEY, next);

    // With a Supabase session the change is also pushed to the server. The local
    // write has already happened, so a failed push never blocks the UI; the next
    // successful commit (or reload) sends the same diff again.
    const identity = syncIdentityRef.current;
    if (identity) {
      void pushChanges(current, next, identity).then((error) => {
        if (error) console.warn('[shramik] sync failed:', error);
      });
    }
  }, []);

  /**
   * Loads the signed-in account's workspace from Supabase. On a browser that
   * already holds a device-local workspace while the account has none online,
   * that workspace is uploaded instead of being replaced, so an existing
   * installation keeps its machines, bookings and requests.
   */
  const adoptUser = useCallback(
    async (
      authUser: SupabaseAuthUser,
      local: Database,
    ): Promise<{ db?: Database; localUserId?: string; error?: string }> => {
      const email = (authUser.email ?? '').trim().toLowerCase();
      const meta = authUser.user_metadata ?? {};
      const metaName =
        (typeof meta.full_name === 'string' && meta.full_name) ||
        (typeof meta.name === 'string' && meta.name) ||
        '';
      const name = (metaName || email.split('@')[0] || 'CHC user').trim();
      const localUserId = `sb_${authUser.id}`;
      const identity: SyncIdentity = { userId: authUser.id, localUserId, name, email };

      const snapshot = await loadSnapshot();
      if (snapshot.error) {
        // Keep the device cache; offline, or schema.sql has not been installed.
        syncIdentityRef.current = identity;
        pushToast(`Workspace could not be loaded: ${snapshot.error}`, 'error');
        return { error: snapshot.error };
      }

      const remoteEmpty = snapshot.db.centres.length === 0;
      const adoptingDevice = remoteEmpty && local.centres.length > 0;

      let base: Database;
      if (adoptingDevice) {
        base = {
          ...emptyDatabase(),
          ...local,
          users: [],
          memberships: local.memberships.map((m) => ({ ...m, userId: localUserId })),
        };
      } else {
        base = { ...emptyDatabase(), ...snapshot.db, users: [] };
      }
      base.categories = base.categories?.length ? base.categories : CATEGORIES;

      // Rebuilds the local account record for this auth user, and creates a
      // default workspace only when the account has none.
      applySupabaseIdentity(base, authUser);

      syncIdentityRef.current = identity;
      void saveProfile(identity);
      if (adoptingDevice || remoteEmpty) void uploadLocalWorkspace(base, identity);

      return { db: base, localUserId };
    },
    [pushToast],
  );

  useEffect(() => {
    if (booted.current) return;
    booted.current = true;
    (async () => {
      const stored = await idbGet<Database>(DB_KEY);
      const local =
        stored && Array.isArray(stored.centres) ? migrateDatabase(stored) : emptyDatabase();

      let next = local;
      let sessionId = localStorage.getItem(SESSION_KEY);
      if (supabase) {
        try {
          const { data } = await supabase.auth.getSession();
          if (data.session?.user) {
            const adopted = await adoptUser(data.session.user, local);
            if (adopted.db && adopted.localUserId) {
              next = adopted.db;
              sessionId = adopted.localUserId;
            } else if (adopted.error) {
              console.warn('[shramik] workspace could not be loaded:', adopted.error);
            }
          }
        } catch {
          // Keep any local session; Google sign-in can be retried from the login page.
        }
      }
      if (sessionId && !next.users.some((u) => u.id === sessionId)) {
        sessionId = null;
        localStorage.removeItem(SESSION_KEY);
      }

      reconcileAll(next);
      dbRef.current = next;
      setDb(next);
      if (sessionId) {
        localStorage.setItem(SESSION_KEY, sessionId);
        setUserId(sessionId);
      }
      setReady(true);
      void idbSet(DB_KEY, next);
    })();
  }, [adoptUser]);

  /** Reacts to sign-out or a new Google session from another tab. */
  useEffect(() => {
    if (!supabase || !ready) return;
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT' || !session?.user) {
        syncIdentityRef.current = null;
        localStorage.removeItem(SESSION_KEY);
        setUserId(null);
        return;
      }
      const authUser = session.user;
      const localUserId = `sb_${authUser.id}`;
      // login()/register() already adopted this session; don't load it twice.
      if (
        localStorage.getItem(SESSION_KEY) === localUserId &&
        dbRef.current.users.some((u) => u.id === localUserId)
      ) {
        return;
      }
      void (async () => {
        const adopted = await adoptUser(authUser, dbRef.current);
        if (!adopted.db || !adopted.localUserId) return;
        const nextDb = adopted.db;
        reconcileAll(nextDb);
        dbRef.current = nextDb;
        setDb(nextDb);
        void idbSet(DB_KEY, nextDb);
        localStorage.setItem(SESSION_KEY, adopted.localUserId);
        setUserId(adopted.localUserId);
      })();
    });
    return () => data.subscription.unsubscribe();
  }, [adoptUser, ready]);

  useEffect(() => {
    const onOnline = () => setOnline(true);
    const onOffline = () => setOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const user = useMemo(
    () => db.users.find((u) => u.id === userId) ?? null,
    [db.users, userId],
  );
  const membership = useMemo(
    () => db.memberships.find((m) => m.userId === userId) ?? null,
    [db.memberships, userId],
  );
  const chc = useMemo(
    () => db.centres.find((c) => c.id === membership?.chcId) ?? null,
    [db.centres, membership],
  );

  const actorsName = user?.name ?? 'System';

  const t = useCallback((key: string) => translate(lang, key), [lang]);

  const setLang = useCallback((next: Lang) => {
    localStorage.setItem(LANG_KEY, next);
    setLangState(next);
    document.documentElement.lang = next;
  }, []);

  /* ---------------------------------------------------------------- auth */

  const login = useCallback(
    async (email: string, password: string): Promise<ActionResult> => {
      const normalised = email.trim().toLowerCase();

      if (supabase) {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: normalised,
          password,
        });
        if (error) return { ok: false, error: error.message };
        if (!data.user) return { ok: false, error: 'Sign-in failed. Please try again.' };

        const adopted = await adoptUser(data.user, dbRef.current);
        if (!adopted.db || !adopted.localUserId) {
          return {
            ok: false,
            error: adopted.error
              ? `Signed in, but your workspace could not be loaded: ${adopted.error}`
              : 'Signed in, but your workspace could not be loaded.',
          };
        }
        const nextDb = adopted.db;
        reconcileAll(nextDb);
        dbRef.current = nextDb;
        setDb(nextDb);
        void idbSet(DB_KEY, nextDb);
        localStorage.setItem(SESSION_KEY, adopted.localUserId);
        setUserId(adopted.localUserId);
        return { ok: true };
      }

      const found = dbRef.current.users.find((u) => u.email.toLowerCase() === normalised);
      if (!found) return { ok: false, error: 'No account found for this email address.' };
      if (!found.passwordHash) {
        return {
          ok: false,
          error: 'This account uses Google sign-in. Choose “Continue with Google” instead.',
        };
      }
      const hash = await hashPassword(password);
      if (hash !== found.passwordHash) return { ok: false, error: 'Incorrect password. Please try again.' };
      localStorage.setItem(SESSION_KEY, found.id);
      setUserId(found.id);
      return { ok: true };
    },
    [adoptUser],
  );

  const register = useCallback(async (input: RegisterInput): Promise<ActionResult> => {
    const email = input.email.trim().toLowerCase();
    if (!input.name.trim()) return { ok: false, error: 'Please enter your full name.' };
    if (!isValidEmail(email)) return { ok: false, error: 'Please enter a valid email address.' };
    const pwdError = passwordIssues(input.password);
    if (pwdError) return { ok: false, error: pwdError };
    if (!input.chcName.trim()) return { ok: false, error: 'Please enter the CHC name.' };

    if (supabase) {
      const { data, error } = await supabase.auth.signUp({
        email,
        password: input.password,
        options: {
          data: {
            full_name: input.name.trim(),
            chc_name: input.chcName.trim(),
          },
        },
      });
      if (error) return { ok: false, error: error.message };
      if (!data.session || !data.user) {
        return {
          ok: false,
          error:
            'Account created. Confirm the address in the email we just sent, then sign in.',
        };
      }

      const adopted = await adoptUser(data.user, dbRef.current);
      if (!adopted.db || !adopted.localUserId) {
        return { ok: false, error: adopted.error ?? 'Your workspace could not be created.' };
      }

      const nextDb = adopted.db;
      const localUserId = adopted.localUserId;
      const membership = nextDb.memberships.find((m) => m.userId === localUserId);
      const centre = nextDb.centres.find((c) => c.id === membership?.chcId);
      if (centre) {
        Object.assign(centre, {
          name: input.chcName.trim(),
          district: input.district.trim(),
          state: input.state.trim(),
          phone: input.phone.trim(),
          address: input.address.trim(),
        });
      }
      const account = nextDb.users.find((u) => u.id === localUserId);
      if (account) {
        account.name = input.name.trim();
        account.authProvider = 'password';
        account.passwordHash = '';
      }

      reconcileAll(nextDb);
      dbRef.current = nextDb;
      setDb(nextDb);
      void idbSet(DB_KEY, nextDb);
      localStorage.setItem(SESSION_KEY, localUserId);
      setUserId(localUserId);

      const identity = syncIdentityRef.current;
      if (identity) {
        void saveProfile({ ...identity, name: input.name.trim() });
        void pushChanges(emptyDatabase(), nextDb, identity);
      }
      return { ok: true };
    }

    if (dbRef.current.users.some((u) => u.email.toLowerCase() === email)) {
      return { ok: false, error: 'An account with this email already exists. Please log in.' };
    }
    const passwordHash = await hashPassword(input.password);
    const chcId = uid('chc');
    const newUserId = uid('usr');
    commit((draft) => {
      draft.users.push({
        id: newUserId,
        name: input.name.trim(),
        email,
        passwordHash,
        authProvider: 'password',
        createdAt: nowISO(),
      });
      draft.centres.push({
        id: chcId,
        name: input.chcName.trim(),
        district: input.district.trim(),
        state: input.state.trim(),
        phone: input.phone.trim(),
        address: input.address.trim(),
        createdAt: nowISO(),
      });
      draft.memberships.push({
        id: uid('mem'),
        userId: newUserId,
        chcId,
        role: 'owner',
      });
      logActivity(draft, chcId, input.name.trim(), 'Created CHC workspace', 'centre', chcId);
    });
    localStorage.setItem(SESSION_KEY, newUserId);
    setUserId(newUserId);
    return { ok: true };
  }, [adoptUser, commit]);

  const logout = useCallback(() => {
    void supabase?.auth.signOut();
    syncIdentityRef.current = null;
    localStorage.removeItem(SESSION_KEY);
    setUserId(null);
  }, []);

  const signInWithGoogle = useCallback(async (): Promise<ActionResult> => {
    if (!supabase) {
      return {
        ok: false,
        error:
          'Google sign-in is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY, then enable the Google provider in Supabase.',
      };
    }
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: oauthRedirectUrl(),
        queryParams: { prompt: 'select_account' },
      },
    });
    if (error) return { ok: false, error: error.message };
    return { ok: true };
  }, []);

  const resetPassword = useCallback(
    async (email: string, newPassword: string): Promise<ActionResult> => {
      const normalised = email.trim().toLowerCase();

      if (supabase) {
        if (!isValidEmail(normalised)) {
          return { ok: false, error: 'Please enter a valid email address.' };
        }
        const { error } = await supabase.auth.resetPasswordForEmail(normalised, {
          redirectTo: `${window.location.origin}/login`,
        });
        if (error) return { ok: false, error: error.message };
        return { ok: true };
      }

      const found = dbRef.current.users.find((u) => u.email.toLowerCase() === normalised);
      if (!found) return { ok: false, error: 'No account found for this email address.' };
      const pwdError = passwordIssues(newPassword);
      if (pwdError) return { ok: false, error: pwdError };
      const passwordHash = await hashPassword(newPassword);
      commit((draft) => {
        const target = draft.users.find((u) => u.id === found.id);
        if (target) target.passwordHash = passwordHash;
      });
      return { ok: true };
    },
    [commit],
  );

  const changePassword = useCallback(
    async (current: string, next: string): Promise<ActionResult> => {
      if (!user) return { ok: false, error: 'You are not signed in.' };

      if (supabase) {
        const issue = passwordIssues(next);
        if (issue) return { ok: false, error: issue };
        // Re-authenticate first: Supabase will not change a password without proof
        // of the current one, and nor should we.
        const { error: authError } = await supabase.auth.signInWithPassword({
          email: user.email.trim().toLowerCase(),
          password: current,
        });
        if (authError) return { ok: false, error: 'Current password is incorrect.' };
        const { error } = await supabase.auth.updateUser({ password: next });
        if (error) return { ok: false, error: error.message };
        return { ok: true };
      }

      if (!user.passwordHash) {
        return {
          ok: false,
          error: 'This account signs in with Google, so its password is managed by Google.',
        };
      }
      const hash = await hashPassword(current);
      if (hash !== user.passwordHash) return { ok: false, error: 'Current password is incorrect.' };
      const issue = passwordIssues(next);
      if (issue) return { ok: false, error: issue };
      const nextHash = await hashPassword(next);
      commit((draft) => {
        const target = draft.users.find((u) => u.id === user.id);
        if (target) target.passwordHash = nextHash;
      });
      return { ok: true };
    },
    [commit, user],
  );

  const updateCentre = useCallback(
    (patch: Partial<ChcCentre>) => {
      if (!chc) return;
      commit((draft) => {
        const target = draft.centres.find((c) => c.id === chc.id);
        if (target) Object.assign(target, patch);
        logActivity(draft, chc.id, actorsName, 'Updated centre profile', 'centre', chc.id);
      });
    },
    [chc, commit, actorsName],
  );

  const updateProfileName = useCallback(
    (name: string) => {
      if (!user) return;
      commit((draft) => {
        const target = draft.users.find((u) => u.id === user.id);
        if (target) target.name = name;
      });
    },
    [commit, user],
  );

  /* ------------------------------------------------------------ bookings */

  const saveBooking = useCallback(
    (input: BookingInput, existingId?: string): ActionResult => {
      if (!chc) return { ok: false, error: 'No CHC workspace is active.' };
      const current = dbRef.current;
      if (!input.farmerName.trim()) return { ok: false, error: 'Farmer name is required.' };
      if (!/^\d{10}$/.test(input.mobile.replace(/\D/g, ''))) {
        return { ok: false, error: 'Enter a valid 10-digit mobile number.' };
      }
      if (!input.requiredDate) return { ok: false, error: 'Required date is required.' };
      if (!(input.durationHours > 0)) return { ok: false, error: 'Estimated duration must be more than zero.' };
      if (!(input.landArea > 0)) return { ok: false, error: 'Land area must be more than zero.' };

      const wantsAllocation = Boolean(input.machineryId || input.operatorId || input.tractorId);
      if (wantsAllocation) {
        const conflicts = checkAllocation(current, chc.id, {
          machineryId: input.machineryId || undefined,
          operatorId: input.needsOperator ? input.operatorId : undefined,
          tractorId: input.needsTractor ? input.tractorId : undefined,
          requiredDate: input.requiredDate,
          startTime: input.startTime,
          durationHours: input.durationHours,
          excludeBookingId: existingId,
        });
        if (conflicts.length > 0) {
          return { ok: false, error: conflicts[0].message, conflicts };
        }
      }

      const id = existingId ?? nextBookingId(current, chc.id);
      const actor = actorsName;

      commit((draft) => {
        let customer = draft.customers.find(
          (c) => c.chcId === chc.id && c.mobile === input.mobile.replace(/\D/g, ''),
        );
        if (!customer) {
          customer = {
            id: uid('cus'),
            chcId: chc.id,
            name: input.farmerName.trim(),
            mobile: input.mobile.replace(/\D/g, ''),
            village: input.village.trim(),
            address: input.address,
            createdAt: nowISO(),
          };
          draft.customers.push(customer);
        } else {
          customer.name = input.farmerName.trim();
          customer.village = input.village.trim();
          if (input.address) customer.address = input.address;
        }

        if (existingId) {
          const booking = draft.bookings.find((b) => b.id === existingId && b.chcId === chc.id);
          if (!booking) return;
          const rescheduled =
            booking.requiredDate !== input.requiredDate || booking.startTime !== input.startTime;
          Object.assign(booking, {
            customerId: customer.id,
            farmerName: input.farmerName.trim(),
            mobile: input.mobile.replace(/\D/g, ''),
            village: input.village.trim(),
            address: input.address,
            categoryId: input.categoryId,
            machineryId: input.machineryId || undefined,
            landArea: input.landArea,
            requiredDate: input.requiredDate,
            startTime: input.startTime,
            durationHours: input.durationHours,
            needsOperator: input.needsOperator,
            needsTractor: input.needsTractor,
            notes: input.notes,
            source: input.source,
            operatorId: input.needsOperator ? input.operatorId : undefined,
            tractorId: input.needsTractor ? input.tractorId : undefined,
            rentalAmount: input.rentalAmount,
            paymentStatus: input.paymentStatus ?? booking.paymentStatus,
            updatedAt: nowISO(),
          });
          booking.timeline.push({
            status: rescheduled ? 'rescheduled' : 'note',
            at: nowISO(),
            by: actor,
            note: rescheduled ? 'Booking rescheduled / details updated' : 'Booking details updated',
          });
          logActivity(draft, chc.id, actor, 'Updated booking', 'booking', booking.id);
          return;
        }

        const booking: Booking = {
          id,
          chcId: chc.id,
          customerId: customer.id,
          farmerName: input.farmerName.trim(),
          mobile: input.mobile.replace(/\D/g, ''),
          village: input.village.trim(),
          address: input.address,
          categoryId: input.categoryId,
          machineryId: input.machineryId || undefined,
          landArea: input.landArea,
          requiredDate: input.requiredDate,
          startTime: input.startTime,
          durationHours: input.durationHours,
          needsOperator: input.needsOperator,
          needsTractor: input.needsTractor,
          notes: input.notes,
          source: input.source,
          status: 'new',
          operatorId: input.needsOperator ? input.operatorId : undefined,
          tractorId: input.needsTractor ? input.tractorId : undefined,
          rentalAmount: input.rentalAmount,
          paymentStatus: input.paymentStatus ?? 'unpaid',
          provisional: false,
          createdAt: nowISO(),
          updatedAt: nowISO(),
          timeline: [{ status: 'new', at: nowISO(), by: actor, note: 'Request recorded' }],
        };

        if (!online) {
          booking.provisional = true;
          const op: SyncOp = {
            id: uid('sync'),
            chcId: chc.id,
            kind: 'booking.create',
            payload: { ...input, bookingId: id } as unknown as Record<string, unknown>,
            createdAt: nowISO(),
            status: 'pending',
          };
          draft.syncQueue.push(op);
          notify(
            draft,
            chc.id,
            `Offline booking ${id} saved provisionally`,
            'This device is offline. The booking is stored locally and must be verified before it is treated as a confirmed allocation.',
            'warning',
          );
        }

        draft.bookings.push(booking);
        logActivity(
          draft,
          chc.id,
          actor,
          `Created booking for ${booking.farmerName}`,
          'booking',
          booking.id,
        );
      });

      return { ok: true, id };
    },
    [chc, commit, actorsName, online],
  );

  const transitionBooking = useCallback(
    (id: string, to: BookingStatus, note?: string): ActionResult => {
      if (!chc) return { ok: false, error: 'No CHC workspace is active.' };
      const current = dbRef.current;
      const booking = current.bookings.find((b) => b.id === id && b.chcId === chc.id);
      if (!booking) return { ok: false, error: 'Booking not found.' };
      if (!canTransition(booking.status, to)) {
        return {
          ok: false,
          error: `A booking that is “${booking.status.replace(/_/g, ' ')}” cannot be moved to “${to.replace(
            /_/g,
            ' ',
          )}”.`,
        };
      }
      if (to === 'confirmed' || to === 'scheduled') {
        if (!booking.machineryId) {
          return { ok: false, error: 'Assign machinery to this booking before confirming it.' };
        }
        const conflicts = checkAllocation(current, chc.id, allocationFromBooking(booking));
        if (conflicts.length > 0) {
          return { ok: false, error: conflicts[0].message, conflicts };
        }
      }
      commit((draft) => {
        const target = draft.bookings.find((b) => b.id === id);
        if (!target) return;
        target.status = to;
        target.updatedAt = nowISO();
        target.timeline.push({ status: to, at: nowISO(), by: actorsName, note });
        logActivity(draft, chc.id, actorsName, `Marked booking ${to.replace(/_/g, ' ')}`, 'booking', id);
      });
      return { ok: true };
    },
    [chc, commit, actorsName],
  );

  const assignResources = useCallback(
    (
      id: string,
      allocation: { machineryId: string; operatorId?: string; tractorId?: string },
    ): ActionResult => {
      if (!chc) return { ok: false, error: 'No CHC workspace is active.' };
      const current = dbRef.current;
      const booking = current.bookings.find((b) => b.id === id && b.chcId === chc.id);
      if (!booking) return { ok: false, error: 'Booking not found.' };
      const conflicts = checkAllocation(current, chc.id, {
        machineryId: allocation.machineryId,
        operatorId: allocation.operatorId,
        tractorId: allocation.tractorId,
        requiredDate: booking.requiredDate,
        startTime: booking.startTime,
        durationHours: booking.durationHours,
        excludeBookingId: booking.id,
      });
      if (conflicts.length > 0) return { ok: false, error: conflicts[0].message, conflicts };

      commit((draft) => {
        const target = draft.bookings.find((b) => b.id === id);
        if (!target) return;
        target.machineryId = allocation.machineryId;
        target.operatorId = allocation.operatorId;
        target.tractorId = allocation.tractorId;
        target.updatedAt = nowISO();
        const machine = draft.machinery.find((m) => m.id === allocation.machineryId);
        const operator = draft.operators.find((o) => o.id === allocation.operatorId);
        target.timeline.push({
          status: 'assigned',
          at: nowISO(),
          by: actorsName,
          note: `${machine?.name ?? 'Machinery'} (${machine?.assetId ?? ''}) assigned${
            operator ? `, operator ${operator.name}` : ', no operator'
          }`,
        });
        if (target.status === 'new' || target.status === 'awaiting_confirmation') {
          target.status = 'confirmed';
          target.timeline.push({
            status: 'confirmed',
            at: nowISO(),
            by: actorsName,
            note: 'Confirmed on resource assignment',
          });
        }
        logActivity(
          draft,
          chc.id,
          actorsName,
          `Assigned ${machine?.assetId ?? 'machinery'} to ${target.id}`,
          'booking',
          target.id,
        );
      });
      return { ok: true };
    },
    [chc, commit, actorsName],
  );

  const dispatchBooking = useCallback(
    (id: string, input: DispatchInput): ActionResult => {
      if (!chc) return { ok: false, error: 'No CHC workspace is active.' };
      const current = dbRef.current;
      const booking = current.bookings.find((b) => b.id === id && b.chcId === chc.id);
      if (!booking) return { ok: false, error: 'Booking not found.' };
      if (!booking.machineryId) {
        return { ok: false, error: 'Assign machinery before dispatching this booking.' };
      }
      if (booking.status !== 'confirmed' && booking.status !== 'scheduled') {
        return {
          ok: false,
          error: 'Only confirmed or scheduled bookings can be dispatched.',
        };
      }
      const conflicts = checkAllocation(current, chc.id, {
        machineryId: booking.machineryId,
        operatorId: booking.operatorId,
        tractorId: booking.tractorId,
        requiredDate: booking.requiredDate,
        startTime: booking.startTime,
        durationHours: booking.durationHours,
        excludeBookingId: booking.id,
      });
      if (conflicts.length > 0) return { ok: false, error: conflicts[0].message, conflicts };

      commit((draft) => {
        const target = draft.bookings.find((b) => b.id === id);
        if (!target || !target.machineryId) return;
        if (target.status === 'confirmed') {
          target.status = 'scheduled';
          target.timeline.push({ status: 'scheduled', at: nowISO(), by: actorsName });
        }
        target.status = 'dispatched';
        target.updatedAt = nowISO();
        target.timeline.push({ status: 'dispatched', at: nowISO(), by: actorsName });
        draft.dispatches.push({
          id: uid('dsp'),
          chcId: chc.id,
          bookingId: target.id,
          machineryId: target.machineryId,
          operatorId: target.operatorId,
          dispatchedAt: nowISO(),
          startMeter: input.startMeter,
          condition: input.condition,
          notes: input.notes,
        });
        const machine = draft.machinery.find((m) => m.id === target.machineryId);
        if (machine) machine.hourMeter = Math.max(machine.hourMeter, input.startMeter);
        logActivity(draft, chc.id, actorsName, `Dispatched ${target.id}`, 'booking', target.id);
      });
      return { ok: true };
    },
    [chc, commit, actorsName],
  );

  const recordReturn = useCallback(
    (id: string, input: ReturnInput): ActionResult => {
      if (!chc) return { ok: false, error: 'No CHC workspace is active.' };
      const current = dbRef.current;
      const booking = current.bookings.find((b) => b.id === id && b.chcId === chc.id);
      if (!booking) return { ok: false, error: 'Booking not found.' };
      if (booking.status !== 'dispatched' && booking.status !== 'in_progress') {
        return { ok: false, error: 'Only dispatched or in-progress bookings can be returned.' };
      }
      if (!booking.machineryId) return { ok: false, error: 'This booking has no machinery assigned.' };

      commit((draft) => {
        const target = draft.bookings.find((b) => b.id === id);
        if (!target || !target.machineryId) return;
        target.status = 'returned';
        target.updatedAt = nowISO();
        target.timeline.push({
          status: 'returned',
          at: nowISO(),
          by: actorsName,
          note: input.condition === 'good' ? 'Returned in working condition' : 'Returned with damage',
        });
        draft.returns.push({
          id: uid('ret'),
          chcId: chc.id,
          bookingId: target.id,
          machineryId: target.machineryId,
          returnedAt: nowISO(),
          endMeter: input.endMeter,
          condition: input.condition,
          damageNotes: input.damageNotes,
          missingAccessories: input.missingAccessories,
          fuelLevel: input.fuelLevel,
          notes: input.notes,
        });
        const machine = draft.machinery.find((m) => m.id === target.machineryId);
        if (machine) {
          machine.hourMeter = Math.max(machine.hourMeter, input.endMeter);
          if (input.condition !== 'good') {
            if (machine.condition === 'excellent') machine.condition = 'good';
            else if (machine.condition === 'good') machine.condition = 'fair';
            draft.maintenance.push({
              id: uid('mnt'),
              chcId: chc.id,
              machineryId: machine.id,
              type: 'inspection',
              date: todayISO(),
              description:
                input.condition === 'major_damage'
                  ? `Major damage on return: ${input.damageNotes ?? 'inspection required'}`
                  : `Minor damage on return: ${input.damageNotes ?? 'inspection required'}`,
              cost: 0,
              completed: false,
              createdBy: actorsName,
            });
            notify(
              draft,
              chc.id,
              `Inspection required for ${machine.assetId}`,
              `${machine.name} was returned with damage and has been taken out of the available pool.`,
              input.condition === 'major_damage' ? 'danger' : 'warning',
            );
          }
        }
        logActivity(draft, chc.id, actorsName, `Recorded return for ${target.id}`, 'booking', target.id);
      });
      return { ok: true };
    },
    [chc, commit, actorsName],
  );

  const addBookingNote = useCallback(
    (id: string, note: string) => {
      if (!chc || !note.trim()) return;
      commit((draft) => {
        const target = draft.bookings.find((b) => b.id === id && b.chcId === chc.id);
        if (target) {
          target.timeline.push({ status: 'note', at: nowISO(), by: actorsName, note: note.trim() });
          target.updatedAt = nowISO();
        }
      });
    },
    [chc, commit, actorsName],
  );

  const setPayment = useCallback(
    (id: string, paymentStatus: Booking['paymentStatus'], amount?: number) => {
      if (!chc) return;
      commit((draft) => {
        const target = draft.bookings.find((b) => b.id === id && b.chcId === chc.id);
        if (!target) return;
        target.paymentStatus = paymentStatus;
        if (typeof amount === 'number' && amount >= 0) target.rentalAmount = amount;
        target.timeline.push({
          status: 'note',
          at: nowISO(),
          by: actorsName,
          note: `Payment marked ${paymentStatus}${typeof amount === 'number' ? ` (₹${amount})` : ''}`,
        });
      });
    },
    [chc, commit, actorsName],
  );

  const logAiExtraction = useCallback(
    (input: { provider: string; input: string; output: string }) => {
      if (!chc) return;
      commit((draft) => {
        draft.aiLogs.unshift({
          id: uid('ai'),
          chcId: chc.id,
          at: nowISO(),
          provider: input.provider,
          input: input.input.slice(0, 1000),
          output: input.output.slice(0, 2000),
          accepted: false,
        });
        draft.aiLogs = draft.aiLogs.slice(0, 100);
      });
    },
    [chc, commit],
  );

  /* ----------------------------------------------------------- machinery */

  const addMachinery = useCallback(
    (input: Omit<Machinery, 'id' | 'chcId' | 'createdAt'>): ActionResult => {
      if (!chc) return { ok: false, error: 'No CHC workspace is active.' };
      if (!input.name.trim()) return { ok: false, error: 'Machine name is required.' };
      if (!input.assetId.trim()) return { ok: false, error: 'Asset ID is required.' };
      if (
        dbRef.current.machinery.some(
          (m) => m.chcId === chc.id && m.assetId.toLowerCase() === input.assetId.trim().toLowerCase(),
        )
      ) {
        return { ok: false, error: 'This asset ID is already used in your centre.' };
      }
      const id = uid('mch');
      commit((draft) => {
        draft.machinery.push({
          ...input,
          id,
          chcId: chc.id,
          assetId: input.assetId.trim(),
          createdAt: nowISO(),
        });
        logActivity(draft, chc.id, actorsName, `Added machinery ${input.assetId}`, 'machinery', id);
      });
      return { ok: true, id };
    },
    [chc, commit, actorsName],
  );

  const updateMachinery = useCallback(
    (id: string, patch: Partial<Machinery>): ActionResult => {
      if (!chc) return { ok: false, error: 'No CHC workspace is active.' };
      const exists = dbRef.current.machinery.find((m) => m.id === id && m.chcId === chc.id);
      if (!exists) return { ok: false, error: 'Machinery not found.' };
      if (
        patch.assetId &&
        dbRef.current.machinery.some(
          (m) =>
            m.chcId === chc.id &&
            m.id !== id &&
            m.assetId.toLowerCase() === patch.assetId!.toLowerCase(),
        )
      ) {
        return { ok: false, error: 'This asset ID is already used by another machine.' };
      }
      commit((draft) => {
        const target = draft.machinery.find((m) => m.id === id);
        if (!target) return;
        Object.assign(target, patch);
        logActivity(draft, chc.id, actorsName, `Updated machinery ${target.assetId}`, 'machinery', id);
      });
      return { ok: true };
    },
    [chc, commit, actorsName],
  );

  const setMachineryInactive = useCallback(
    (id: string, inactive: boolean) => {
      if (!chc) return;
      const activeBookings = dbRef.current.bookings.filter(
        (b) => b.machineryId === id && ACTIVE_STATUSES.includes(b.status),
      );
      if (inactive && activeBookings.length > 0) {
        pushToast('This machine has active bookings. Complete or cancel them first.', 'error');
        return;
      }
      commit((draft) => {
        const target = draft.machinery.find((m) => m.id === id && m.chcId === chc.id);
        if (!target) return;
        target.status = inactive ? 'inactive' : 'available';
        logActivity(
          draft,
          chc.id,
          actorsName,
          `${inactive ? 'Deactivated' : 'Reactivated'} ${target.assetId}`,
          'machinery',
          id,
        );
      });
    },
    [chc, commit, actorsName, pushToast],
  );

  /* ----------------------------------------------------------- operators */

  const addOperator = useCallback(
    (input: Omit<Operator, 'id' | 'chcId' | 'createdAt'>): ActionResult => {
      if (!chc) return { ok: false, error: 'No CHC workspace is active.' };
      if (!input.name.trim()) return { ok: false, error: 'Operator name is required.' };
      if (!/^\d{10}$/.test(input.mobile.replace(/\D/g, ''))) {
        return { ok: false, error: 'Enter a valid 10-digit mobile number.' };
      }
      const id = uid('opr');
      commit((draft) => {
        draft.operators.push({ ...input, id, chcId: chc.id, createdAt: nowISO() });
        logActivity(draft, chc.id, actorsName, `Added operator ${input.name}`, 'operator', id);
      });
      return { ok: true, id };
    },
    [chc, commit, actorsName],
  );

  const updateOperator = useCallback(
    (id: string, patch: Partial<Operator>): ActionResult => {
      if (!chc) return { ok: false, error: 'No CHC workspace is active.' };
      commit((draft) => {
        const target = draft.operators.find((o) => o.id === id && o.chcId === chc.id);
        if (target) Object.assign(target, patch);
      });
      return { ok: true };
    },
    [chc, commit],
  );

  const setOperatorActive = useCallback(
    (id: string, active: boolean) => {
      if (!chc) return;
      commit((draft) => {
        const target = draft.operators.find((o) => o.id === id && o.chcId === chc.id);
        if (!target) return;
        target.active = active;
        logActivity(
          draft,
          chc.id,
          actorsName,
          `${active ? 'Activated' : 'Deactivated'} operator ${target.name}`,
          'operator',
          id,
        );
      });
    },
    [chc, commit, actorsName],
  );

  /* --------------------------------------------------------- maintenance */

  const addMaintenance = useCallback(
    (input: {
      machineryId: string;
      type: MaintenanceRecord['type'];
      date: string;
      description: string;
      cost: number;
      nextServiceDate?: string;
      completed?: boolean;
    }): ActionResult => {
      if (!chc) return { ok: false, error: 'No CHC workspace is active.' };
      const machine = dbRef.current.machinery.find((m) => m.id === input.machineryId && m.chcId === chc.id);
      if (!machine) return { ok: false, error: 'Select a machine from your centre.' };
      if (!input.description.trim()) return { ok: false, error: 'Describe the work carried out or required.' };
      if (input.cost < 0) return { ok: false, error: 'Cost cannot be negative.' };
      const id = uid('mnt');
      commit((draft) => {
        draft.maintenance.unshift({
          id,
          chcId: chc.id,
          machineryId: input.machineryId,
          type: input.type,
          date: input.date,
          nextServiceDate: input.nextServiceDate,
          description: input.description.trim(),
          cost: input.cost,
          completed: Boolean(input.completed),
          createdBy: actorsName,
        });
        const target = draft.machinery.find((m) => m.id === input.machineryId);
        if (target && input.nextServiceDate) target.nextServiceDate = input.nextServiceDate;
        if (!input.completed && input.type === 'breakdown') {
          notify(
            draft,
            chc.id,
            `Breakdown reported: ${machine.assetId}`,
            `${machine.name} has been removed from the available pool pending repair.`,
            'danger',
          );
        }
        logActivity(
          draft,
          chc.id,
          actorsName,
          `Logged ${input.type} for ${machine.assetId}`,
          'maintenance',
          id,
        );
      });
      return { ok: true, id };
    },
    [chc, commit, actorsName],
  );

  const completeMaintenance = useCallback(
    (id: string, input: { cost?: number; nextServiceDate?: string }) => {
      if (!chc) return;
      commit((draft) => {
        const record = draft.maintenance.find((m) => m.id === id && m.chcId === chc.id);
        if (!record) return;
        record.completed = true;
        if (typeof input.cost === 'number') record.cost = input.cost;
        if (input.nextServiceDate) {
          record.nextServiceDate = input.nextServiceDate;
          const machine = draft.machinery.find((m) => m.id === record.machineryId);
          if (machine) machine.nextServiceDate = input.nextServiceDate;
        }
        logActivity(draft, chc.id, actorsName, 'Closed maintenance record', 'maintenance', id);
      });
    },
    [chc, commit, actorsName],
  );

  /* -------------------------------------------------------- notifications */

  const markNotificationRead = useCallback(
    (id: string) => {
      if (!chc) return;
      commit((draft) => {
        const target = draft.notifications.find((n) => n.id === id && n.chcId === chc.id);
        if (target) target.read = true;
      });
    },
    [chc, commit],
  );

  const markAllNotificationsRead = useCallback(() => {
    if (!chc) return;
    commit((draft) => {
      draft.notifications.forEach((n) => {
        if (n.chcId === chc.id) n.read = true;
      });
    });
  }, [chc, commit]);

  /* --------------------------------------------------------------- sync */

  const flushSync = useCallback(() => {
    if (!chc) return;
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      pushToast('Still offline. Changes stay saved on this device.', 'info');
      return;
    }
    const pending = dbRef.current.syncQueue.filter(
      (o) => o.chcId === chc.id && o.status === 'pending',
    );
    if (pending.length === 0) return;

    commit((draft) => {
      let verified = 0;
      let conflicting = 0;
      for (const op of draft.syncQueue.filter((o) => o.chcId === chc.id && o.status === 'pending')) {
        const payload = op.payload as unknown as BookingInput & { bookingId: string };
        const booking = draft.bookings.find(
          (b) => b.id === payload.bookingId && b.chcId === chc.id,
        );
        if (!booking) {
          op.status = 'failed';
          op.message = 'The local booking no longer exists.';
          continue;
        }
        const conflicts = checkAllocation(draft, chc.id, {
          machineryId: payload.machineryId,
          operatorId: payload.needsOperator ? payload.operatorId : undefined,
          tractorId: payload.needsTractor ? payload.tractorId : undefined,
          requiredDate: payload.requiredDate,
          startTime: payload.startTime,
          durationHours: payload.durationHours,
          excludeBookingId: booking.id,
        });
        if (conflicts.length > 0) {
          op.status = 'conflict';
          op.message = conflicts.map((c) => c.message).join(' ');
          conflicting += 1;
          notify(
            draft,
            chc.id,
            `Sync conflict on ${booking.id}`,
            `${op.message} The booking remains provisional — reassign or cancel it.`,
            'danger',
          );
        } else {
          op.status = 'synced';
          booking.provisional = false;
          booking.timeline.push({
            status: 'note',
            at: nowISO(),
            by: 'sync',
            note: 'Offline booking verified against the centre register.',
          });
          verified += 1;
        }
      }
      if (verified > 0) {
        logActivity(
          draft,
          chc.id,
          actorsName,
          `Verified ${verified} offline booking(s)`,
          'sync',
          chc.id,
        );
      }
      if (conflicting > 0) pushToast(`${conflicting} offline booking(s) have scheduling conflicts.`, 'error');
      else if (verified > 0) pushToast(`${verified} offline booking(s) verified.`, 'success');
    });
  }, [chc, commit, actorsName, pushToast]);

  const retrySyncOp = useCallback(
    (opId: string) => {
      if (!chc) return;
      commit((draft) => {
        const op = draft.syncQueue.find((o) => o.id === opId && o.chcId === chc.id);
        if (op && op.status !== 'synced') {
          op.status = 'pending';
          op.message = undefined;
        }
      });
      pushToast('Queued for another verification attempt.', 'info');
    },
    [chc, commit, pushToast],
  );

  useEffect(() => {
    if (!ready || !chc) return;
    flushSync();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, online, chc?.id]);

  /* ------------------------------------------------------------- records */

  const clearOperationalData = useCallback(() => {
    if (!chc) return;
    commit((draft) => {
      draft.customers = draft.customers.filter((c) => c.chcId !== chc.id);
      draft.machinery = draft.machinery.filter((m) => m.chcId !== chc.id);
      draft.operators = draft.operators.filter((o) => o.chcId !== chc.id);
      draft.bookings = draft.bookings.filter((b) => b.chcId !== chc.id);
      draft.dispatches = draft.dispatches.filter((d) => d.chcId !== chc.id);
      draft.returns = draft.returns.filter((d) => d.chcId !== chc.id);
      draft.maintenance = draft.maintenance.filter((m) => m.chcId !== chc.id);
      draft.activity = draft.activity.filter((a) => a.chcId !== chc.id);
      draft.notifications = draft.notifications.filter((n) => n.chcId !== chc.id);
      draft.syncQueue = draft.syncQueue.filter((s) => s.chcId !== chc.id);
      logActivity(draft, chc.id, actorsName, 'Cleared all operational records', 'centre', chc.id);
    });
    pushToast('All operational records cleared for this centre.', 'info');
  }, [chc, commit, actorsName, pushToast]);

  /* --------------------------------------------------------- marketplace */

  /**
   * The vendor's provider profile: type, service area and verification state.
   * Created on first save so an existing centre gains a marketplace presence
   * without any migration step.
   */
  const saveVendorProfile = useCallback(
    (patch: Partial<VendorProfile>): ActionResult => {
      if (!chc) return { ok: false, error: 'No vendor workspace is active.' };
      commit((draft) => {
        let profile = draft.vendors.find((v) => v.chcId === chc.id);
        if (!profile) {
          profile = {
            id: uid('vnd'),
            chcId: chc.id,
            providerType: 'chc',
            village: chc.address ?? '',
            district: chc.district,
            state: chc.state,
            phone: chc.phone,
            verification: 'pending',
            serviceDistricts: chc.district ? [chc.district] : [],
            serviceRadiusKm: 25,
            demo: false,
            createdAt: nowISO(),
          };
          draft.vendors.push(profile);
        }
        Object.assign(profile, patch);
        logActivity(draft, chc.id, actorsName, 'Updated provider profile', 'vendor', profile.id);
      });
      return { ok: true };
    },
    [chc, commit, actorsName],
  );

  /**
   * A farmer's requirement. No price is attached: money exists only once a
   * vendor quotes from its own rate card.
   */
  const createServiceRequest = useCallback(
    async (input: {
      categoryId: string;
      acres: number;
      district: string;
      village: string;
      farmerName: string;
      mobile: string;
      requiredDate: string;
    }): Promise<ActionResult> => {
      const district = input.district.trim();
      const mobile = input.mobile.replace(/\D/g, '').slice(-10);
      if (!input.categoryId) return { ok: false, error: 'काम चुनें।' };
      if (!(input.acres > 0)) return { ok: false, error: 'खेत का नाप ज़रूरी है।' };
      if (!district) return { ok: false, error: 'गांव / जिला लिखें।' };
      if (!/^[6-9]\d{9}$/.test(mobile)) return { ok: false, error: 'सही 10 अंकों का मोबाइल नंबर डालें।' };

      const farmerName = input.farmerName.trim() || 'किसान';

      // With a backend the request id is assigned by the database, so two
      // farmers on different phones can never receive the same REQ number.
      if (supabase) {
        const remote = await submitServiceRequest({
          categoryId: input.categoryId,
          acres: input.acres,
          district,
          village: input.village.trim(),
          farmerName,
          mobile,
          requiredDate: input.requiredDate,
        });
        if (!remote.ok || !remote.id) {
          return { ok: false, error: remote.error ?? 'अनुरोध सेव नहीं हुआ। फिर कोशिश करें।' };
        }
        const id = remote.id;
        commit((draft) => {
          draft.requests.unshift({
            id,
            categoryId: input.categoryId,
            acres: input.acres,
            district,
            village: input.village.trim(),
            farmerName,
            mobile,
            requiredDate: input.requiredDate,
            status: 'submitted',
            createdAt: nowISO(),
          });
        });
        return { ok: true, id };
      }

      const id = newRequestId(dbRef.current.requests);
      commit((draft) => {
        draft.requests.unshift({
          id,
          categoryId: input.categoryId,
          acres: input.acres,
          district,
          village: input.village.trim(),
          farmerName,
          mobile,
          requiredDate: input.requiredDate,
          status: 'submitted',
          createdAt: nowISO(),
        });
      });
      return { ok: true, id };
    },
    [commit],
  );

  /**
   * Vendor sends the locked itemised quote. Every rupee comes from the rate card
   * on the chosen machine; nothing here is estimated.
   */
  const sendQuote = useCallback(
    (input: {
      requestId: string;
      machineryId: string;
      operatorId?: string;
      note?: string;
    }): ActionResult => {
      if (!chc) return { ok: false, error: 'No vendor workspace is active.' };
      const current = dbRef.current;
      const request = current.requests.find((r) => r.id === input.requestId);
      if (!request) return { ok: false, error: 'Request not found.' };
      if (!requestIsOpen(request)) return { ok: false, error: 'This request is already closed.' };
      const machine = current.machinery.find(
        (m) => m.id === input.machineryId && m.chcId === chc.id,
      );
      if (!machine) return { ok: false, error: 'Choose a machine from your own inventory.' };
      if (!isQuotable(machine)) {
        return { ok: false, error: 'Put a rate per acre on this machine before quoting.' };
      }
      const vendor = current.vendors.find((v) => v.chcId === chc.id);
      if (!vendor) {
        return { ok: false, error: 'Save your provider profile and service area first.' };
      }
      if (!isServiceable(vendor, machine, request.district)) {
        return {
          ok: false,
          error: `इस मशीन का दायरा ${request.district} तक नहीं है। पहले सेवा जिले जोड़ें।`,
        };
      }
      const operator = input.operatorId
        ? current.operators.find((o) => o.id === input.operatorId && o.chcId === chc.id)
        : undefined;
      if (input.operatorId && !operator) {
        return { ok: false, error: 'That operator is not in your team.' };
      }
      // Model A: the vendor supplies the operator. SHRAMIK never does.
      if (!machine.operatorIncluded && !operator) {
        return { ok: false, error: 'अपना ऑपरेटर चुनें — SHRAMIK ऑपरेटर नहीं देता।' };
      }
      const { lines, total } = buildQuote(vendor, machine, request.acres);
      if (!quoteIsSellable(lines)) return { ok: false, error: 'This machine has no usable rate.' };
      const id = uid('qt');
      commit((draft) => {
        draft.quotes = draft.quotes.filter(
          (q) => !(q.requestId === request.id && q.chcId === chc.id && q.status === 'sent'),
        );
        draft.quotes.unshift({
          id,
          requestId: request.id,
          chcId: chc.id,
          machineryId: machine.id,
          operatorId: operator?.id,
          acres: request.acres,
          lines,
          total,
          note: input.note?.trim() || undefined,
          status: 'sent',
          createdAt: nowISO(),
        });
        const req = draft.requests.find((r) => r.id === request.id);
        if (req && canRequestTransition(req.status, 'quoted')) req.status = 'quoted';
        notify(
          draft,
          chc.id,
          `Quote sent for ${request.id}`,
          `${machine.assetId} · ₹${total.toLocaleString('en-IN')}`,
          'info',
        );
        logActivity(draft, chc.id, actorsName, `Quoted ${request.id}`, 'quote', id);
      });
      return { ok: true, id };
    },
    [chc, commit, actorsName],
  );

  /**
   * Farmer approves one quote. This is the only path that creates a booking from
   * a marketplace request, and it reuses the vendor's existing booking record so
   * dispatch, return and maintenance keep working unchanged.
   */
  const approveQuote = useCallback(
    async (quoteId: string): Promise<ActionResult> => {
      const current = dbRef.current;
      const quote = current.quotes.find((q) => q.id === quoteId);
      if (!quote) return { ok: false, error: 'Quote not found.' };
      if (quote.status !== 'sent') return { ok: false, error: 'This quote is no longer open.' };
      const request = current.requests.find((r) => r.id === quote.requestId);
      if (!request) return { ok: false, error: 'Request not found.' };
      if (!canRequestTransition(request.status, 'approved')) {
        return { ok: false, error: 'This request cannot be approved.' };
      }
      const machine = current.machinery.find((m) => m.id === quote.machineryId);
      if (!machine) return { ok: false, error: 'The quoted machine no longer exists.' };
      if (!machine.operatorIncluded && !quote.operatorId) {
        return { ok: false, error: 'The vendor has not assigned an operator yet.' };
      }

      // With a backend the approval is re-checked and the booking is created on
      // the server, so a tampered browser cannot lock a price the vendor never
      // offered, and the vendor's dispatch screens see a normal booking.
      if (supabase) {
        const remote = await approveServiceQuote(quote.requestId, quote.id);
        if (!remote.ok || !remote.bookingId) {
          return { ok: false, error: remote.error ?? 'बुकिंग नहीं हो पाई। फिर कोशिश करें।' };
        }
        const bookingId = remote.bookingId;
        commit((draft) => {
          draft.quotes.forEach((q) => {
            if (q.requestId === quote.requestId && q.status === 'sent') {
              q.status = q.id === quote.id ? 'approved' : 'declined';
            }
          });
          const req = draft.requests.find((r) => r.id === quote.requestId);
          if (req) {
            req.status = 'approved';
            req.bookingId = bookingId;
          }
        });
        return { ok: true, id: bookingId };
      }

      const bookingId = nextBookingId(current, quote.chcId);
      const lockedTotal = quote.total;
      commit((draft) => {
        draft.quotes.forEach((q) => {
          if (q.requestId === quote.requestId) q.status = q.id === quote.id ? 'approved' : 'declined';
        });
        const req = draft.requests.find((r) => r.id === quote.requestId);
        if (!req) return;
        req.status = 'approved';
        req.bookingId = bookingId;

        let customer = draft.customers.find(
          (c) => c.chcId === quote.chcId && c.mobile === request.mobile,
        );
        if (!customer) {
          customer = {
            id: uid('cus'),
            chcId: quote.chcId,
            name: request.farmerName,
            mobile: request.mobile,
            village: request.village,
            createdAt: nowISO(),
          };
          draft.customers.push(customer);
        }

        draft.bookings.push({
          id: bookingId,
          chcId: quote.chcId,
          customerId: customer.id,
          farmerName: request.farmerName,
          mobile: request.mobile,
          village: request.village,
          categoryId: request.categoryId,
          machineryId: quote.machineryId,
          landArea: quote.acres,
          requiredDate: request.requiredDate,
          startTime: '08:00',
          durationHours: Math.max(2, Math.round(quote.acres * 1.5)),
          needsOperator: !machine.operatorIncluded,
          needsTractor: machine.categoryId === 'tractor',
          notes: `SHRAMIK ${request.id} · quote ${quote.id} locked at ₹${lockedTotal}`,
          source: 'other',
          status: 'confirmed',
          operatorId: quote.operatorId,
          rentalAmount: lockedTotal,
          paymentStatus: 'unpaid',
          provisional: false,
          createdAt: nowISO(),
          updatedAt: nowISO(),
          timeline: [
            {
              status: 'new',
              at: nowISO(),
              by: request.farmerName,
              note: `Request ${request.id} received through SHRAMIK`,
            },
            {
              status: 'confirmed',
              at: nowISO(),
              by: 'SHRAMIK',
              note: `Quote ${quote.id} approved by farmer · ₹${lockedTotal} locked`,
            },
          ],
        });
        notify(
          draft,
          quote.chcId,
          `Booking ${bookingId} locked`,
          `${request.farmerName} approved quote ${quote.id} · ₹${lockedTotal.toLocaleString('en-IN')}`,
          'success',
        );
        logActivity(
          draft,
          quote.chcId,
          actorsName,
          `Booking ${bookingId} created from quote ${quote.id}`,
          'booking',
          bookingId,
        );
      });
      return { ok: true, id: bookingId };
    },
    [commit, actorsName],
  );

  const declineQuote = useCallback(
    (quoteId: string) => {
      commit((draft) => {
        const quote = draft.quotes.find((q) => q.id === quoteId);
        if (quote && quote.status === 'sent') quote.status = 'declined';
      });
    },
    [commit],
  );

  /**
   * SHRAMIK Anubhav: three words instead of five stars. One review per completed
   * booking; the vendor cannot edit or delete it.
   */
  const submitReview = useCallback(
    (input: { bookingId: string; verdict: ReviewVerdict; tags: string[] }): ActionResult => {
      const current = dbRef.current;
      const booking = current.bookings.find((b) => b.id === input.bookingId);
      if (!booking) return { ok: false, error: 'Booking not found.' };
      if (booking.status !== 'completed' && booking.status !== 'returned') {
        return { ok: false, error: 'काम पूरा होने पर ही अनुभव दर्ज होगा।' };
      }
      if (current.reviews.some((r) => r.bookingId === input.bookingId)) {
        return { ok: false, error: 'इस बुकिंग का अनुभव पहले ही दर्ज है।' };
      }
      const id = uid('rev');
      commit((draft) => {
        draft.reviews.unshift({
          id,
          bookingId: input.bookingId,
          chcId: booking.chcId,
          verdict: input.verdict,
          tags: input.tags,
          createdAt: nowISO(),
        });
      });
      return { ok: true, id };
    },
    [commit],
  );

  /** Re-reads the requests this provider may quote. */
  const refreshProviderRequests = useCallback(async () => {
    if (!supabase) return;
    const { requests, error } = await loadProviderRequests();
    if (error) {
      console.warn('[shramik] request refresh failed:', error);
      return;
    }
    commit((draft) => mergeById(draft.requests, requests));
  }, [commit]);

  /**
   * Re-reads one farmer request together with every quote sent for it. Only the
   * rows for that request are merged, and foreign vendor rows are cached for
   * display — they are never pushed back to the server.
   */
  const refreshFarmerRequest = useCallback(
    async (requestId: string) => {
      if (!supabase || !requestId) return;
      const { bundle, error } = await loadFarmerBundle(requestId);
      if (error || !bundle) {
        if (error) console.warn('[shramik] quote refresh failed:', error);
        return;
      }
      commit((draft) => {
        if (bundle.request) mergeById(draft.requests, [bundle.request]);
        mergeById(draft.quotes, bundle.quotes);
        mergeById(draft.centres, bundle.centres);
        mergeById(draft.vendors, bundle.vendors);
        mergeById(draft.machinery, bundle.machinery);
        mergeById(draft.operators, bundle.operators);
        mergeById(draft.reviews, bundle.reviews);
      });
    },
    [commit],
  );

  const value: AppValue = {
    ready,
    db,
    backend: supabase ? 'supabase' : 'local',
    user,
    chc,
    role: membership?.role ?? null,
    online,
    lang,
    t,
    setLang,
    toasts,
    pushToast,
    dismissToast,
    login,
    register,
    logout,
    resetPassword,
    changePassword,
    updateCentre,
    updateProfileName,
    saveBooking,
    transitionBooking,
    assignResources,
    dispatchBooking,
    recordReturn,
    addBookingNote,
    setPayment,
    logAiExtraction,
    addMachinery,
    updateMachinery,
    setMachineryInactive,
    addOperator,
    updateOperator,
    setOperatorActive,
    addMaintenance,
    completeMaintenance,
    markNotificationRead,
    markAllNotificationsRead,
    flushSync,
    retrySyncOp,
    signInWithGoogle,
    clearOperationalData,
    saveVendorProfile,
    createServiceRequest,
    sendQuote,
    approveQuote,
    declineQuote,
    submitReview,
    refreshProviderRequests,
    refreshFarmerRequest,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}

export { addDays };
