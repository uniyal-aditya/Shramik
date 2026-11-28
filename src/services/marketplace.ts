import type {
  ChcCentre,
  Database,
  Machinery,
  Quote,
  QuoteLine,
  Review,
  ReviewVerdict,
  ServiceRequest,
  ServiceRequestStatus,
  VendorProfile,
} from '../types';

/**
 * SHRAMIK marketplace rules.
 *
 * This module is the single place that answers three questions:
 *
 *   1. May this vendor see and quote this farmer's request?  (serviceability)
 *   2. What exactly does that machine cost for this field?     (arithmetic)
 *   3. Which request/quote status changes are legal?          (transitions)
 *
 * It contains no React, no storage and no network. Both the farmer screens and
 * the vendor inbox call into it, so a quote can never be produced by a second,
 * slightly different code path.
 *
 * Prices are never estimated by a model and never invented here: every rupee
 * comes from the vendor's own rate card on the machinery record.
 */

/* ------------------------------------------------------------------ work types */

/**
 * Farmer-facing work → the machinery categories that can perform it.
 * A work type a farmer picks is a *need*, not a machine name; this is the bridge
 * that lets someone who does not know the word "rotavator" still be matched.
 */
export const WORK_CATEGORIES: Record<string, string[]> = {
  tillage: ['rotavator', 'cultivator', 'tractor', 'power_tiller'],
  sowing: ['super_seeder', 'happy_seeder', 'tractor'],
  harvest: ['combine_harvester', 'tractor'],
  spray: ['sprayer', 'tractor'],
  thresh: ['thresher', 'tractor'],
  transport: ['tractor', 'other'],
  baling: ['other', 'tractor'],
  irrigation: ['power_tiller', 'other'],
};

export function categoriesForWork(workId: string | null | undefined): string[] {
  if (!workId) return [];
  return WORK_CATEGORIES[workId] ?? [];
}

/**
 * Reverse lookup: a request stores the primary machinery category, and the
 * vendor inbox needs the original work type back to match machines to it.
 */
export function workForCategory(categoryId: string | null | undefined): string | undefined {
  if (!categoryId) return undefined;
  return Object.keys(WORK_CATEGORIES).find((w) => WORK_CATEGORIES[w][0] === categoryId);
}

/** True when this machine can be quoted for the farmer's chosen work. */
export function machineServesWork(machine: Machinery, workId: string | null | undefined): boolean {
  const allowed = categoriesForWork(workId);
  if (allowed.length === 0) return true;
  return allowed.includes(machine.categoryId);
}

/* --------------------------------------------------------------- serviceability */

export function normaliseDistrict(value: string | null | undefined): string {
  return (value ?? '')
    .toLowerCase()
    .replace(/[^a-z\u0900-\u097F]+/g, ' ')
    .trim();
}

/** Districts a machine may actually be booked in (falls back to the vendor's). */
export function districtsFor(vendor: VendorProfile, machine: Machinery): string[] {
  const fromMachine = (machine.serviceDistricts ?? [])
    .map(normaliseDistrict)
    .filter(Boolean);
  if (fromMachine.length > 0) return fromMachine;
  const fromVendor = (vendor.serviceDistricts ?? []).map(normaliseDistrict).filter(Boolean);
  if (fromVendor.length > 0) return fromVendor;
  return normaliseDistrict(vendor.district) ? [normaliseDistrict(vendor.district)] : [];
}

/**
 * SHRAMIK does not ship machinery nationwide. A machine is only offered when the
 * vendor's declared service area covers the farmer's district — a farmer in
 * Uttarakhand must never be shown a machine advertised from another state as
 * "available near you".
 */
export function isServiceable(
  vendor: VendorProfile,
  machine: Machinery,
  farmerDistrict: string,
): boolean {
  if (vendor.verification !== 'verified' && vendor.verification !== 'pending') return false;
  if (machine.status === 'inactive' || machine.status === 'maintenance') return false;
  const wanted = normaliseDistrict(farmerDistrict);
  if (!wanted) return false;
  const served = districtsFor(vendor, machine);
  if (served.length === 0) return false;
  return served.some((d) => d === wanted || d.includes(wanted) || wanted.includes(d));
}

/** A machine can be quoted only once the vendor has put a rate on it. */
export function isQuotable(machine: Machinery): boolean {
  return (
    typeof machine.ratePerAcre === 'number' &&
    machine.ratePerAcre > 0 &&
    machine.status !== 'inactive' &&
    machine.status !== 'maintenance'
  );
}

/* ------------------------------------------------------------------- pricing */

const rupees = (n: number) => `₹${Math.round(n).toLocaleString('en-IN')}`;

/**
 * Builds the locked itemised quote for one machine over one field.
 *
 * Machine, operator, fuel and transport are separate lines so the farmer can see
 * what is included and what is charged on top. Zero-amount lines are kept: the
 * screen shows them ticked ("शामिल"), which is the point of the itemisation.
 */
export function buildQuote(
  vendor: VendorProfile,
  machine: Machinery,
  acres: number,
): { lines: QuoteLine[]; total: number } {
  const area = Math.max(0.5, Math.round(acres * 2) / 2);
  const rate = Math.max(0, machine.ratePerAcre ?? 0);

  const lines: QuoteLine[] = [
    {
      kind: 'machine',
      hi: 'मशीन',
      detail: `${area} एकड़ × ${rupees(rate)}`,
      amount: Math.round(area * rate),
    },
  ];

  const operatorIncluded = machine.operatorIncluded === true;
  const operatorRate = Math.max(0, machine.operatorPerAcre ?? 0);
  if (operatorIncluded) {
    lines.push({ kind: 'operator', hi: 'ऑपरेटर', detail: 'मशीन के साथ', amount: 0 });
  } else if (operatorRate > 0) {
    lines.push({
      kind: 'operator',
      hi: 'ऑपरेटर',
      detail: `${area} एकड़ × ${rupees(operatorRate)}`,
      amount: Math.round(area * operatorRate),
    });
  }

  const fuelIncluded = machine.fuelIncluded === true;
  const fuelRate = Math.max(0, machine.fuelPerAcre ?? 0);
  if (fuelIncluded) {
    lines.push({ kind: 'fuel', hi: 'डीज़ल', detail: 'मशीन के साथ', amount: 0 });
  } else if (fuelRate > 0) {
    lines.push({
      kind: 'fuel',
      hi: 'डीज़ल',
      detail: `${area} एकड़ × ${rupees(fuelRate)}`,
      amount: Math.round(area * fuelRate),
    });
  }

  const transport = Math.max(0, machine.transportFlat ?? 0);
  if (machine.transportAvailable === false) {
    lines.push({ kind: 'transport', hi: 'ढुलाई', detail: 'खुद लाना होगा', amount: 0 });
  } else {
    lines.push({
      kind: 'transport',
      hi: 'ढुलाई',
      detail: transport === 0 ? 'शामिल' : `${vendor.village || vendor.district} से`,
      amount: Math.round(transport),
    });
  }

  const total = lines.reduce((sum, line) => sum + line.amount, 0);
  return { lines, total };
}

/** Guards the arithmetic above; a quote with no positive machine line is invalid. */
export function quoteIsSellable(lines: QuoteLine[]): boolean {
  const machine = lines.find((l) => l.kind === 'machine');
  return Boolean(machine && machine.amount > 0);
}

export function totalOf(lines: QuoteLine[]): number {
  return lines.reduce((sum, line) => sum + Math.max(0, line.amount), 0);
}

/* ------------------------------------------------------------------ transitions */

const REQUEST_FLOW: Record<ServiceRequestStatus, ServiceRequestStatus[]> = {
  submitted: ['quoted', 'cancelled'],
  quoted: ['approved', 'cancelled'],
  approved: [],
  cancelled: [],
};

/**
 * Status changes are decided here and nowhere else. The UI may only offer what
 * this function allows, so a screen cannot walk a request backwards or approve
 * one that was never quoted.
 */
export function canRequestTransition(
  from: ServiceRequestStatus,
  to: ServiceRequestStatus,
): boolean {
  return REQUEST_FLOW[from]?.includes(to) ?? false;
}

/** A farmer may approve exactly one quote per request. */
export function approvedQuoteFor(quotes: Quote[], requestId: string): Quote | undefined {
  return quotes.find((q) => q.requestId === requestId && q.status === 'approved');
}

export function openQuotesFor(quotes: Quote[], requestId: string): Quote[] {
  return quotes
    .filter((q) => q.requestId === requestId && q.status === 'sent')
    .sort((a, b) => a.total - b.total);
}

export function requestIsOpen(request: ServiceRequest): boolean {
  return request.status === 'submitted' || request.status === 'quoted';
}

/* --------------------------------------------------------------------- reviews */

export interface RatingSummary {
  good: number;
  ok: number;
  bad: number;
  total: number;
  /** Share of "बहुत अच्छा" answers, only when there is more than one review. */
  goodShare: number | null;
}

/**
 * The Anubhav verdict counts. A single review never becomes a percentage badge:
 * `goodShare` stays null until there is more than one review to divide by.
 */
export function ratingSummary(reviews: Review[], chcId: string): RatingSummary {
  const rows = reviews.filter((r) => r.chcId === chcId);
  const count = (v: ReviewVerdict) => rows.filter((r) => r.verdict === v).length;
  const total = rows.length;
  return {
    good: count('good'),
    ok: count('ok'),
    bad: count('bad'),
    total,
    goodShare: total > 1 ? Math.round((count('good') / total) * 100) : null,
  };
}

/* ------------------------------------------------------------------- helpers */

export function newRequestId(existing: ServiceRequest[], now = new Date()): string {
  const year = now.getFullYear();
  const prefix = `REQ-${year}-`;
  const max = existing
    .filter((r) => r.id.startsWith(prefix))
    .reduce((m, r) => Math.max(m, parseInt(r.id.slice(prefix.length), 10) || 0), 0);
  return `${prefix}${String(max + 1).padStart(4, '0')}`;
}

/** "रायपुर, देहरादून" → { village: 'रायपुर', district: 'देहरादून' } */
export function parsePlace(raw: string): { village: string; district: string } {
  const parts = raw
    .split(/[,]/)
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length === 0) return { village: '', district: '' };
  if (parts.length === 1) return { village: '', district: parts[0] };
  return { village: parts[0], district: parts[parts.length - 1] };
}


/* ------------------------------------------------------------------ listings */

/**
 * Local mode (no backend): the same listing a farmer would get from the server,
 * built from this browser's own vendor inventory. A centre that has not filled
 * in a provider profile yet is treated as a pending vendor serving its own
 * district, so a machine listed straight from the vendor screen shows up.
 */
export function localListings(
  db: Pick<Database, 'machinery' | 'centres' | 'vendors'>,
  farmerDistrict: string,
  categories: string[],
) {
  const out: {
    id: string; chcId: string; name: string; categoryId: string; brand?: string; model?: string;
    photoUrl?: string; ratePerAcre: number; operatorIncluded: boolean; fuelIncluded: boolean;
    transportAvailable: boolean; centreName: string; village: string; district: string;
  }[] = [];

  for (const machine of db.machinery) {
    if (!isQuotable(machine)) continue;
    if (categories.length > 0 && !categories.includes(machine.categoryId)) continue;
    const centre: ChcCentre | undefined = db.centres.find((c) => c.id === machine.chcId);
    if (!centre) continue;
    const vendor: VendorProfile = db.vendors.find((v) => v.chcId === machine.chcId) ?? {
      id: `virtual-${centre.id}`,
      chcId: centre.id,
      providerType: 'chc',
      village: centre.address ?? '',
      district: centre.district,
      state: centre.state,
      phone: centre.phone,
      verification: 'pending',
      serviceDistricts: centre.district ? [centre.district] : [],
      serviceRadiusKm: 25,
      demo: false,
      createdAt: '',
    };
    if (!isServiceable(vendor, machine, farmerDistrict)) continue;
    out.push({
      id: machine.id,
      chcId: machine.chcId,
      name: machine.name,
      categoryId: machine.categoryId,
      brand: machine.brand,
      model: machine.model,
      photoUrl: machine.photoUrl,
      ratePerAcre: machine.ratePerAcre ?? 0,
      operatorIncluded: Boolean(machine.operatorIncluded),
      fuelIncluded: Boolean(machine.fuelIncluded),
      transportAvailable: Boolean(machine.transportAvailable),
      centreName: centre.name,
      village: vendor.village,
      district: vendor.district || centre.district,
    });
  }
  return out;
}
