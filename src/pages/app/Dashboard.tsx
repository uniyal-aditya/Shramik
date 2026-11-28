import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  CalendarCheck,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Clock,
  Gauge,
  Plus,
  Tractor,
  Truck,
  Users,
  Wrench,
} from 'lucide-react';
import { useApp } from '../../state/AppContext';
import {
  dispatchedBookings,
  kpis,
  maintenanceAlerts,
  pendingRequests,
  todaysBookings,
  upcomingReturns,
  utilisation,
  weeklyBookingCounts,
} from '../../services/analytics';
import { bookingInterval, isOverdueReturn } from '../../services/scheduling';
import { addDays, currency, fmtDate, fmtDateTime, fmtTime, todayISO } from '../../utils/dates';
import { Badge, EmptyState, PageHeader, Panel, ProgressBar } from '../../components/ui';
import { BookingStatusBadge, MachineryStatusBadge } from '../../components/StatusBadge';
import { HorizontalBars, WeeklyBars } from '../../components/charts';

export default function Dashboard() {
  const { db, chc, t, user } = useApp();

  const data = useMemo(() => {
    if (!chc) return null;
    const stats = kpis(db, chc.id);
    return {
      stats,
      today: todaysBookings(db, chc.id),
      pending: pendingRequests(db, chc.id),
      dispatched: dispatchedBookings(db, chc.id),
      returns: upcomingReturns(db, chc.id, 2),
      alerts: maintenanceAlerts(db, chc.id),
      weekly: weeklyBookingCounts(db, chc.id),
      utilisation: utilisation(db, chc.id, addDays(todayISO(), -30), todayISO())
        .filter((r) => r.hours > 0)
        .slice(0, 5),
      machines: db.machinery.filter((m) => m.chcId === chc.id),
      activity: db.activity.filter((a) => a.chcId === chc.id).slice(0, 7),
      categories: db.categories,
      operatorCount: db.operators.filter((o) => o.chcId === chc.id && o.active).length,
    };
  }, [db, chc]);

  if (!chc || !data) return null;
  const { stats } = data;

  const kpiCards = [
    {
      key: 'total',
      label: t('dashboard.totalMachines'),
      value: stats.totalMachinery,
      icon: Tractor,
      tone: 'border-l-navy',
      to: '/app/machinery',
    },
    {
      key: 'available',
      label: t('dashboard.available'),
      value: stats.available,
      icon: CheckCircle2,
      tone: 'border-l-success',
      to: '/app/machinery?status=available',
    },
    {
      key: 'today',
      label: t('dashboard.todaysBookings'),
      value: stats.todayBookings,
      icon: CalendarDays,
      tone: 'border-l-navy',
      to: '/app/bookings?date=today',
    },
    {
      key: 'pending',
      label: t('dashboard.pending'),
      value: stats.pendingRequests,
      icon: ClipboardList,
      tone: 'border-l-warn',
      to: '/app/bookings?status=pending',
    },
    {
      key: 'dispatched',
      label: t('dashboard.dispatched'),
      value: stats.dispatched,
      icon: Truck,
      tone: 'border-l-[#14536E]',
      to: '/app/dispatch',
    },
    {
      key: 'overdue',
      label: t('dashboard.overdue'),
      value: stats.overdueReturns,
      icon: AlertTriangle,
      tone: 'border-l-danger',
      to: '/app/dispatch#overdue',
    },
    {
      key: 'maintenance',
      label: t('dashboard.maintenanceDue'),
      value: stats.maintenanceDue,
      icon: Wrench,
      tone: 'border-l-warn',
      to: '/app/maintenance',
    },
  ];

  const hasAnyData = stats.totalMachinery > 0;

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow={`${chc.name} · ${chc.district}, ${chc.state}`}
        title={t('dashboard.title')}
        description={`${new Date().toLocaleDateString('en-IN', {
          weekday: 'long',
          day: '2-digit',
          month: 'long',
          year: 'numeric',
        })} · Signed in as ${user?.name ?? 'staff'}`}
        actions={
          <>
            <Link to="/app/dispatch" className="btn btn-outline btn-sm no-underline">
              <Truck size={15} /> Dispatch board
            </Link>
            <Link to="/app/bookings/new" className="btn btn-primary btn-sm no-underline">
              <Plus size={15} /> New booking
            </Link>
          </>
        }
      />

      {!hasAnyData ? (
        <Panel title="Set up your centre" icon={<Tractor size={17} />}>
          <EmptyState
            title="No machinery registered yet"
            description="Add your first machine, then an operator, and you can start recording booking requests. Reporting starts working as soon as bookings exist."
            action={
              <Link to="/app/machinery" className="btn btn-primary btn-sm no-underline">
                Add machinery
              </Link>
            }
          />
        </Panel>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7">
            {kpiCards.map((card) => {
              const Icon = card.icon;
              return (
                <Link
                  key={card.key}
                  to={card.to}
                  className={`stat-card border-l-4 no-underline hover:bg-[#F8FAFD] ${card.tone}`}
                  aria-label={`${card.label}: ${card.value}. Open related records.`}
                >
                  <span className="flex items-center justify-between text-slate">
                    <span className="text-[12px] font-semibold uppercase leading-tight tracking-wide">
                      {card.label}
                    </span>
                    <Icon size={17} className="shrink-0 text-slate/80" />
                  </span>
                  <span className="text-[28px] font-bold leading-none text-navy">{card.value}</span>
                  <span className="mt-auto inline-flex items-center gap-1 text-[11.5px] text-slate">
                    View <ArrowRight size={12} />
                  </span>
                </Link>
              );
            })}
          </div>

          <div className="grid gap-3 xl:grid-cols-[1.65fr_1fr]">
            <div className="space-y-3">
              <Panel
                title={t('dashboard.todaysSchedule')}
                icon={<CalendarDays size={17} />}
                actions={
                  <Link to="/app/schedule" className="link-btn text-[12.5px]">
                    Schedule <ArrowRight size={13} />
                  </Link>
                }
                bodyClassName="p-0"
              >
                {data.today.length === 0 ? (
                  <div className="p-4">
                    <EmptyState
                      title="No bookings scheduled today"
                      description="Record a request from a phone call or walk-in to start today’s schedule."
                      action={
                        <Link to="/app/bookings/new" className="btn btn-outline btn-sm no-underline">
                          Record a request
                        </Link>
                      }
                    />
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="table-gov">
                      <thead>
                        <tr>
                          <th>Time</th>
                          <th>Booking</th>
                          <th>Farmer / village</th>
                          <th>Machinery</th>
                          <th>Operator</th>
                          <th>Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.today.map((b) => {
                          const machine = data.machines.find((m) => m.id === b.machineryId);
                          const operator = db.operators.find((o) => o.id === b.operatorId);
                          return (
                            <tr key={b.id}>
                              <td className="whitespace-nowrap font-medium">
                                {fmtTime(b.startTime)}
                                <span className="block text-[11.5px] text-slate">
                                  {b.durationHours}h
                                </span>
                              </td>
                              <td>
                                <Link to={`/app/bookings/${b.id}`} className="font-semibold text-navy underline">
                                  {b.id}
                                </Link>
                              </td>
                              <td>
                                {b.farmerName}
                                <span className="block text-[12px] text-slate">{b.village}</span>
                              </td>
                              <td>
                                {machine ? `${machine.assetId}` : '—'}
                                <span className="block text-[12px] text-slate">
                                  {machine?.name ?? 'Not assigned'}
                                </span>
                              </td>
                              <td>{operator?.name ?? '—'}</td>
                              <td>
                                <BookingStatusBadge status={b.status} />
                                {isOverdueReturn(b) && (
                                  <span className="mt-1 block text-[11.5px] font-semibold text-danger">
                                    Return overdue
                                  </span>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </Panel>

              <div className="grid gap-3 md:grid-cols-2">
                <Panel
                  title={t('dashboard.pendingRequests')}
                  icon={<ClipboardList size={17} />}
                  actions={
                    <Link to="/app/bookings?status=pending" className="link-btn text-[12.5px]">
                      Open list <ArrowRight size={13} />
                    </Link>
                  }
                  bodyClassName="p-0"
                >
                  {data.pending.length === 0 ? (
                    <p className="p-4 text-[13.5px] text-slate">No pending requests. All caught up.</p>
                  ) : (
                    <ul className="divide-y divide-[#EDF1F6]">
                      {data.pending.slice(0, 4).map((b) => (
                        <li key={b.id} className="px-3 py-2">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <Link to={`/app/bookings/${b.id}`} className="text-[13.5px] font-semibold text-navy underline">
                                {b.farmerName}
                              </Link>
                              <p className="text-[12px] text-slate">
                                {b.village} · {data.categories.find((c) => c.id === b.categoryId)?.name} ·{' '}
                                {fmtDate(b.requiredDate)}
                              </p>
                            </div>
                            <BookingStatusBadge status={b.status} />
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </Panel>

                <Panel title={t('dashboard.dispatchStatus')} icon={<Truck size={17} />}>
                  {data.dispatched.length === 0 ? (
                    <p className="text-[13.5px] text-slate">Nothing is currently dispatched.</p>
                  ) : (
                    <ul className="space-y-2">
                      {data.dispatched.slice(0, 4).map((b) => {
                        const machine = data.machines.find((m) => m.id === b.machineryId);
                        const overdue = isOverdueReturn(b);
                        return (
                          <li key={b.id} className="border border-line bg-[#FAFBFD] px-2 py-1.5">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[13px] font-semibold text-navy">
                                {machine?.assetId ?? '—'} · {b.farmerName}
                              </span>
                              {overdue ? (
                                <Badge className="border-[#EBC1C1] bg-[#FBEAEA] text-danger">Overdue</Badge>
                              ) : (
                                <Badge className="border-[#B5D2E2] bg-[#E6F0F7] text-[#14536E]">Out</Badge>
                              )}
                            </div>
                            <p className="text-[11.5px] text-slate">
                              Due back {fmtDate(b.requiredDate)} at {fmtTime(addHoursTimeSafe(b.startTime, b.durationHours))}
                            </p>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </Panel>
              </div>

              <div className="grid gap-3 md:grid-cols-2">
                <Panel title={t('dashboard.weekly')} icon={<Gauge size={17} />}>
                  <WeeklyBars data={data.weekly} />
                </Panel>
                <Panel title={t('dashboard.utilisation')} icon={<Tractor size={17} />}>
                  <HorizontalBars
                    items={data.utilisation.map((u) => ({
                      label: `${u.machinery.assetId} · ${u.machinery.name}`,
                      value: u.hours,
                      caption: `${u.bookings} bookings`,
                    }))}
                    unit="hrs"
                    emptyLabel="No machinery hours recorded in the last 30 days."
                  />
                </Panel>
              </div>
            </div>

            <div className="space-y-3">
              <Panel
                title={t('dashboard.availability')}
                icon={<Tractor size={17} />}
                actions={
                  <Link to="/app/machinery" className="link-btn text-[12.5px]">
                    Inventory <ArrowRight size={13} />
                  </Link>
                }
              >
                <div className="mb-2 flex items-baseline gap-2">
                  <span className="text-[26px] font-bold text-navy">{stats.available}</span>
                  <span className="text-[12.5px] text-slate">of {stats.totalMachinery} machines free</span>
                </div>
                <ProgressBar value={stats.totalMachinery ? (stats.available / stats.totalMachinery) * 100 : 0} />
                <ul className="mt-2 max-h-[190px] divide-y divide-[#EDF1F6] overflow-y-auto">
                  {data.machines
                    .filter((m) => m.status === 'available')
                    .slice(0, 6)
                    .map((m) => (
                      <li key={m.id} className="flex items-center justify-between gap-2 py-1.5">
                        <div className="min-w-0">
                          <Link to={`/app/machinery/${m.id}`} className="text-[13px] font-semibold text-navy underline">
                            {m.assetId}
                          </Link>
                          <span className="block truncate text-[11.5px] text-slate">{m.name}</span>
                        </div>
                        <MachineryStatusBadge status={m.status} />
                      </li>
                    ))}
                  {data.machines.filter((m) => m.status === 'available').length === 0 && (
                    <li className="py-2 text-[13px] text-slate">
                      Every machine is currently committed.
                    </li>
                  )}
                </ul>
              </Panel>

              <Panel
                title={t('dashboard.upcomingReturns')}
                icon={<Clock size={17} />}
                actions={<span className="text-[11.5px] text-slate">Next 48 hours</span>}
              >
                {data.returns.length === 0 ? (
                  <p className="text-[13.5px] text-slate">No returns expected in the next 48 hours.</p>
                ) : (
                  <ul className="space-y-2">
                    {data.returns.slice(0, 4).map((b) => {
                      const machine = data.machines.find((m) => m.id === b.machineryId);
                      return (
                        <li key={b.id} className="flex items-start justify-between gap-2 border-b border-[#EDF1F6] pb-1.5">
                          <div>
                            <Link to={`/app/bookings/${b.id}`} className="text-[13px] font-semibold text-navy underline">
                              {machine?.assetId ?? b.id}
                            </Link>
                            <p className="text-[11.5px] text-slate">
                              {b.farmerName} · {fmtDateTime(new Date(bookingInterval(b).end).toISOString())}
                            </p>
                          </div>
                          {isOverdueReturn(b) ? (
                            <Badge className="border-[#EBC1C1] bg-[#FBEAEA] text-danger">Overdue</Badge>
                          ) : (
                            <Badge className="border-[#B5D2E2] bg-[#E6F0F7] text-[#14536E]">Due</Badge>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </Panel>

              <Panel
                title={t('dashboard.alerts')}
                icon={<Wrench size={17} />}
                actions={
                  <Link to="/app/maintenance" className="link-btn text-[12.5px]">
                    Maintenance <ArrowRight size={13} />
                  </Link>
                }
              >
                {data.alerts.length === 0 ? (
                  <p className="text-[13.5px] text-slate">No maintenance alerts. All machines serviceable.</p>
                ) : (
                  <ul className="space-y-2">
                    {data.alerts.slice(0, 4).map((a) => (
                      <li
                        key={a.machinery.id}
                        className={`flex items-start gap-2 border-l-4 px-2 py-1.5 ${
                          a.severity === 'danger'
                            ? 'border-danger bg-[#FDF5F5]'
                            : 'border-warn bg-[#FFFAF0]'
                        }`}
                      >
                        <AlertTriangle
                          size={15}
                          className={`mt-0.5 shrink-0 ${a.severity === 'danger' ? 'text-danger' : 'text-warn'}`}
                        />
                        <div className="min-w-0">
                          <Link to={`/app/machinery/${a.machinery.id}`} className="text-[13px] font-semibold text-navy underline">
                            {a.machinery.assetId} · {a.machinery.name}
                          </Link>
                          <p className="text-[11.5px] text-slate">{a.message}</p>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </Panel>

              <Panel title="Centre at a glance" icon={<Users size={17} />}>
                <dl className="grid grid-cols-2 gap-2 text-[13px]">
                  <div className="border border-line bg-[#FAFBFD] px-2 py-1.5">
                    <dt className="text-[11px] uppercase text-slate">Operators</dt>
                    <dd className="text-[18px] font-bold text-navy">{data.operatorCount}</dd>
                  </div>
                  <div className="border border-line bg-[#FAFBFD] px-2 py-1.5">
                    <dt className="text-[11px] uppercase text-slate">Completed (month)</dt>
                    <dd className="text-[18px] font-bold text-navy">{stats.completedThisMonth}</dd>
                  </div>
                  <div className="border border-line bg-[#FAFBFD] px-2 py-1.5">
                    <dt className="text-[11px] uppercase text-slate">Revenue recorded</dt>
                    <dd className="text-[16px] font-bold text-navy">
                      {currency(
                        db.bookings
                          .filter((b) => b.chcId === chc.id && b.status !== 'cancelled')
                          .reduce((s, b) => s + (b.rentalAmount || 0), 0),
                      )}
                    </dd>
                  </div>
                  <div className="border border-line bg-[#FAFBFD] px-2 py-1.5">
                    <dt className="text-[11px] uppercase text-slate">Alerts</dt>
                    <dd className="text-[18px] font-bold text-navy">{data.alerts.length}</dd>
                  </div>
                </dl>
              </Panel>
            </div>
          </div>

          <Panel title={t('dashboard.activity')} icon={<CalendarCheck size={17} />} bodyClassName="p-0">
            {data.activity.length === 0 ? (
              <p className="p-4 text-[13.5px] text-slate">No activity recorded yet.</p>
            ) : (
              <ul className="divide-y divide-[#EDF1F6]">
                {data.activity.map((a) => (
                  <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 text-[13px]">
                    <span>
                      <span className="font-semibold text-ink">{a.action}</span>
                      <span className="text-slate"> · {a.entity} {a.entityId}</span>
                    </span>
                    <span className="text-[11.5px] text-slate">
                      {fmtDateTime(a.at)} · {a.actor}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </>
      )}
    </div>
  );
}

function addHoursTimeSafe(time: string, hours: number): string {
  const [h, m] = time.split(':').map(Number);
  const total = (h || 0) * 60 + (m || 0) + Math.round(hours * 60);
  const hh = Math.floor(total / 60) % 24;
  const mm = total % 60;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}
