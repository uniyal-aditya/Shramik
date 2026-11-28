import type {
  ChcCentre,
  Machinery,
  Operator,
  Quote,
  Review,
  ServiceRequest,
  VendorProfile,
} from '../types';
import { supabase } from './supabase';

/**
 * The farmer side of SHRAMIK.
 *
 * A farmer is not asked to create an account: they submit a requirement, and the
 * database hands back a one-time access token for that request. The token is the
 * only credential, so the farmer can read the quotes and approve one from any
 * device that holds it — and no provider can ever read it (the token lives in a
 * column that providers have no SELECT privilege on).
 *
 * Quotes and approvals go through SECURITY DEFINER functions, so the price the
 * farmer locks is re-checked on the server against the vendor's own quote.
 */

const TOKEN_PREFIX = 'shramik.request.';

export function rememberRequestToken(requestId: string, token: string) {
  try {
    window.localStorage.setItem(TOKEN_PREFIX + requestId, token);
  } catch {
    // Storage can be unavailable in private mode; the caller still gets the id.
  }
}

export function requestToken(requestId: string): string | null {
  try {
    return window.localStorage.getItem(TOKEN_PREFIX + requestId);
  } catch {
    return null;
  }
}

export interface RequestInput {
  categoryId: string;
  acres: number;
  district: string;
  village: string;
  farmerName: string;
  mobile: string;
  requiredDate: string;
}

export interface FarmerBundle {
  request?: ServiceRequest;
  quotes: Quote[];
  centres: ChcCentre[];
  vendors: VendorProfile[];
  machinery: Machinery[];
  operators: Operator[];
  reviews: Review[];
}

export async function submitServiceRequest(
  input: RequestInput,
): Promise<{ ok: boolean; id?: string; error?: string }> {
  if (!supabase) {
    return { ok: false, error: 'The marketplace server is not configured.' };
  }
  const { data, error } = await supabase.rpc('submit_service_request', {
    p_category: input.categoryId,
    p_acres: input.acres,
    p_district: input.district,
    p_village: input.village,
    p_name: input.farmerName,
    p_mobile: input.mobile,
    p_date: input.requiredDate,
  });
  if (error) return { ok: false, error: error.message };

  const row = data as { id?: string; accessToken?: string } | null;
  if (!row?.id) return { ok: false, error: 'The request could not be saved.' };
  if (row.accessToken) rememberRequestToken(row.id, row.accessToken);
  return { ok: true, id: row.id };
}

export async function loadFarmerBundle(
  requestId: string,
): Promise<{ bundle?: FarmerBundle; error?: string }> {
  if (!supabase) return { error: 'The marketplace server is not configured.' };
  const token = requestToken(requestId);
  if (!token) {
    return {
      error: 'Is device par is request ki chaabi nahi hai. Request dobara bhejein.',
    };
  }
  const { data, error } = await supabase.rpc('service_request_bundle', {
    p_request: requestId,
    p_token: token,
  });
  if (error) return { error: error.message };
  if (!data) return { error: 'Request not found, or the access key does not match.' };

  const raw = data as Record<string, unknown>;
  const list = <T>(value: unknown): T[] => (Array.isArray(value) ? (value as T[]) : []);
  return {
    bundle: {
      request: (raw.request as ServiceRequest | null) ?? undefined,
      quotes: list<Quote>(raw.quotes),
      centres: list<ChcCentre>(raw.centres),
      vendors: list<VendorProfile>(raw.vendors),
      machinery: list<Machinery>(raw.machinery),
      operators: list<Operator>(raw.operators),
      reviews: list<Review>(raw.reviews),
    },
  };
}

export async function approveServiceQuote(
  requestId: string,
  quoteId: string,
): Promise<{ ok: boolean; bookingId?: string; error?: string }> {
  if (!supabase) return { ok: false, error: 'The marketplace server is not configured.' };
  const token = requestToken(requestId);
  if (!token) {
    return { ok: false, error: 'Is device par is request ki chaabi nahi hai. Request dobara bhejein.' };
  }
  const { data, error } = await supabase.rpc('approve_service_quote', {
    p_request: requestId,
    p_token: token,
    p_quote: quoteId,
  });
  if (error) return { ok: false, error: error.message };

  const result = data as { bookingId?: string; error?: string } | null;
  if (result?.error) return { ok: false, error: result.error };
  if (!result?.bookingId) return { ok: false, error: 'The booking could not be created.' };
  return { ok: true, bookingId: result.bookingId };
}

/** What a farmer may see of a machine before any quote: public fields only. */
export interface PublicListing {
  id: string;
  chcId: string;
  name: string;
  categoryId: string;
  brand?: string;
  model?: string;
  photoUrl?: string;
  ratePerAcre: number;
  operatorIncluded: boolean;
  fuelIncluded: boolean;
  transportAvailable: boolean;
  centreName: string;
  village: string;
  district: string;
}

/** Supabase mode: machines whose service area covers this district. */
export async function loadPublicListings(
  district: string,
  categories: string[],
): Promise<{ listings: PublicListing[]; error?: string }> {
  if (!supabase) return { listings: [] };
  const { data, error } = await supabase.rpc('public_machine_listings', {
    p_district: district,
    p_categories: categories,
  });
  if (error) return { listings: [], error: error.message };
  return { listings: Array.isArray(data) ? (data as PublicListing[]) : [] };
}
