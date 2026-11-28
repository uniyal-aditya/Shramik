import type { Booking, BookingStatus, Database, Machinery, MachineryStatus } from '../types';
import { addHoursTime, dateTime, fmtDate, fmtTime, todayISO } from '../utils/dates';

/** Statuses that hold machinery / operator time. */
export const ACTIVE_STATUSES: BookingStatus[] = [
  'confirmed',
  'scheduled',
  'dispatched',
  'in_progress',
];

export const PENDING_STATUSES: BookingStatus[] = ['new', 'awaiting_confirmation'];

export const BOOKING_STATUS_ORDER: BookingStatus[] = [
  'new',
  'awaiting_confirmation',
  'confirmed',
  'scheduled',
  'dispatched',
  'in_progress',
  'completed',
  'returned',
  'cancelled',
];

export const ALLOWED_TRANSITIONS: Record<BookingStatus, BookingStatus[]> = {
  new: ['awaiting_confirmation', 'confirmed', 'cancelled'],
  awaiting_confirmation: ['confirmed', 'cancelled'],
  confirmed: ['scheduled', 'cancelled'],
  scheduled: ['dispatched', 'cancelled'],
  dispatched: ['in_progress', 'returned'],
  in_progress: ['returned'],
  completed: ['returned'],
  returned: [],
  cancelled: [],
};

export function canTransition(from: BookingStatus, to: BookingStatus): boolean {
  return ALLOWED_TRANSITIONS[from]?.includes(to) ?? false;
}

export function bookingEndTime(b: Pick<Booking, 'startTime' | 'durationHours'>): string {
  return addHoursTime(b.startTime, b.durationHours);
}

export function bookingInterval(b: Pick<Booking, 'requiredDate' | 'startTime' | 'durationHours'>) {
  const start = dateTime(b.requiredDate, b.startTime).getTime();
  const end = dateTime(b.requiredDate, bookingEndTime(b)).getTime();
  return { start, end };
}

export function intervalsOverlap(a: { start: number; end: number }, b: { start: number; end: number }) {
  return a.start < b.end && b.start < a.end;
}

export interface AllocationRequest {
  machineryId?: string;
  operatorId?: string;
  tractorId?: string;
  requiredDate: string;
  startTime: string;
  durationHours: number;
  excludeBookingId?: string;
}

export interface Conflict {
  kind: 'machinery' | 'operator' | 'tractor' | 'maintenance' | 'status';
  message: string;
  bookingId?: string;
}

export function machineryName(m: Machinery | undefined, fallback = 'Machinery'): string {
  return m ? `${m.name} (${m.assetId})` : fallback;
}

function describeBooking(b: Booking, machinery: Machinery | undefined): string {
  return `${machineryName(machinery, 'Machine')} is already assigned ${fmtDate(b.requiredDate)} from ${fmtTime(
    b.startTime,
  )} to ${fmtTime(bookingEndTime(b))} (booking ${b.id}, ${b.status.replace(/_/g, ' ')})`;
}

/** Deterministic scheduling rules — no AI decides availability. */
export function checkAllocation(
  db: Database,
  chcId: string,
  req: AllocationRequest,
): Conflict[] {
  const conflicts: Conflict[] = [];
  const window = {
    start: dateTime(req.requiredDate, req.startTime).getTime(),
    end: dateTime(req.requiredDate, addHoursTime(req.startTime, req.durationHours)).getTime(),
  };
  const bookings = db.bookings.filter(
    (b) =>
      b.chcId === chcId &&
      b.id !== req.excludeBookingId &&
      ACTIVE_STATUSES.includes(b.status),
  );

  if (req.machineryId) {
    const machine = db.machinery.find((m) => m.id === req.machineryId && m.chcId === chcId);
    if (!machine) {
      conflicts.push({ kind: 'machinery', message: 'Selected machinery was not found in this centre.' });
    } else if (machine.status === 'maintenance') {
      conflicts.push({
        kind: 'maintenance',
        message: `${machineryName(machine)} is under maintenance and cannot be assigned.`,
      });
    } else if (machine.status === 'inactive') {
      conflicts.push({
        kind: 'status',
        message: `${machineryName(machine)} is marked inactive and cannot be assigned.`,
      });
    } else {
      const overlap = bookings.find(
        (b) => b.machineryId === machine.id && intervalsOverlap(bookingInterval(b), window),
      );
      if (overlap) {
        conflicts.push({
          kind: 'machinery',
          message: describeBooking(overlap, machine),
          bookingId: overlap.id,
        });
      } else if (openMaintenance(db, chcId, machine.id)) {
        conflicts.push({
          kind: 'maintenance',
          message: `${machineryName(machine)} has an open maintenance / breakdown record and is unavailable.`,
        });
      }
    }
  }

  if (req.operatorId) {
    const operator = db.operators.find((o) => o.id === req.operatorId && o.chcId === chcId);
    if (!operator) {
      conflicts.push({ kind: 'operator', message: 'Selected operator was not found.' });
    } else if (!operator.active) {
      conflicts.push({ kind: 'operator', message: `${operator.name} is inactive.` });
    } else {
      const overlap = bookings.find(
        (b) => b.operatorId === operator.id && intervalsOverlap(bookingInterval(b), window),
      );
      if (overlap) {
        const machine = db.machinery.find((m) => m.id === overlap.machineryId);
        conflicts.push({
          kind: 'operator',
          message: `${operator.name} is already assigned to ${overlap.id} (${machine?.assetId ?? 'machinery'}) from ${fmtTime(
            overlap.startTime,
          )} to ${fmtTime(bookingEndTime(overlap))} on ${fmtDate(overlap.requiredDate)}.`,
          bookingId: overlap.id,
        });
      }
      const start = req.startTime;
      const end = addHoursTime(req.startTime, req.durationHours);
      if (start < operator.workingHours.start || end > operator.workingHours.end) {
        conflicts.push({
          kind: 'operator',
          message: `${operator.name} works ${fmtTime(operator.workingHours.start)}–${fmtTime(
            operator.workingHours.end,
          )}; this slot is outside those hours.`,
        });
      }
    }
  }

  if (req.tractorId) {
    const tractor = db.machinery.find((m) => m.id === req.tractorId && m.chcId === chcId);
    if (!tractor) {
      conflicts.push({ kind: 'tractor', message: 'Selected tractor / vehicle was not found.' });
    } else if (tractor.status === 'maintenance' || tractor.status === 'inactive') {
      conflicts.push({
        kind: 'tractor',
        message: `${machineryName(tractor)} is not serviceable (${tractor.status}).`,
      });
    } else {
      const overlap = bookings.find(
        (b) => b.tractorId === tractor.id && intervalsOverlap(bookingInterval(b), window),
      );
      if (overlap) {
        conflicts.push({
          kind: 'tractor',
          message: `${machineryName(tractor)} is already assigned to ${overlap.id} from ${fmtTime(
            overlap.startTime,
          )} to ${fmtTime(bookingEndTime(overlap))}.`,
          bookingId: overlap.id,
        });
      }
    }
  }

  return conflicts;
}

export function openMaintenance(db: Database, chcId: string, machineryId: string) {
  return db.maintenance.find(
    (m) => m.chcId === chcId && m.machineryId === machineryId && !m.completed,
  );
}

/** Machines of the requested category that are free for the window. */
export function suggestAlternatives(
  db: Database,
  chcId: string,
  req: AllocationRequest,
  categoryId?: string,
): Machinery[] {
  return db.machinery
    .filter(
      (m) =>
        m.chcId === chcId &&
        (!categoryId || m.categoryId === categoryId) &&
        m.id !== req.machineryId &&
        (m.status === 'available' || m.status === 'reserved') &&
        checkAllocation(db, chcId, { ...req, machineryId: m.id, operatorId: undefined, tractorId: undefined })
          .length === 0,
    )
    .slice(0, 4);
}

export function machineBookedWindow(db: Database, chcId: string, machineryId: string, date: string) {
  return db.bookings
    .filter(
      (b) =>
        b.chcId === chcId &&
        b.machineryId === machineryId &&
        b.requiredDate === date &&
        ACTIVE_STATUSES.includes(b.status),
    )
    .sort((a, b) => a.startTime.localeCompare(b.startTime));
}

export function isMachineAssignable(machine: Machinery): boolean {
  const blocked: MachineryStatus[] = ['maintenance', 'inactive'];
  return !blocked.includes(machine.status);
}

export function nextBookingFor(db: Database, chcId: string, machineryId: string): Booking | undefined {
  const today = todayISO();
  return db.bookings
    .filter(
      (b) =>
        b.chcId === chcId &&
        b.machineryId === machineryId &&
        ACTIVE_STATUSES.includes(b.status) &&
        b.requiredDate >= today,
    )
    .sort((a, b) => (a.requiredDate + a.startTime).localeCompare(b.requiredDate + b.startTime))[0];
}

export function isOverdueReturn(b: Booking): boolean {
  if (b.status !== 'dispatched' && b.status !== 'in_progress') return false;
  return bookingInterval(b).end < Date.now();
}
