import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  CircleSlash,
  Edit3,
  Gauge,
  Tractor,
  Wrench,
} from 'lucide-react';
import { useApp } from '../../state/AppContext';
import {
  Badge,
  Button,
  EmptyState,
  Field,
  InfoItem,
  Modal,
  PageHeader,
  Panel,
  ProgressBar,
} from '../../components/ui';
import { BookingStatusBadge, MachineryStatusBadge } from '../../components/StatusBadge';
import { MachineryForm } from '../../features/machinery/MachineryForm';
import {
  ACTIVE_STATUSES,
  bookingInterval,
  isOverdueReturn,
  nextBookingFor,
} from '../../services/scheduling';
import { maintenanceAlerts } from '../../services/analytics';
import { addDays, currency, fmtDate, fmtDateTime, fmtTime, todayISO } from '../../utils/dates';

export default function MachineryDetail() {
  const { id } = useParams();
  const { db, chc, setMachineryInactive, completeMaintenance, pushToast, t } = useApp();
  const [editOpen, setEditOpen] = useState(false);
  const [closing, setClosing] = useState<string | null>(null);
  const [closeCost, setCloseCost] = useState('');
  const [closeNext, setCloseNext] = useState(addDays(todayISO(), 90));

  const machine = db.machinery.find((m) => m.id === id && m.chcId === chc?.id);

  if (!chc) return null;
  if (!machine) {
    return (
      <div className="space-y-3">
        <PageHeader title="Machinery not found" description="This record does not belong to your centre." />
        <Link to="/app/machinery" className="btn btn-outline no-underline">
          <ArrowLeft size={16} /> Back to inventory
        </Link>
      </div>
    );
  }

  const bookings = db.bookings
    .filter((b) => b.chcId === chc.id && (b.machineryId === machine.id || b.tractorId === machine.id))
    .sort((a, b) => (b.requiredDate + b.startTime).localeCompare(a.requiredDate + a.startTime));
  const dispatches = db.dispatches
    .filter((d) => d.machineryId === machine.id)
    .sort((a, b) => b.dispatchedAt.localeCompare(a.dispatchedAt));
  const returns = db.returns
    .filter((r) => r.machineryId === machine.id)
    .sort((a, b) => b.returnedAt.localeCompare(a.returnedAt));
  const maintenance = db.maintenance
    .filter((m) => m.machineryId === machine.id)
    .sort((a, b) => b.date.localeCompare(a.date));
  const openRecords = maintenance.filter((m) => !m.completed);
  const alert = maintenanceAlerts(db, chc.id).find((a) => a.machinery.id === machine.id);
  const nextBooking = nextBookingFor(db, chc.id, machine.id);
  const currentBooking = bookings.find(
    (b) =>
      ACTIVE_STATUSES.includes(b.status) &&
      bookingInterval(b).start <= Date.now() &&
      bookingInterval(b).end >= Date.now(),
  );
  const last30 = bookings.filter(
    (b) => b.status !== 'cancelled' && b.requiredDate >= addDays(todayISO(), -30),
  );
  const hours30 = last30.reduce((s, b) => s + b.durationHours, 0);
  const revenue30 = last30.reduce((s, b) => s + (b.rentalAmount || 0), 0);
  const category = db.categories.find((c) => c.id === machine.categoryId)?.name;
  const utilisationPct = Math.min(100, Math.round((hours30 / (30 * 8)) * 100));

  const closeRecord = () => {
    if (!closing) return;
    completeMaintenance(closing, {
      cost: closeCost === '' ? undefined : Number(closeCost),
      nextServiceDate: closeNext,
    });
    setClosing(null);
    setCloseCost('');
    pushToast('Maintenance record closed. Availability recalculated.', 'success');
  };

  return (
    <div className="space-y-3">
      <PageHeader
        eyebrow={`${chc.name} · ${machine.assetId}`}
        title={`${machine.name} — ${machine.brand} ${machine.model}`}
        description={`${category} · Owner: ${machine.ownerName} · Purchased ${machine.purchaseYear}`}
        actions={
          <>
            <Link to="/app/machinery" className="btn btn-outline btn-sm no-underline">
              <ArrowLeft size={15} /> Inventory
            </Link>
            <Button size="sm" variant="outline" icon={<Edit3 size={15} />} onClick={() => setEditOpen(true)}>
              {t('common.edit')}
            </Button>
            <Link to={`/app/maintenance?machine=${machine.id}`} className="btn btn-outline btn-sm no-underline">
              <Wrench size={15} /> Log maintenance
            </Link>
            <Button
              size="sm"
              variant={machine.status === 'inactive' ? 'primary' : 'danger'}
              icon={<CircleSlash size={15} />}
              onClick={() => {
                if (machine.status !== 'inactive' && !window.confirm('Take this machine out of service?')) return;
                setMachineryInactive(machine.id, machine.status !== 'inactive');
              }}
            >
              {machine.status === 'inactive' ? 'Reactivate' : 'Mark inactive'}
            </Button>
          </>
        }
      />

      <div className="flex flex-wrap items-center gap-2">
        <MachineryStatusBadge status={machine.status} />
        <Badge className="border-line bg-white text-slate">Condition: {machine.condition}</Badge>
        <Badge className="border-line bg-white text-slate">Hour meter: {machine.hourMeter}</Badge>
        {machine.registrationNo && (
          <Badge className="border-line bg-white text-slate">Registration: {machine.registrationNo}</Badge>
        )}
        {openRecords.length > 0 && (
          <Badge className="border-[#EBC1C1] bg-[#FBEAEA] text-danger">
            {openRecords.length} open maintenance record(s)
          </Badge>
        )}
        {machine.status === 'inactive' && (
          <Badge className="border-[#CBD5E0] bg-[#EDF1F5] text-slate">Not bookable</Badge>
        )}
      </div>

      {alert && (
        <div className="flex items-start gap-2 border border-[#F0CE93] bg-[#FFF7E8] px-3 py-2 text-[13px] text-[#6b4700]">
          <AlertTriangle size={17} className="mt-0.5 shrink-0" />
          <p>{alert.message}. The machine is withheld from new allocations until this is resolved.</p>
        </div>
      )}

      <div className="grid gap-3 lg:grid-cols-[1.4fr_1fr] lg:items-start">
        <div className="space-y-3">
          <Panel title="Specifications" icon={<Tractor size={17} />}>
            <div className="meta-grid">
              <InfoItem label="Asset number" value={machine.assetId} />
              <InfoItem label="Category" value={category} />
              <InfoItem label="Brand" value={machine.brand} />
              <InfoItem label="Model" value={machine.model} />
              <InfoItem label="Vehicle registration" value={machine.registrationNo || '—'} />
              <InfoItem label="Purchase year" value={machine.purchaseYear} />
              <InfoItem label="Owner" value={machine.ownerName} />
              <InfoItem label="Current condition" value={machine.condition} />
              <InfoItem label="Hour meter" value={machine.hourMeter} />
              <InfoItem label="Next service" value={machine.nextServiceDate ? fmtDate(machine.nextServiceDate) : 'Not scheduled'} />
              <InfoItem label="Added to register" value={fmtDate(machine.createdAt.slice(0, 10))} />
              <InfoItem label="Notes" value={machine.notes || '—'} />
            </div>
          </Panel>

          <Panel title="Booking history" icon={<Gauge size={17} />} bodyClassName="p-0">
            {bookings.length === 0 ? (
              <div className="p-4">
                <EmptyState title="No bookings for this machine" description="Bookings appear here once the machine is allocated." />
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="table-gov">
                  <thead>
                    <tr>
                      <th>Booking</th>
                      <th>Date</th>
                      <th>Farmer</th>
                      <th>Role</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {bookings.map((b) => (
                      <tr key={b.id}>
                        <td>
                          <Link to={`/app/bookings/${b.id}`} className="font-semibold text-navy underline">
                            {b.id}
                          </Link>
                        </td>
                        <td className="whitespace-nowrap">
                          {fmtDate(b.requiredDate)}
                          <span className="block text-[11.5px] text-slate">{fmtTime(b.startTime)}</span>
                        </td>
                        <td>{b.farmerName}</td>
                        <td>{b.machineryId === machine.id ? 'Primary machine' : 'Tractor / vehicle'}</td>
                        <td>
                          <BookingStatusBadge status={b.status} />
                          {isOverdueReturn(b) && (
                            <Badge className="ml-1 border-[#EBC1C1] bg-[#FBEAEA] text-danger">Overdue</Badge>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Panel>

          <Panel title="Dispatch history" icon={<Gauge size={17} />} bodyClassName="p-0">
            {dispatches.length === 0 ? (
              <p className="p-4 text-[13px] text-slate">This machine has not been dispatched yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="table-gov">
                  <thead>
                    <tr>
                      <th>Booking</th>
                      <th>Dispatched</th>
                      <th>Start meter</th>
                      <th>Condition</th>
                      <th>Notes</th>
                    </tr>
                  </thead>
                  <tbody>
                    {dispatches.map((d) => (
                      <tr key={d.id}>
                        <td>
                          <Link to={`/app/bookings/${d.bookingId}`} className="text-navy underline">
                            {d.bookingId}
                          </Link>
                        </td>
                        <td className="whitespace-nowrap">{fmtDateTime(d.dispatchedAt)}</td>
                        <td>{d.startMeter}</td>
                        <td>{d.condition}</td>
                        <td className="text-[12.5px] text-slate">{d.notes || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Panel>

          <Panel title="Return history" icon={<Gauge size={17} />} bodyClassName="p-0">
            {returns.length === 0 ? (
              <p className="p-4 text-[13px] text-slate">No returns recorded for this machine.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="table-gov">
                  <thead>
                    <tr>
                      <th>Booking</th>
                      <th>Returned</th>
                      <th>End meter</th>
                      <th>Condition</th>
                      <th>Damage / missing</th>
                    </tr>
                  </thead>
                  <tbody>
                    {returns.map((r) => (
                      <tr key={r.id}>
                        <td>
                          <Link to={`/app/bookings/${r.bookingId}`} className="text-navy underline">
                            {r.bookingId}
                          </Link>
                        </td>
                        <td className="whitespace-nowrap">{fmtDateTime(r.returnedAt)}</td>
                        <td>{r.endMeter}</td>
                        <td>{r.condition.replace(/_/g, ' ')}</td>
                        <td className="text-[12.5px] text-slate">
                          {r.damageNotes || 'None'} {r.missingAccessories ? `· Missing: ${r.missingAccessories}` : ''}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Panel>

          <Panel title="Maintenance history" icon={<Wrench size={17} />} bodyClassName="p-0">
            {maintenance.length === 0 ? (
              <div className="p-4">
                <EmptyState
                  title="No maintenance records"
                  description="Services, repairs, breakdowns and inspections are recorded here and affect availability."
                  action={
                    <Link to={`/app/maintenance?machine=${machine.id}`} className="btn btn-outline btn-sm no-underline">
                      Add a maintenance record
                    </Link>
                  }
                />
              </div>
            ) : (
              <ul className="divide-y divide-[#EDF1F6]">
                {maintenance.map((m) => (
                  <li key={m.id} className="flex flex-wrap items-start justify-between gap-2 px-3 py-2">
                    <div>
                      <p className="text-[13px] font-semibold text-ink">
                        {m.type.replace(/_/g, ' ')} · {fmtDate(m.date)}
                        <Badge
                          className={`ml-1.5 ${
                            m.completed
                              ? 'border-[#CBD5E0] bg-[#EDF1F5] text-slate'
                              : 'border-[#EBC1C1] bg-[#FBEAEA] text-danger'
                          }`}
                        >
                          {m.completed ? 'Closed' : 'Open'}
                        </Badge>
                      </p>
                      <p className="text-[12.5px] text-slate">{m.description}</p>
                      <p className="text-[11.5px] text-slate">
                        Cost {currency(m.cost)} · Next service {m.nextServiceDate ? fmtDate(m.nextServiceDate) : '—'} · Logged by {m.createdBy}
                      </p>
                    </div>
                    {!m.completed && (
                      <Button
                        size="xs"
                        variant="outline"
                        onClick={() => {
                          setClosing(m.id);
                          setCloseCost(String(m.cost || ''));
                          setCloseNext(m.nextServiceDate ?? addDays(todayISO(), 90));
                        }}
                      >
                        Close record
                      </Button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>

        <div className="space-y-3">
          <Panel title="Current availability" icon={<Tractor size={17} />}>
            <div className="space-y-2">
              <div className="flex items-baseline justify-between">
                <span className="text-[12px] uppercase tracking-wide text-slate">Status</span>
                <MachineryStatusBadge status={machine.status} />
              </div>
              <InfoItem
                label="Current allocation"
                value={
                  currentBooking ? (
                    <Link to={`/app/bookings/${currentBooking.id}`} className="text-navy underline">
                      {currentBooking.id} — {currentBooking.farmerName}
                    </Link>
                  ) : (
                    'Not allocated right now'
                  )
                }
              />
              <InfoItem
                label="Next booking"
                value={
                  nextBooking ? (
                    <Link to={`/app/bookings/${nextBooking.id}`} className="text-navy underline">
                      {fmtDate(nextBooking.requiredDate)}, {fmtTime(nextBooking.startTime)}
                    </Link>
                  ) : (
                    'None scheduled'
                  )
                }
              />
              {machine.status === 'maintenance' && (
                <p className="border-l-4 border-danger bg-[#FDF5F5] px-2 py-1 text-[12.5px] text-[#8f2626]">
                  Withheld from scheduling until open maintenance records are closed.
                </p>
              )}
            </div>
          </Panel>

          <Panel title="Utilisation (30 days)" icon={<Gauge size={17} />}>
            <div className="mb-1 flex items-baseline justify-between">
              <span className="text-[12px] uppercase tracking-wide text-slate">Booked hours</span>
              <span className="text-[22px] font-bold text-navy">{hours30} h</span>
            </div>
            <ProgressBar value={utilisationPct} tone={utilisationPct > 70 ? 'amber' : 'green'} />
            <dl className="mt-2 grid grid-cols-2 gap-2 text-[12.5px]">
              <div className="border border-line bg-[#FAFBFD] px-2 py-1.5">
                <dt className="text-[11px] uppercase text-slate">Bookings</dt>
                <dd className="text-[16px] font-bold text-navy">{last30.length}</dd>
              </div>
              <div className="border border-line bg-[#FAFBFD] px-2 py-1.5">
                <dt className="text-[11px] uppercase text-slate">Revenue</dt>
                <dd className="text-[16px] font-bold text-navy">{currency(revenue30)}</dd>
              </div>
            </dl>
            <p className="mt-2 text-[11.5px] text-slate">
              Calculated from bookings in the last 30 days. Utilisation assumes an 8-hour working day.
            </p>
          </Panel>

          <Panel title="Maintenance alerts" icon={<AlertTriangle size={17} />}>
            {openRecords.length === 0 ? (
              <p className="text-[13px] text-slate">
                {machine.nextServiceDate
                  ? `Next service due ${fmtDate(machine.nextServiceDate)}.`
                  : 'No service date recorded.'}
              </p>
            ) : (
              <ul className="space-y-1.5">
                {openRecords.map((m) => (
                  <li key={m.id} className="border-l-4 border-warn bg-[#FFFAF0] px-2 py-1 text-[12.5px] text-[#6b4700]">
                    {m.type.replace(/_/g, ' ')}: {m.description}
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
      </div>

      <MachineryForm open={editOpen} machinery={machine} onClose={() => setEditOpen(false)} />

      <Modal
        open={Boolean(closing)}
        title="Close maintenance record"
        onClose={() => setClosing(null)}
        width="max-w-lg"
        footer={
          <>
            <Button variant="outline" onClick={() => setClosing(null)}>Cancel</Button>
            <Button onClick={closeRecord}>Close record</Button>
          </>
        }
      >
        <div className="space-y-3">
          <p className="text-[13px] text-slate">
            Closing the record returns the machine to availability only if no other open maintenance
            record exists and it is not marked inactive.
          </p>
          <Field label="Final cost (₹)" htmlFor="close-cost">
            <input id="close-cost" type="number" min={0} className="input" value={closeCost} onChange={(e) => setCloseCost(e.target.value)} />
          </Field>
          <Field label="Next service date" htmlFor="close-next">
            <input id="close-next" type="date" className="input" value={closeNext} onChange={(e) => setCloseNext(e.target.value)} />
          </Field>
        </div>
      </Modal>
    </div>
  );
}
