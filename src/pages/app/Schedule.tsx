import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Tractor,
  Users,
} from 'lucide-react';
import { useApp } from '../../state/AppContext';
import { Badge, EmptyState, PageHeader, Panel } from '../../components/ui';
import { BookingStatusBadge } from '../../components/StatusBadge';
import {
  ACTIVE_STATUSES,
  bookingEndTime,
  bookingInterval,
  intervalsOverlap,
} from '../../services/scheduling';
import { addDays, fmtDate, fmtTime, parseISODate, startOfWeek, todayISO, toISODate } from '../../utils/dates';
import type { Booking, BookingStatus } from '../../types';

const DAY_START = 6;
const DAY_END = 21;
const DAY_MINUTES = (DAY_END - DAY_START) * 60;

const blockClass: Record<BookingStatus, string> = {
  new: 'bg-[#EAF1FB] border-navy text-navy',
  awaiting_confirmation: 'bg-[#FFF4E0] border-warn text-[#6b4700]',
  confirmed: 'bg-[#E8F2EA] border-green text-[#1a5c33]',
  scheduled: 'bg-[#EDEFFA] border-[#3A4A9E] text-[#2b3780]',
  dispatched: 'bg-[#E6F0F7] border-[#14536E] text-[#0f3f54]',
  in_progress: 'bg-[#E4F2F4] border-[#0F5C63] text-[#0d474d]',
  completed: 'bg-[#E8F2EA] border-success text-[#1a5c33]',
  returned: 'bg-[#EDF1F5] border-slate text-slate',
  cancelled: 'bg-[#FBEAEA] border-danger text-danger',
};

function minutesOf(time: string): number {
  const [h, m] = time.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

export default function Schedule() {
  const { db, chc, t } = useApp();
  const [view, setView] = useState<'day' | 'week'>('day');
  const [group, setGroup] = useState<'machine' | 'operator'>('machine');
  const [date, setDate] = useState(todayISO());

  const weekStart = toISODate(startOfWeek(parseISODate(date)));

  const bookings = useMemo(() => {
    if (!chc) return [];
    if (view === 'day') {
      return db.bookings.filter(
        (b) => b.chcId === chc.id && b.requiredDate === date && b.status !== 'cancelled',
      );
    }
    const from = weekStart;
    const to = addDays(weekStart, 6);
    return db.bookings.filter(
      (b) => b.chcId === chc.id && b.requiredDate >= from && b.requiredDate <= to && b.status !== 'cancelled',
    );
  }, [db.bookings, chc, view, date, weekStart]);

  if (!chc) return null;

  const machines = db.machinery.filter((m) => m.chcId === chc.id && m.status !== 'inactive');
  const operators = db.operators.filter((o) => o.chcId === chc.id && o.active);

  const rows =
    group === 'machine'
      ? machines.map((m) => ({
          id: m.id,
          title: `${m.assetId}`,
          subtitle: m.name,
          status: m.status.replace(/_/g, ' '),
          blocks: bookings.filter((b) => b.machineryId === m.id),
        }))
      : operators.map((o) => ({
          id: o.id,
          title: o.name,
          subtitle: `${o.skills.slice(0, 2).join(', ')} · ${fmtTime(o.workingHours.start)}–${fmtTime(o.workingHours.end)}`,
          status: o.available ? 'available' : 'on leave',
          blocks: bookings.filter((b) => b.operatorId === o.id),
        }));

  const conflictsInDay = (blocks: Booking[]) => {
    const flagged = new Set<string>();
    for (let i = 0; i < blocks.length; i++) {
      for (let j = i + 1; j < blocks.length; j++) {
        if (
          ACTIVE_STATUSES.includes(blocks[i].status) &&
          ACTIVE_STATUSES.includes(blocks[j].status) &&
          intervalsOverlap(bookingInterval(blocks[i]), bookingInterval(blocks[j]))
        ) {
          flagged.add(blocks[i].id);
          flagged.add(blocks[j].id);
        }
      }
    }
    return flagged;
  };

  const unassigned = bookings.filter((b) =>
    group === 'machine' ? !b.machineryId : !b.operatorId,
  );

  const hourMarks = Array.from({ length: DAY_END - DAY_START + 1 }, (_, i) => DAY_START + i);

  return (
    <div className="space-y-3">
      <PageHeader
        eyebrow={chc.name}
        title={t('app.schedule')}
        description="Reservations by machine or operator. Availability is enforced by the scheduling rules when resources are assigned."
        actions={
          <>
            <Link to="/app/bookings?status=pending" className="btn btn-outline btn-sm no-underline">
              Pending requests
            </Link>
            <Link to="/app/bookings/new" className="btn btn-primary btn-sm no-underline">
              New booking
            </Link>
          </>
        }
      />

      <Panel title="Schedule view" icon={<CalendarDays size={17} />}>
        <div className="flex flex-wrap items-end gap-2">
          <div role="group" aria-label="View mode" className="flex">
            <button
              type="button"
              className={`btn btn-sm rounded-r-none ${view === 'day' ? 'btn-navy' : 'btn-outline'}`}
              onClick={() => setView('day')}
            >
              Day view
            </button>
            <button
              type="button"
              className={`btn btn-sm rounded-l-none border-l-0 ${view === 'week' ? 'btn-navy' : 'btn-outline'}`}
              onClick={() => setView('week')}
            >
              Week view
            </button>
          </div>

          <div role="group" aria-label="Group reservations by" className="flex">
            <button
              type="button"
              className={`btn btn-sm rounded-r-none ${group === 'machine' ? 'btn-outline border-navy bg-[#EDF2F8]' : 'btn-outline'}`}
              onClick={() => setGroup('machine')}
              aria-pressed={group === 'machine'}
            >
              <Tractor size={15} /> By machinery
            </button>
            <button
              type="button"
              className={`btn btn-sm rounded-l-none border-l-0 ${group === 'operator' ? 'btn-outline border-navy bg-[#EDF2F8]' : 'btn-outline'}`}
              onClick={() => setGroup('operator')}
              aria-pressed={group === 'operator'}
            >
              <Users size={15} /> By operator
            </button>
          </div>

          <div className="ml-auto flex flex-wrap items-end gap-2">
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => setDate(addDays(date, view === 'day' ? -1 : -7))}
              aria-label={view === 'day' ? 'Previous day' : 'Previous week'}
            >
              <ChevronLeft size={15} /> Previous
            </button>
            <div>
              <label htmlFor="schedule-date" className="sr-only">Schedule date</label>
              <input
                id="schedule-date"
                type="date"
                className="input min-h-[36px] py-1"
                value={date}
                onChange={(e) => setDate(e.target.value || todayISO())}
              />
            </div>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => setDate(addDays(date, view === 'day' ? 1 : 7))}
              aria-label={view === 'day' ? 'Next day' : 'Next week'}
            >
              Next <ChevronRight size={15} />
            </button>
            <button type="button" className="btn btn-outline btn-sm" onClick={() => setDate(todayISO())}>
              Today
            </button>
          </div>
        </div>
        <p className="mt-2 text-[13px] text-slate">
          {view === 'day'
            ? `Showing ${fmtDate(date)}`
            : `Week of ${fmtDate(weekStart)} to ${fmtDate(addDays(weekStart, 6))}`}
          {' · '}
          {bookings.length} reservation{bookings.length === 1 ? '' : 's'}
        </p>
      </Panel>

      {rows.length === 0 ? (
        <Panel title="No resources">
          <EmptyState
            title={group === 'machine' ? 'No machinery to schedule' : 'No active operators'}
            description={
              group === 'machine'
                ? 'Register machinery to start building the schedule.'
                : 'Add operators to see their assignments and working hours.'
            }
            action={
              <Link to={group === 'machine' ? '/app/machinery' : '/app/operators'} className="btn btn-primary btn-sm no-underline">
                {group === 'machine' ? 'Add machinery' : 'Add operator'}
              </Link>
            }
          />
        </Panel>
      ) : view === 'day' ? (
        <Panel title="Day timeline" icon={<CalendarDays size={17} />} bodyClassName="p-0">
          <div className="overflow-x-auto">
            <div className="min-w-[820px] p-3">
              <div className="mb-1 flex">
                <div className="w-[150px] shrink-0 pr-2 text-[11px] font-semibold uppercase tracking-wide text-slate">
                  {group === 'machine' ? 'Machinery' : 'Operator'}
                </div>
                <div className="relative flex-1 border-b border-line pb-1">
                  {hourMarks.slice(0, -1).map((h) => (
                    <span
                      key={h}
                      className="absolute text-[10.5px] text-slate"
                      style={{
                        left: `${((h - DAY_START) / (DAY_END - DAY_START)) * 100}%`,
                        transform: h === DAY_START ? 'none' : 'translateX(-50%)',
                      }}
                    >
                      {fmtTime(`${String(h).padStart(2, '0')}:00`).replace(':00', '')}
                    </span>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                {rows.map((row) => {
                  const flagged = conflictsInDay(row.blocks);
                  return (
                    <div key={row.id} className="flex items-stretch gap-0">
                      <div className="w-[150px] shrink-0 pr-2">
                        <p className="truncate text-[12.5px] font-semibold text-navy">{row.title}</p>
                        <p className="truncate text-[10.5px] text-slate">{row.subtitle}</p>
                      </div>
                      <div className="relative h-[42px] flex-1 border border-line bg-[#FBFCFE]">
                        {hourMarks.map((h) => (
                          <span
                            key={h}
                            className="absolute top-0 h-full border-l border-[#E9EEF4]"
                            style={{ left: `${((h - DAY_START) / (DAY_END - DAY_START)) * 100}%` }}
                            aria-hidden="true"
                          />
                        ))}
                        {row.blocks.map((b) => {
                          const startMin = minutesOf(b.startTime);
                          const endMin = startMin + b.durationHours * 60;
                          const clampedStart = Math.max(DAY_START * 60, Math.min(startMin, DAY_END * 60));
                          const clampedEnd = Math.max(clampedStart + 15, Math.min(endMin, DAY_END * 60));
                          const left = ((clampedStart - DAY_START * 60) / DAY_MINUTES) * 100;
                          const width = ((clampedEnd - clampedStart) / DAY_MINUTES) * 100;
                          return (
                            <Link
                              key={b.id}
                              to={`/app/bookings/${b.id}`}
                              title={`${b.id} · ${b.farmerName} · ${fmtTime(b.startTime)}–${fmtTime(bookingEndTime(b))} · ${b.status.replace(/_/g, ' ')}`}
                              className={`absolute top-1 flex h-[34px] flex-col justify-center overflow-hidden border-l-4 px-1 text-[10.5px] leading-tight no-underline ${blockClass[b.status]} ${
                                b.provisional ? 'border-dashed' : ''
                              }`}
                              style={{ left: `${left}%`, width: `${Math.max(width, 3)}%` }}
                            >
                              <span className="flex items-center gap-1 truncate font-semibold">
                                {flagged.has(b.id) && <AlertTriangle size={10} className="shrink-0 text-danger" />}
                                {b.farmerName}
                              </span>
                              <span className="truncate">
                                {fmtTime(b.startTime)} · {b.durationHours}h
                              </span>
                            </Link>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
              <p className="mt-2 flex flex-wrap items-center gap-3 text-[11px] text-slate">
                <span className="inline-flex items-center gap-1"><AlertTriangle size={12} className="text-danger" /> Overlapping reservations are flagged</span>
                <span>Click a reservation to open the booking.</span>
              </p>
            </div>
          </div>
        </Panel>
      ) : (
        <Panel title="Week schedule" icon={<CalendarDays size={17} />} bodyClassName="p-0">
          <div className="overflow-x-auto">
            <table className="table-gov">
              <thead>
                <tr>
                  <th className="w-[150px]">{group === 'machine' ? 'Machinery' : 'Operator'}</th>
                  {Array.from({ length: 7 }, (_, i) => {
                    const d = addDays(weekStart, i);
                    return (
                      <th key={d} className={d === todayISO() ? 'bg-[#E4EDF7]' : ''}>
                        {parseISODate(d).toLocaleDateString('en-IN', { weekday: 'short' })}
                        <span className="block text-[11px] font-normal text-slate">
                          {parseISODate(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })}
                        </span>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.id}>
                    <td className="align-top">
                      <p className="text-[12.5px] font-semibold text-navy">{row.title}</p>
                      <p className="text-[10.5px] text-slate">{row.subtitle}</p>
                    </td>
                    {Array.from({ length: 7 }, (_, i) => {
                      const d = addDays(weekStart, i);
                      const dayBlocks = row.blocks
                        .filter((b) => b.requiredDate === d)
                        .sort((a, b) => a.startTime.localeCompare(b.startTime));
                      return (
                        <td key={d} className={`align-top ${d === todayISO() ? 'bg-[#F4F8FC]' : ''}`}>
                          {dayBlocks.length === 0 ? (
                            <span className="text-[11px] text-slate/60">—</span>
                          ) : (
                            <ul className="space-y-1">
                              {dayBlocks.map((b) => (
                                <li key={b.id}>
                                  <Link
                                    to={`/app/bookings/${b.id}`}
                                    className={`block border-l-4 px-1 py-0.5 text-[10.5px] leading-tight no-underline ${blockClass[b.status]}`}
                                  >
                                    <span className="block font-semibold">{fmtTime(b.startTime)}</span>
                                    <span className="block truncate">{b.farmerName}</span>
                                  </Link>
                                </li>
                              ))}
                            </ul>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      )}

      {unassigned.length > 0 && (
        <Panel title="Requests without an assigned resource" icon={<AlertTriangle size={17} />}>
          <ul className="divide-y divide-[#EDF1F6]">
            {unassigned.map((b) => (
              <li key={b.id} className="flex flex-wrap items-center justify-between gap-2 py-1.5">
                <span className="text-[13px]">
                  <Link to={`/app/bookings/${b.id}`} className="font-semibold text-navy underline">
                    {b.id}
                  </Link>{' '}
                  · {b.farmerName} · {b.village} · {fmtDate(b.requiredDate)} {fmtTime(b.startTime)}
                </span>
                <div className="flex items-center gap-2">
                  <BookingStatusBadge status={b.status} />
                  <Badge className="border-[#F0CE93] bg-[#FFF4E0] text-[#8a5400]">
                    {group === 'machine' ? 'No machine' : 'No operator'}
                  </Badge>
                </div>
              </li>
            ))}
          </ul>
        </Panel>
      )}
    </div>
  );
}
