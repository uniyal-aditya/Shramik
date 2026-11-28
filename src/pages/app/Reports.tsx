import { useMemo, useState } from 'react';
import {
  BarChart3,
  Download,
  Gauge,
  IndianRupee,
  Tractor,
  Wrench,
} from 'lucide-react';
import { useApp } from '../../state/AppContext';
import { Badge, Button, EmptyState, PageHeader, Panel } from '../../components/ui';
import { HorizontalBars } from '../../components/charts';
import { buildReport } from '../../services/analytics';
import { BOOKING_STATUS_ORDER } from '../../services/scheduling';
import { bookingStatusMeta } from '../../features/shared/statusMeta';
import { addDays, currency, downloadCsv, fmtDate, todayISO } from '../../utils/dates';
import { BookingStatusBadge } from '../../components/StatusBadge';

export default function Reports() {
  const { db, chc, t } = useApp();
  const [from, setFrom] = useState(addDays(todayISO(), -90));
  const [to, setTo] = useState(todayISO());
  const [machineId, setMachineId] = useState('all');
  const [status, setStatus] = useState('all');

  const report = useMemo(
    () =>
      chc
        ? buildReport(db, chc.id, {
            from: from || undefined,
            to: to || undefined,
            machineryId: machineId === 'all' ? undefined : machineId,
            status: status === 'all' ? undefined : status,
          })
        : null,
    [db, chc, from, to, machineId, status],
  );

  if (!chc || !report) return null;

  const machines = db.machinery.filter((m) => m.chcId === chc.id);
  const statusCounts = BOOKING_STATUS_ORDER.map((s) => ({ status: s, count: report.byStatus[s] ?? 0 }));

  const exportBookings = () => {
    downloadCsv(`shramik-report-${todayISO()}.csv`, [
      ['Booking ID', 'Date', 'Farmer', 'Village', 'Machinery', 'Status', 'Rental (INR)', 'Payment'],
      ...report.bookings.map((b) => {
        const machine = machines.find((m) => m.id === b.machineryId);
        return [
          b.id,
          b.requiredDate,
          b.farmerName,
          b.village,
          machine ? `${machine.assetId} ${machine.name}` : 'Not assigned',
          b.status,
          b.rentalAmount ?? 0,
          b.paymentStatus,
        ];
      }),
    ]);
  };

  const exportUtilisation = () => {
    downloadCsv(`shramik-utilisation-${todayISO()}.csv`, [
      ['Asset', 'Machine', 'Category', 'Bookings', 'Hours', 'Revenue (INR)'],
      ...report.utilisation.map((u) => [
        u.machinery.assetId,
        u.machinery.name,
        db.categories.find((c) => c.id === u.machinery.categoryId)?.name ?? '',
        u.bookings,
        u.hours,
        u.revenue,
      ]),
    ]);
  };

  return (
    <div className="space-y-3">
      <PageHeader
        eyebrow={chc.name}
        title={t('reports.title')}
        description="Every figure is calculated from this centre’s stored bookings and maintenance records. Nothing is estimated."
        actions={
          <>
            <Button size="sm" variant="outline" icon={<Download size={15} />} onClick={exportBookings} disabled={report.bookings.length === 0}>
              Export bookings
            </Button>
            <Button size="sm" variant="outline" icon={<Download size={15} />} onClick={exportUtilisation} disabled={report.utilisation.length === 0}>
              Export utilisation
            </Button>
          </>
        }
      />

      <Panel title="Report filters" icon={<BarChart3 size={17} />}>
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label htmlFor="report-from" className="label">From date</label>
            <input id="report-from" type="date" className="input" value={from} onChange={(e) => setFrom(e.target.value)} />
          </div>
          <div>
            <label htmlFor="report-to" className="label">To date</label>
            <input id="report-to" type="date" className="input" value={to} onChange={(e) => setTo(e.target.value)} />
          </div>
          <div>
            <label htmlFor="report-machine" className="label">Machinery</label>
            <select id="report-machine" className="input" value={machineId} onChange={(e) => setMachineId(e.target.value)}>
              <option value="all">All machinery</option>
              {machines.map((m) => (
                <option key={m.id} value={m.id}>{m.assetId} — {m.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="report-status" className="label">Booking status</label>
            <select id="report-status" className="input" value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="all">All statuses</option>
              {BOOKING_STATUS_ORDER.map((s) => (
                <option key={s} value={s}>{bookingStatusMeta[s].label}</option>
              ))}
            </select>
          </div>
        </div>
        <p className="mt-2 text-[12px] text-slate">
          Period {fmtDate(from)} to {fmtDate(to)} · {report.bookings.length} booking(s) in scope
        </p>
      </Panel>

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7">
        {[
          ['Total bookings', report.totalBookings],
          ['Completed / returned', report.completed],
          ['Cancelled', report.cancelled],
          ['Pending', report.pending],
          ['Overdue returns', report.overdueReturns],
          ['Maintenance cost', currency(report.maintenanceCost)],
          ['Downtime (open)', `${report.downtimeHours} h`],
        ].map(([label, value]) => (
          <div key={String(label)} className="stat-card border-l-4 border-l-navy">
            <span className="text-[11.5px] font-semibold uppercase tracking-wide text-slate">{label}</span>
            <span className="text-[24px] font-bold leading-tight text-navy">{value}</span>
          </div>
        ))}
      </div>

      <div className="grid gap-3 lg:grid-cols-3">
        <Panel title="Recorded rental revenue" icon={<IndianRupee size={17} />}>
          <p className="text-[30px] font-bold leading-none text-navy">{currency(report.revenue)}</p>
          <p className="mt-1 text-[12.5px] text-slate">
            Recorded on non-cancelled bookings in this period.
          </p>
          <dl className="mt-2 space-y-1.5 border-t border-line pt-2 text-[13px]">
            <div className="flex justify-between">
              <dt className="text-slate">Outstanding / part paid</dt>
              <dd className="font-semibold text-ink">{currency(report.unpaidRevenue)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate">Completed bookings</dt>
              <dd className="font-semibold text-ink">{report.completed}</dd>
            </div>
          </dl>
          <p className="mt-2 text-[11.5px] text-slate">
            Bookings without a recorded amount contribute zero. The system never invents rental figures.
          </p>
        </Panel>

        <Panel title="Bookings by status" icon={<BarChart3 size={17} />}>
          <ul className="space-y-1.5">
            {statusCounts.map((s) => (
              <li key={s.status} className="flex items-center justify-between gap-2 text-[12.5px]">
                <BookingStatusBadge status={s.status} />
                <span className="font-semibold text-ink">{s.count}</span>
              </li>
            ))}
          </ul>
        </Panel>

        <Panel title="Most frequently booked" icon={<Tractor size={17} />}>
          {report.mostBooked.length === 0 ? (
            <EmptyState title="No bookings in this period" />
          ) : (
            <HorizontalBars
              items={report.mostBooked.map((m) => ({ label: m.name, value: m.count }))}
              unit="bookings"
            />
          )}
        </Panel>
      </div>

      <Panel title="Machinery utilisation" icon={<Gauge size={17} />} bodyClassName="p-0">
        <div className="overflow-x-auto">
          <table className="table-gov">
            <thead>
              <tr>
                <th>Asset</th>
                <th>Machine</th>
                <th>Category</th>
                <th>Bookings</th>
                <th>Booked hours</th>
                <th>Revenue recorded</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {report.utilisation.map((u) => (
                <tr key={u.machinery.id}>
                  <td className="font-semibold text-navy">{u.machinery.assetId}</td>
                  <td>{u.machinery.name}</td>
                  <td>{db.categories.find((c) => c.id === u.machinery.categoryId)?.name}</td>
                  <td>{u.bookings}</td>
                  <td>{u.hours}</td>
                  <td>{currency(u.revenue)}</td>
                  <td className="capitalize text-[12.5px] text-slate">{u.machinery.status.replace(/_/g, ' ')}</td>
                </tr>
              ))}
              {report.utilisation.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-6 text-center text-[13px] text-slate">
                    No machinery registered yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Panel>

      <Panel title="Maintenance expenses" icon={<Wrench size={17} />} bodyClassName="p-0">
        {db.maintenance.filter((m) => m.chcId === chc.id).length === 0 ? (
          <p className="p-4 text-[13px] text-slate">No maintenance records for this centre.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="table-gov">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Machinery</th>
                  <th>Type</th>
                  <th>Cost</th>
                  <th>State</th>
                </tr>
              </thead>
              <tbody>
                {db.maintenance
                  .filter((m) => m.chcId === chc.id)
                  .sort((a, b) => b.date.localeCompare(a.date))
                  .slice(0, 12)
                  .map((m) => {
                    const machine = machines.find((x) => x.id === m.machineryId);
                    return (
                      <tr key={m.id}>
                        <td className="whitespace-nowrap">{fmtDate(m.date)}</td>
                        <td>{machine ? `${machine.assetId} — ${machine.name}` : '—'}</td>
                        <td className="capitalize">{m.type}</td>
                        <td>{currency(m.cost)}</td>
                        <td>
                          <Badge
                            className={
                              m.completed
                                ? 'border-[#CBD5E0] bg-[#EDF1F5] text-slate'
                                : 'border-[#EBC1C1] bg-[#FBEAEA] text-danger'
                            }
                          >
                            {m.completed ? 'Closed' : 'Open'}
                          </Badge>
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </div>
  );
}
