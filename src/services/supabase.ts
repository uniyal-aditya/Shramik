import { createClient, type SupabaseClient } from '@supabase/supabase-js';

/**
 * Supabase is used for identity only in this build: Google sign-in through
 * Supabase Auth. The centre's operational records still live in IndexedDB on
 * this device (see README). When the two public variables are absent the app
 * runs entirely on local email/password accounts and says so in the UI.
 */
const url = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim();
const anonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim();

export const supabaseConfigured = Boolean(url && anonKey);

export const supabase: SupabaseClient | null = supabaseConfigured
  ? createClient(url as string, anonKey as string, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        flowType: 'pkce',
      },
    })
  : null;

/** Where Supabase should return the user after Google sign-in. */
export function oauthRedirectUrl(): string {
  return `${window.location.origin}/login`;
}
