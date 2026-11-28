import type { Database } from '../types';
import { ACTIVE_STATUSES } from './scheduling';

/**
 * Derives machinery status from bookings and open maintenance records so the
 * inventory can never contradict the booking register. `inactive` always wins
 * because it is a manual decision to take a machine out of service.
 */
export function reconcileMachinery(db: Database, chcId: string): void {
  const machines = db.machinery.filter((m) => m.chcId === chcId);
  for (const machine of machines) {
    if (machine.status === 'inactive') continue;

    const openMaintenance = db.maintenance.some(
      (r) => r.chcId === chcId && r.machineryId === machine.id && !r.completed,
    );
    if (openMaintenance) {
      machine.status = 'maintenance';
      continue;
    }

    const active = db.bookings.filter(
      (b) =>
        b.chcId === chcId &&
        ACTIVE_STATUSES.includes(b.status) &&
        (b.machineryId === machine.id || b.tractorId === machine.id),
    );

    if (active.some((b) => b.status === 'in_progress')) machine.status = 'in_use';
    else if (active.some((b) => b.status === 'dispatched')) machine.status = 'dispatched';
    else if (active.length > 0) machine.status = 'reserved';
    else machine.status = 'available';
  }
}
