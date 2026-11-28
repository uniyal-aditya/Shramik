import type {
  Booking,
  Customer,
  Database,
  Machinery,
  MaintenanceRecord,
  Operator,
} from '../types';
import {
  ACTIVE_STATUSES,
  PENDING_STATUSES,
  bookingInterval,
  isOverdueReturn,
} from './scheduling';
import { daysBetween, todayISO } from '../utils/dates';

export interface DashboardKpis {
  totalMachinery: number;
  available: number;
  todayBookings: number;
  pendingRequests: number;
  dispatched: number;
  overdueReturns: number;
  maintenanceDue: number;
  completedThisMonth: number;
}

export function centreBookings(db: Database, chcId: string): Booking[] {
  return db.bookings.filter((b) => b.chcId === chcId);
}

export function kpis(db: Database, chcId: string): DashboardKpis {
  const today = todayISO();
  const bookings = centreBookings(db, chcId);
  const machines = db.machinery.filter((m) => m.chcId === chcId);
  const maintenance = db.maintenance.filter((m) => m.chcId === chcId);
  const monthPrefix = today.slice(0, 7);

  return {
    totalMachinery: machines.length,
    available: machines.filter((m) => m.status === 'available').length,
    todayBookings: bookings.filter(
      (b) => b.requiredDate === today && b.status !== 'cancelled' && b.status !== 'new',
    ).length,
    pendingRequests: bookings.filter((b) => PENDING_STATUSES.includes(b.status)).length,
    dispatched: bookings.filter((b) => b.status === 'dispatched' || b.status === 'in_progress').length,
    overdueReturns: bookings.filter(isOverdueReturn).length,
    maintenanceDue:
      machines.filter((m) => m.status === 'maintenance').length +
      machines.filter(
        (m) =>
          m.nextServiceDate &&
          m.nextServiceDate <= today &&
          m.status !== 'maintenance' &&
          m.status !== 'inactive' &&
          !maintenance.some((r) => r.machineryId === m.id && !r.completed),
      ).length,
    completedThisMonth: bookings.filter(
      (b) =>
        (b.status === 'completed' || b.status === 'returned') && b.requiredDate.startsWith(monthPrefix),
    ).length,
  };
}

export function todaysBookings(db: Database, chcId: string): Booking[] {
  const today = todayISO();
  return centreBookings(db, chcId)
    .filter(
      (b) =>
        b.requiredDate === today && b.status !== 'cancelled' && b.status !== 'new',
    )
    .sort((a, b) => a.startTime.localeCompare(b.startTime));
}

export function pendingRequests(db: Database, chcId: string): Booking[] {
  return centreBookings(db, chcId)
    .filter((b) => PENDING_STATUSES.includes(b.status))
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

export function dispatchedBookings(db: Database, chcId: string): Booking[] {
  return centreBookings(db, chcId).filter(
    (b) => b.status === 'dispatched' || b.status === 'in_progress',
  );
}

export function upcomingReturns(db: Database, chcId: string, days = 2): Booking[] {
  const now = Date.now();
  const limit = now + days * 86400000;
  return dispatchedBookings(db, chcId)
    .filter((b) => bookingInterval(b).end <= limit)
    .sort((a, b) => bookingInterval(a).end - bookingInterval(b).end);
}

export interface MaintenanceAlert {
  machinery: Machinery;
  message: string;
  severity: 'danger' | 'warning';
  record?: MaintenanceRecord;
}

export function maintenanceAlerts(db: Database, chcId: string): MaintenanceAlert[] {
  const today = todayISO();
  const alerts: MaintenanceAlert[] = [];
  for (const machine of db.machinery.filter((m) => m.chcId === chcId)) {
    const open = db.maintenance.find(
      (r) => r.chcId === chcId && r.machineryId === machine.id && !r.completed,
    );
    if (open) {
      alerts.push({
        machinery: machine,
        record: open,
        severity: open.type === 'breakdown' ? 'danger' : 'warning',
        message:
          open.type === 'breakdown'
            ? `Breakdown reported: ${open.description}`
            : `${open.type === 'repair' ? 'Repair' : 'Service'} in progress: ${open.description}`,
      });
      continue;
    }
    if (machine.nextServiceDate) {
      const diff = daysBetween(today, machine.nextServiceDate);
      if (diff <= 14) {
        alerts.push({
          machinery: machine,
          severity: diff <= 0 ? 'danger' : 'warning',
          message:
            diff < 0
              ? `Service overdue by ${Math.abs(diff)} day(s)`
              : diff === 0
                ? 'Service due today'
                : `Service due in ${diff} day(s)`,
        });
      }
    }
  }
  return alerts;
}

export function weeklyBookingCounts(db: Database, chcId: string, days = 7) {
  const out: { date: string; label: string; count: number; completed: number }[] = [];
  const today = new Date();
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
      d.getDate(),
    ).padStart(2, '0')}`;
    const dayBookings = centreBookings(db, chcId).filter(
      (b) => b.requiredDate === iso && b.status !== 'cancelled',
    );
    out.push({
      date: iso,
      label: d.toLocaleDateString('en-IN', { weekday: 'short' }),
      count: dayBookings.length,
      completed: dayBookings.filter((b) => b.status === 'completed' || b.status === 'returned').length,
    });
  }
  return out;
}

export interface UtilisationRow {
  machinery: Machinery;
  bookings: number;
  hours: number;
  revenue: number;
}

export function utilisation(
  db: Database,
  chcId: string,
  from?: string,
  to?: string,
): UtilisationRow[] {
  const bookings = centreBookings(db, chcId).filter(
    (b) =>
      b.status !== 'cancelled' &&
      (!from || b.requiredDate >= from) &&
      (!to || b.requiredDate <= to),
  );
  return db.machinery
    .filter((m) => m.chcId === chcId)
    .map((m) => {
      const rows = bookings.filter((b) => b.machineryId === m.id);
      return {
        machinery: m,
        bookings: rows.length,
        hours: rows.reduce((sum, b) => sum + b.durationHours, 0),
        revenue: rows.reduce((sum, b) => sum + (b.rentalAmount || 0), 0),
      };
    })
    .sort((a, b) => b.hours - a.hours);
}

export interface ReportSummary {
  totalBookings: number;
  completed: number;
  cancelled: number;
  pending: number;
  revenue: number;
  unpaidRevenue: number;
  overdueReturns: number;
  maintenanceCost: number;
  downtimeHours: number;
  mostBooked: { name: string; count: number }[];
  byStatus: Record<string, number>;
  bookings: Booking[];
  utilisation: UtilisationRow[];
}

export function buildReport(
  db: Database,
  chcId: string,
  filters: { from?: string; to?: string; machineryId?: string; status?: string },
): ReportSummary {
  const machines = db.machinery.filter((m) => m.chcId === chcId);
  let bookings = centreBookings(db, chcId).filter((b) => {
    if (filters.from && b.requiredDate < filters.from) return false;
    if (filters.to && b.requiredDate > filters.to) return false;
    if (filters.machineryId && b.machineryId !== filters.machineryId) return false;
    if (filters.status && b.status !== filters.status) return false;
    return true;
  });
  bookings = bookings.sort((a, b) => (b.requiredDate + b.startTime).localeCompare(a.requiredDate + a.startTime));

  const maintenance = db.maintenance.filter(
    (m) =>
      m.chcId === chcId &&
      (!filters.from || m.date >= filters.from) &&
      (!filters.to || m.date <= filters.to) &&
      (!filters.machineryId || m.machineryId === filters.machineryId),
  );

  const byStatus: Record<string, number> = {};
  for (const b of bookings) byStatus[b.status] = (byStatus[b.status] || 0) + 1;

  const counted = bookings.filter((b) => b.status !== 'cancelled');
  const perMachine = new Map<string, number>();
  for (const b of counted) {
    if (!b.machineryId) continue;
    perMachine.set(b.machineryId, (perMachine.get(b.machineryId) || 0) + 1);
  }
  const mostBooked = Array.from(perMachine.entries())
    .map(([id, count]) => ({
      name: machines.find((m) => m.id === id)?.name ?? 'Unknown',
      count,
    }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);

  return {
    totalBookings: bookings.length,
    completed: bookings.filter((b) => b.status === 'completed' || b.status === 'returned').length,
    cancelled: bookings.filter((b) => b.status === 'cancelled').length,
    pending: bookings.filter((b) => PENDING_STATUSES.includes(b.status)).length,
    revenue: counted.reduce((sum, b) => sum + (b.rentalAmount || 0), 0),
    unpaidRevenue: counted
      .filter((b) => b.paymentStatus !== 'paid')
      .reduce((sum, b) => sum + (b.rentalAmount || 0), 0),
    overdueReturns: bookings.filter(isOverdueReturn).length,
    maintenanceCost: maintenance.reduce((sum, m) => sum + (m.cost || 0), 0),
    downtimeHours: maintenance
      .filter((m) => !m.completed)
      .length * 8,
    mostBooked,
    byStatus,
    bookings,
    utilisation: utilisation(db, chcId, filters.from, filters.to),
  };
}

export function findMachine(machines: Machinery[], id?: string): Machinery | undefined {
  return id ? machines.find((m) => m.id === id) : undefined;
}

export function findOperator(operators: Operator[], id?: string): Operator | undefined {
  return id ? operators.find((o) => o.id === id) : undefined;
}

export function findCustomer(customers: Customer[], id?: string): Customer | undefined {
  return id ? customers.find((c) => c.id === id) : undefined;
}

export function activeCount(db: Database, chcId: string, machineryId: string): number {
  return db.bookings.filter(
    (b) => b.chcId === chcId && b.machineryId === machineryId && ACTIVE_STATUSES.includes(b.status),
  ).length;
}
