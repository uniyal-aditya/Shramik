export type Role = 'owner' | 'manager' | 'operator';

export type MachineryStatus =
  | 'available'
  | 'reserved'
  | 'dispatched'
  | 'in_use'
  | 'maintenance'
  | 'inactive';

export type BookingStatus =
  | 'new'
  | 'awaiting_confirmation'
  | 'confirmed'
  | 'scheduled'
  | 'dispatched'
  | 'in_progress'
  | 'completed'
  | 'returned'
  | 'cancelled';

export type BookingSource = 'phone' | 'whatsapp' | 'walk_in' | 'referral' | 'other';

export type PaymentStatus = 'unpaid' | 'partial' | 'paid';

export interface User {
  id: string;
  name: string;
  email: string;
  /** Empty for accounts that only sign in with Google. */
  passwordHash: string;
  authProvider?: 'password' | 'google';
  createdAt: string;
}

export interface ChcCentre {
  id: string;
  name: string;
  district: string;
  state: string;
  phone: string;
  address: string;
  createdAt: string;
}

export interface Membership {
  id: string;
  userId: string;
  chcId: string;
  role: Role;
}

export interface Customer {
  id: string;
  chcId: string;
  name: string;
  mobile: string;
  village: string;
  address?: string;
  notes?: string;
  createdAt: string;
}

export interface MachineryCategory {
  id: string;
  name: string;
  nameHi: string;
}

export interface Machinery {
  id: string;
  chcId: string;
  assetId: string;
  name: string;
  categoryId: string;
  brand: string;
  model: string;
  registrationNo?: string;
  purchaseYear: number;
  ownerName: string;
  condition: 'excellent' | 'good' | 'fair' | 'poor';
  status: MachineryStatus;
  hourMeter: number;
  nextServiceDate?: string;
  notes?: string;
  createdAt: string;

  /* ---- Rental listing (SHRAMIK marketplace) --------------------------------
   * Machinery is the vendor's inventory. A machine is only quotable when it has
   * a rate card and is not withdrawn; a quote is pure arithmetic over these
   * fields, never a model estimate. All optional so existing centre records
   * keep loading untouched. */
  photoUrl?: string;
  /** ₹ per acre for the machine/implementservice. */
  ratePerAcre?: number;
  /** ₹ per acre for the vendor's own operator, when not included in the rate. */
  operatorPerAcre?: number;
  /** ₹ per acre for diesel, when not included in the rate. */
  fuelPerAcre?: number;
  /** Flat ₹ for bringing the machine to the field, 0 = included. */
  transportFlat?: number;
  operatorIncluded?: boolean;
  fuelIncluded?: boolean;
  transportAvailable?: boolean;
  /** Districts this machine may be booked in. Empty = vendor's own district. */
  serviceDistricts?: string[];
}

export interface Operator {
  id: string;
  chcId: string;
  name: string;
  mobile: string;
  role: string;
  skills: string[];
  available: boolean;
  workingHours: { start: string; end: string };
  active: boolean;
  notes?: string;
  createdAt: string;
}

export interface TimelineEntry {
  status: BookingStatus | 'note' | 'assigned' | 'rescheduled';
  at: string;
  by: string;
  note?: string;
}

export interface Booking {
  id: string;
  chcId: string;
  customerId: string;
  farmerName: string;
  mobile: string;
  village: string;
  address?: string;
  categoryId: string;
  machineryId?: string;
  landArea: number;
  requiredDate: string; // YYYY-MM-DD
  startTime: string; // HH:mm
  durationHours: number;
  needsOperator: boolean;
  needsTractor: boolean;
  notes?: string;
  source: BookingSource;
  status: BookingStatus;
  operatorId?: string;
  tractorId?: string;
  rentalAmount?: number;
  paymentStatus: PaymentStatus;
  provisional: boolean;
  createdAt: string;
  updatedAt: string;
  timeline: TimelineEntry[];
}

export interface DispatchRecord {
  id: string;
  chcId: string;
  bookingId: string;
  machineryId: string;
  operatorId?: string;
  dispatchedAt: string;
  startMeter: number;
  condition: string;
  notes?: string;
}

export interface ReturnRecord {
  id: string;
  chcId: string;
  bookingId: string;
  machineryId: string;
  returnedAt: string;
  endMeter: number;
  condition: 'good' | 'minor_damage' | 'major_damage';
  damageNotes?: string;
  missingAccessories?: string;
  fuelLevel?: string;
  notes?: string;
}

export interface MaintenanceRecord {
  id: string;
  chcId: string;
  machineryId: string;
  type: 'service' | 'repair' | 'breakdown' | 'inspection';
  date: string;
  nextServiceDate?: string;
  description: string;
  cost: number;
  completed: boolean;
  createdBy: string;
}

export interface ActivityLog {
  id: string;
  chcId: string;
  at: string;
  actor: string;
  action: string;
  entity: string;
  entityId: string;
}

export interface NotificationItem {
  id: string;
  chcId: string;
  at: string;
  title: string;
  body: string;
  read: boolean;
  kind: 'info' | 'warning' | 'danger' | 'success';
}

export interface AiExtractionLog {
  id: string;
  chcId: string;
  at: string;
  provider: string;
  input: string;
  output: string;
  accepted: boolean;
}

export interface SyncOp {
  id: string;
  chcId: string;
  kind: 'booking.create';
  payload: Record<string, unknown>;
  createdAt: string;
  status: 'pending' | 'synced' | 'conflict' | 'failed';
  message?: string;
}

export interface Database {
  version: number;
  users: User[];
  centres: ChcCentre[];
  memberships: Membership[];
  customers: Customer[];
  categories: MachineryCategory[];
  machinery: Machinery[];
  operators: Operator[];
  bookings: Booking[];
  dispatches: DispatchRecord[];
  returns: ReturnRecord[];
  maintenance: MaintenanceRecord[];
  activity: ActivityLog[];
  notifications: NotificationItem[];
  aiLogs: AiExtractionLog[];
  syncQueue: SyncOp[];
  vendors: VendorProfile[];
  requests: ServiceRequest[];
  quotes: Quote[];
  reviews: Review[];
}

export interface BookingInput {
  farmerName: string;
  mobile: string;
  village: string;
  address?: string;
  categoryId: string;
  machineryId?: string;
  landArea: number;
  requiredDate: string;
  startTime: string;
  durationHours: number;
  needsOperator: boolean;
  needsTractor: boolean;
  notes?: string;
  source: BookingSource;
  operatorId?: string;
  tractorId?: string;
  rentalAmount?: number;
  paymentStatus?: PaymentStatus;
}

export interface Session {
  userId: string;
}

/* ==========================================================================
 * SHRAMIK marketplace — farmer request → vendor quote → locked booking
 * ========================================================================== */

/** Who the vendor is. Model A: the vendor always supplies the operator. */
export type ProviderType = 'individual' | 'chc' | 'bank' | 'provider';

/**
 * Vendor verification is deliberately separate from account status, and from
 * machine inspection. A verified vendor is not a verified machine.
 */
export type VerificationStatus = 'pending' | 'verified' | 'rejected' | 'suspended';

export interface VendorProfile {
  id: string;
  /** The vendor workspace (chc_centres.id) this profile belongs to. */
  chcId: string;
  providerType: ProviderType;
  village: string;
  district: string;
  state: string;
  phone: string;
  verification: VerificationStatus;
  /** Districts this provider accepts work in. Never assume nationwide reach. */
  serviceDistricts: string[];
  serviceRadiusKm: number;
  /** Demonstration record, clearly labelled in the UI. */
  demo: boolean;
  createdAt: string;
}

/**
 * A farmer's requirement, before any vendor responds. Prices never live here —
 * a request carries work, and a quote carries money.
 */
export type ServiceRequestStatus =
  | 'submitted'
  | 'quoted'
  | 'approved'
  | 'cancelled';

export interface ServiceRequest {
  id: string;
  categoryId: string;
  acres: number;
  district: string;
  village: string;
  farmerName: string;
  mobile: string;
  requiredDate: string;
  status: ServiceRequestStatus;
  /** Set when a quote is approved and the vendor booking is created. */
  bookingId?: string;
  createdAt: string;
}

export type QuoteLineKind = 'machine' | 'operator' | 'fuel' | 'transport' | 'other';

export interface QuoteLine {
  kind: QuoteLineKind;
  hi: string;
  detail: string;
  amount: number;
}

export type QuoteStatus = 'sent' | 'approved' | 'declined';

export interface Quote {
  id: string;
  requestId: string;
  /** The vendor workspace that issued the quote. */
  chcId: string;
  machineryId: string;
  operatorId?: string;
  acres: number;
  lines: QuoteLine[];
  total: number;
  note?: string;
  status: QuoteStatus;
  createdAt: string;
}

/** SHRAMIK Anubhav — three words, not five stars. */
export type ReviewVerdict = 'good' | 'ok' | 'bad';

export interface Review {
  id: string;
  /** One review per completed booking. */
  bookingId: string;
  chcId: string;
  verdict: ReviewVerdict;
  tags: string[];
  createdAt: string;
}

