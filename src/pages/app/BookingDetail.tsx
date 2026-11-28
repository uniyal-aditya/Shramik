import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  CalendarClock,
  CheckCircle2,
  CircleSlash,
  ClipboardList,
  Edit3,
  MessageSquarePlus,
  PlayCircle,
  Save,
  Truck,
  Undo2,
  UserCog,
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
} from '../../components/ui';
import { BookingStatusBadge, PaymentBadge, ProvisionalBadge } from '../../components/StatusBadge';
import { DispatchDialog, ReturnDialog } from '../../features/bookings/BookingFlowModals';
import {
  bookingEndTime,
  checkAllocation,
  isOverdueReturn,
  suggestAlternatives,
} from '../../services/scheduling';
import { sourceMeta, bookingStatusMeta } from '../../features/shared/statusMeta';
import { currency, fmtDate, fmtDateTime, fmtTime } from '../../utils/dates';
import type { BookingStatus } from '../../types';

const flow: BookingStatus[] = [
  'new',
  'awaiting_confirmation',
  'confirmed',
  'scheduled',
  'dispatched',
  'in_progress',
  'returned',
];

export default function BookingDetail() {
  const { id } = useParams();
  const { db, chc, transitionBooking, assignResources, addBookingNote, setPayment, pushToast, t } =
    useApp();
  const navigate = useNavigate();

  const booking = db.bookings.find((b) => b.id === id && b.chcId === chc?.id);
  const [dispatchOpen, setDispatchOpen] = useState(false);
  const [returnOpen, setReturnOpen] = useState(false);
  const [assignOpen, setAssignOpen] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [note, setNote] = useState('');
  const [paymentAmount, setPaymentAmount] = useState<string>(
    booking?.rentalAmount != null ? String(booking.rentalAmount) : '',
  );
  const [paymentStatus, setPaymentStatus] = useState(booking?.paymentStatus ?? 'unpaid');
  const [assignSelection, setAssignSelection] = useState({
    machineryId: booking?.machineryId ?? '',
    operatorId: booking?.operatorId ?? '',
    tractorId: booking?.tractorId ?? '',
  });
  const [actionError, setActionError] = useState<string | null>(null);

  if (!chc) return null;
  if (!booking) {
    return (
      <div className="space-y-3">
        <PageHeader title="Booking not found" description="This booking does not belong to your centre." />
        <Link to="/app/bookings" className="btn btn-outline no-underline">
          <ArrowLeft size={16} /> Back to the register
        </Link>
      </div>
    );
  }

  const machine = db.machinery.find((m) => m.id === booking.machineryId);
  const operator = db.operators.find((o) => o.id === booking.operatorId);
  const tractor = db.machinery.find((m) => m.id === booking.tractorId);
  const category = db.categories.find((c) => c.id === booking.categoryId);
  const dispatches = db.dispatches.filter((d) => d.bookingId === booking.id);
  const returnRecord = db.returns.find((r) => r.bookingId === booking.id);
  const maintenance = db.maintenance.filter((m) => m.machineryId === booking.machineryId);
  const machines = db.machinery.filter((m) => m.chcId === chc.id);
  const categoryMachines = machines.filter((m) => m.categoryId === booking.categoryId);
  const operators = db.operators.filter((o) => o.chcId === chc.id && o.active);
  const tractors = machines.filter((m) => m.categoryId === 'tractor');
  const disabled = booking.status === 'cancelled' || booking.status === 'returned';

  const currentIndex = flow.indexOf(booking.status);

  const assignConflicts = assignSelection.machineryId
    ? checkAllocation(db, chc.id, {
        machineryId: assignSelection.machineryId || undefined,
        operatorId: assignSelection.operatorId || undefined,
        tractorId: assignSelection.tractorId || undefined,
        requiredDate: booking.requiredDate,
        startTime: booking.startTime,
        durationHours: booking.durationHours,
        excludeBookingId: booking.id,
      })
    : [];
  const alternatives = assignConflicts.length
    ? suggestAlternatives(
        db,
        chc.id,
        {
          requiredDate: booking.requiredDate,
          startTime: booking.startTime,
          durationHours: booking.durationHours,
          machineryId: assignSelection.machineryId || undefined,
        },
        booking.categoryId,
      )
    : [];

  const doTransition = (to: BookingStatus, confirmText?: string) => {
    if (confirmText && !window.confirm(confirmText)) return;
    const result = transitionBooking(booking.id, to, undefined);
    if (!result.ok) {
      setActionError(result.error ?? 'Action not allowed.');
      pushToast(result.error ?? 'Action not allowed.', 'error');
      return;
    }
    setActionError(null);
    pushToast(`Booking marked ${to.replace(/_/g, ' ')}.`, 'success');
  };

  const saveAssignment = () => {
    if (!assignSelection.machineryId) {
      setActionError('Choose a machine to assign.');
      return;
    }
    const result = assignResources(booking.id, {
      machineryId: assignSelection.machineryId,
      operatorId: assignSelection.operatorId || undefined,
      tractorId: assignSelection.tractorId || undefined,
    });
    if (!result.ok) {
      setActionError(result.error ?? 'Unable to assign these resources.');
      return;
    }
    setActionError(null);
    setAssignOpen(false);
    pushToast('Resources assigned and the booking confirmed.', 'success');
  };

  const savePayment = () => {
    setPayment(
      booking.id,
      paymentStatus as typeof booking.paymentStatus,
      paymentAmount === '' ? undefined : Number(paymentAmount),
    );
    pushToast('Rental record updated.', 'success');
  };

  return (
    <div className="space-y-3">
      <PageHeader
        eyebrow={`${chc.name} · ${booking.id}`}
        title={`${booking.farmerName} — ${category?.name ?? 'Machinery'}`}
        description={`${fmtDate(booking.requiredDate)} · ${fmtTime(booking.startTime)} to ${fmtTime(
          bookingEndTime(booking),
        )} · ${booking.village}`}
        actions={
          <>
            <Link to="/app/bookings" className="btn btn-outline btn-sm no-underline">
              <ArrowLeft size={15} /> Register
            </Link>
            {!disabled && (
              <Link to={`/app/bookings/${booking.id}/edit`} className="btn btn-outline btn-sm no-underline">
                <Edit3 size={15} /> {t('common.edit')}
              </Link>
            )}
            {!disabled && (
              <Button variant="outline" size="sm" icon={<UserCog size={15} />} onClick={() => setAssignOpen(true)}>
                {booking.machineryId ? 'Reassign' : 'Assign machinery'}
              </Button>
            )}
            {(booking.status === 'new' || booking.status === 'awaiting_confirmation') && (
              <Button
                variant="primary"
                size="sm"
                icon={<CheckCircle2 size={15} />}
                onClick={() => doTransition('confirmed')}
              >
                Confirm booking
              </Button>
            )}
            {booking.status === 'confirmed' && (
              <Button
                variant="navy"
                size="sm"
                icon={<CalendarClock size={15} />}
                onClick={() => doTransition('scheduled', 'Mark this booking as scheduled?')}
              >
                Mark scheduled
              </Button>
            )}
            {(booking.status === 'confirmed' || booking.status === 'scheduled') && (
              <Button size="sm" icon={<Truck size={15} />} onClick={() => setDispatchOpen(true)}>
                Dispatch
              </Button>
            )}
            {booking.status === 'dispatched' && (
              <Button
                variant="outline"
                size="sm"
                icon={<PlayCircle size={15} />}
                onClick={() => doTransition('in_progress')}
              >
                Mark in progress
              </Button>
            )}
            {(booking.status === 'dispatched' || booking.status === 'in_progress') && (
              <Button size="sm" icon={<Undo2 size={15} />} onClick={() => setReturnOpen(true)}>
                Record return
              </Button>
            )}
            {!disabled && (
              <Button variant="danger" size="sm" icon={<CircleSlash size={15} />} onClick={() => setCancelOpen(true)}>
                Cancel
              </Button>
            )}
          </>
        }
      />

      {actionError && (
        <div role="alert" className="flex items-start gap-2 border border-[#EBC1C1] bg-[#FDF3F3] px-3 py-2 text-[13.5px] text-[#8f2626]">
          <AlertTriangle size={17} className="mt-0.5 shrink-0" />
          <p className="flex-1">{actionError}</p>
          <button type="button" onClick={() => setActionError(null)} className="font-semibold underline">
            Dismiss
          </button>
        </div>
      )}

      {booking.provisional && (
        <div className="notice-box">
          <AlertTriangle size={17} className="mt-0.5 shrink-0 text-[#8a5400]" />
          <div>
            <p className="font-semibold text-[#6b4700]">This booking is provisional</p>
            <p className="text-[12.5px] text-[#6b4700]">
              It was recorded while this device was offline and has not been verified against the
              centre register. Treat the allocation as provisional until verification succeeds.
              <Link to="/app/settings#offline" className="ml-1 font-semibold underline">
                Check offline changes
              </Link>
            </p>
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <BookingStatusBadge status={booking.status} />
        <ProvisionalBadge booking={booking} />
        <Badge className="border-line bg-white text-slate">
          Source: {sourceMeta[booking.source]?.label ?? booking.source}
        </Badge>
        {isOverdueReturn(booking) && (
          <Badge className="border-[#EBC1C1] bg-[#FBEAEA] text-danger">
            Return overdue — expected {fmtDateTime(new Date(`${booking.requiredDate}T${bookingEndTime(booking)}`).toISOString())}
          </Badge>
        )}
        {booking.rentalAmount != null && <PaymentBadge status={booking.paymentStatus} />}
      </div>

      <Panel title="Booking progress" icon={<ClipboardList size={17} />}>
        {booking.status === 'cancelled' ? (
          <p className="flex items-center gap-2 text-[13.5px] text-danger">
            <CircleSlash size={16} /> This booking was cancelled and holds no machinery time.
          </p>
        ) : (
          <ol className="grid grid-cols-2 gap-1.5 sm:grid-cols-4 lg:grid-cols-7">
            {flow.map((status, index) => {
              const reached = currentIndex >= index;
              return (
                <li
                  key={status}
                  className={`border px-2 py-1.5 text-[11.5px] font-semibold ${
                    reached
                      ? 'border-[#B3D3BD] bg-[#EAF4EC] text-[#1a5c33]'
                      : 'border-line bg-[#F7F9FC] text-slate'
                  }`}
                  aria-current={index === currentIndex ? 'step' : undefined}
                >
                  <span className="block text-[10.5px] uppercase tracking-wide opacity-70">Step {index + 1}</span>
                  {bookingStatusMeta[status].label}
                </li>
              );
            })}
          </ol>
        )}
      </Panel>

      <div className="grid gap-3 lg:grid-cols-[1.5fr_1fr] lg:items-start">
        <div className="space-y-3">
          <div className="grid gap-3 md:grid-cols-2">
            <Panel title="Farmer / customer" icon={<ClipboardList size={17} />}>
              <div className="space-y-3">
                <InfoItem label="Name" value={booking.farmerName} />
                <InfoItem
                  label="Mobile"
                  value={<a href={`tel:${booking.mobile}`} className="text-navy underline">{booking.mobile}</a>}
                />
                <InfoItem label="Village" value={booking.village} />
                <InfoItem label="Location / address" value={booking.address || '—'} />
              </div>
            </Panel>
            <Panel title="Request details" icon={<ClipboardList size={17} />}>
              <div className="space-y-3">
                <InfoItem label="Machinery type" value={category?.name} />
                <InfoItem label="Land area" value={`${booking.landArea} acres`} />
                <InfoItem
                  label="Window"
                  value={`${fmtDate(booking.requiredDate)}, ${fmtTime(booking.startTime)}–${fmtTime(
                    bookingEndTime(booking),
                  )} (${booking.durationHours}h)`}
                />
                <InfoItem
                  label="Operator / tractor required"
                  value={`${booking.needsOperator ? 'Operator' : 'No operator'} · ${
                    booking.needsTractor ? 'Tractor' : 'No tractor'
                  }`}
                />
                <InfoItem label="Notes" value={booking.notes || '—'} />
              </div>
            </Panel>
          </div>

          <Panel title="Allocation" icon={<UserCog size={17} />}>
            <div className="meta-grid">
              <InfoItem
                label="Assigned machinery"
                value={
                  machine ? (
                    <Link to={`/app/machinery/${machine.id}`} className="text-navy underline">
                      {machine.assetId} — {machine.name}
                    </Link>
                  ) : (
                    'Not assigned'
                  )
                }
              />
              <InfoItem label="Operator" value={operator?.name ?? 'Not assigned'} />
              <InfoItem
                label="Tractor / vehicle"
                value={tractor ? `${tractor.assetId} — ${tractor.name}` : 'Not required'}
              />
              <InfoItem label="Machinery status" value={machine?.status.replace(/_/g, ' ') ?? '—'} />
              <InfoItem label="Created" value={fmtDateTime(booking.createdAt)} />
              <InfoItem label="Last updated" value={fmtDateTime(booking.updatedAt)} />
            </div>
            {!machine && !disabled && (
              <p className="mt-2 border-t border-line pt-2 text-[12.5px] text-slate">
                No machine is held for this request. Choose “Assign machinery” to run the availability
                check and confirm the allocation.
              </p>
            )}
          </Panel>

          <Panel title="Dispatch & return records" icon={<Truck size={17} />}>
            {dispatches.length === 0 && !returnRecord ? (
              <EmptyState
                title="No dispatch recorded"
                description="Dispatch and return events appear here once the machine leaves the centre."
              />
            ) : (
              <div className="space-y-3">
                {dispatches.map((d) => (
                  <div key={d.id} className="border-l-4 border-[#14536E] bg-[#F3F8FB] px-2.5 py-1.5">
                    <p className="text-[13px] font-semibold text-navy">Dispatched {fmtDateTime(d.dispatchedAt)}</p>
                    <p className="text-[12.5px] text-slate">
                      Start meter {d.startMeter} · Condition: {d.condition}
                      {d.notes ? ` · ${d.notes}` : ''}
                    </p>
                  </div>
                ))}
                {returnRecord && (
                  <div className="border-l-4 border-[#2C8552] bg-[#F2F8F4] px-2.5 py-1.5">
                    <p className="text-[13px] font-semibold text-[#1a5c33]">
                      Returned {fmtDateTime(returnRecord.returnedAt)}
                    </p>
                    <p className="text-[12.5px] text-slate">
                      End meter {returnRecord.endMeter} · Condition: {returnRecord.condition.replace(/_/g, ' ')}
                    </p>
                    {returnRecord.damageNotes && (
                      <p className="text-[12.5px] text-[#8f2626]">Damage: {returnRecord.damageNotes}</p>
                    )}
                    <p className="text-[12.5px] text-slate">
                      Missing accessories: {returnRecord.missingAccessories || 'None reported'} · Fuel:{' '}
                      {returnRecord.fuelLevel || 'Not recorded'}
                    </p>
                  </div>
                )}
              </div>
            )}
            {maintenance.length > 0 && (
              <p className="mt-2 border-t border-line pt-2 text-[12.5px] text-slate">
                {maintenance.filter((m) => !m.completed).length} open maintenance record(s) for this
                machine.{' '}
                <Link to={`/app/machinery/${maintenance[0].machineryId}`} className="text-navy underline">
                  View machinery history
                </Link>
              </p>
            )}
          </Panel>

          <Panel title="Status timeline" icon={<CalendarClock size={17} />}>
            <ol className="space-y-2">
              {[...booking.timeline].reverse().map((entry, index) => (
                <li key={`${entry.at}-${index}`} className="flex gap-2 border-b border-[#EDF1F6] pb-1.5 last:border-0">
                  <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-navy" aria-hidden="true" />
                  <div>
                    <p className="text-[13px] font-semibold text-ink">
                      {entry.status === 'note'
                        ? 'Note'
                        : entry.status === 'assigned'
                          ? 'Resources assigned'
                          : entry.status === 'rescheduled'
                            ? 'Rescheduled'
                            : bookingStatusMeta[entry.status]?.label ?? entry.status}
                      <span className="ml-2 text-[11.5px] font-normal text-slate">{fmtDateTime(entry.at)}</span>
                    </p>
                    {entry.note && <p className="text-[12.5px] text-slate">{entry.note}</p>}
                    <p className="text-[11px] text-slate/80">by {entry.by}</p>
                  </div>
                </li>
              ))}
            </ol>
            {!disabled && (
              <div className="mt-2 border-t border-line pt-2">
                <label htmlFor="booking-note" className="label">Add an operational note</label>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <input
                    id="booking-note"
                    className="input"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="e.g. Farmer requested a later start"
                  />
                  <Button
                    variant="outline"
                    icon={<MessageSquarePlus size={16} />}
                    onClick={() => {
                      if (!note.trim()) return;
                      addBookingNote(booking.id, note);
                      setNote('');
                      pushToast('Note added to the booking.', 'success');
                    }}
                  >
                    Add note
                  </Button>
                </div>
              </div>
            )}
          </Panel>
        </div>

        <div className="space-y-3">
          <Panel title="Rental record" icon={<Save size={17} />}>
            <div className="space-y-2">
              <div className="flex items-baseline justify-between">
                <span className="text-[12px] uppercase tracking-wide text-slate">Recorded amount</span>
                <span className="text-[22px] font-bold text-navy">
                  {booking.rentalAmount != null ? currency(booking.rentalAmount) : 'Not recorded'}
                </span>
              </div>
              <PaymentBadge status={booking.paymentStatus} />
              {!disabled && (
                <div className="mt-2 space-y-2 border-t border-line pt-2">
                  <Field label="Amount (₹)" htmlFor="payment-amount">
                    <input
                      id="payment-amount"
                      type="number"
                      min={0}
                      className="input"
                      value={paymentAmount}
                      onChange={(e) => setPaymentAmount(e.target.value)}
                    />
                  </Field>
                  <Field label="Payment status" htmlFor="payment-status">
                    <select
                      id="payment-status"
                      className="input"
                      value={paymentStatus}
                      onChange={(e) => setPaymentStatus(e.target.value as typeof paymentStatus)}
                    >
                      <option value="unpaid">Unpaid</option>
                      <option value="partial">Part paid</option>
                      <option value="paid">Paid</option>
                    </select>
                  </Field>
                  <Button variant="outline" size="sm" onClick={savePayment} className="w-full">
                    Save rental record
                  </Button>
                </div>
              )}
            </div>
          </Panel>

          <Panel title="Quick actions" icon={<PlayCircle size={17} />}>
            <div className="flex flex-col gap-2">
              <Link to="/app/schedule" className="btn btn-outline btn-sm no-underline">
                View in schedule
              </Link>
              <Link to="/app/dispatch" className="btn btn-outline btn-sm no-underline">
                Open dispatch board
              </Link>
              {machine && (
                <Link to={`/app/machinery/${machine.id}`} className="btn btn-outline btn-sm no-underline">
                  Machinery history
                </Link>
              )}
            </div>
            <p className="mt-2 text-[11.5px] text-slate">
              Available transitions: {booking.status.replace(/_/g, ' ')} → confirm, schedule, dispatch,
              return or cancel as permitted.
            </p>
          </Panel>
        </div>
      </div>

      <DispatchDialog booking={booking} open={dispatchOpen} onClose={() => setDispatchOpen(false)} />
      <ReturnDialog booking={booking} open={returnOpen} onClose={() => setReturnOpen(false)} />

      <Modal
        open={assignOpen}
        title={`Allocate resources — ${booking.id}`}
        onClose={() => setAssignOpen(false)}
        footer={
          <>
            <Button variant="outline" onClick={() => setAssignOpen(false)}>Cancel</Button>
            <Button onClick={saveAssignment} icon={<UserCog size={16} />}>Assign & confirm</Button>
          </>
        }
      >
        <div className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Machinery" htmlFor="assign-machine" required>
              <select
                id="assign-machine"
                className="input"
                value={assignSelection.machineryId}
                onChange={(e) => setAssignSelection((s) => ({ ...s, machineryId: e.target.value }))}
              >
                <option value="">Select machine</option>
                {categoryMachines.map((m) => (
                  <option key={m.id} value={m.id} disabled={m.status === 'inactive'}>
                    {m.assetId} — {m.name} ({m.status.replace(/_/g, ' ')})
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Operator" htmlFor="assign-operator">
              <select
                id="assign-operator"
                className="input"
                value={assignSelection.operatorId}
                onChange={(e) => setAssignSelection((s) => ({ ...s, operatorId: e.target.value }))}
              >
                <option value="">No operator</option>
                {operators.map((o) => (
                  <option key={o.id} value={o.id}>{o.name}</option>
                ))}
              </select>
            </Field>
            <Field label="Tractor / vehicle (if required)" htmlFor="assign-tractor">
              <select
                id="assign-tractor"
                className="input"
                value={assignSelection.tractorId}
                onChange={(e) => setAssignSelection((s) => ({ ...s, tractorId: e.target.value }))}
              >
                <option value="">No tractor</option>
                {tractors.map((m) => (
                  <option key={m.id} value={m.id} disabled={m.status === 'inactive'}>
                    {m.assetId} — {m.name} ({m.status.replace(/_/g, ' ')})
                  </option>
                ))}
              </select>
            </Field>
            <div>
              <p className="meta-label">Requested window</p>
              <p className="text-[13.5px]">
                {fmtDate(booking.requiredDate)}, {fmtTime(booking.startTime)}–{fmtTime(bookingEndTime(booking))}
              </p>
            </div>
          </div>

          {assignSelection.machineryId && (
            <div>
              {assignConflicts.length === 0 ? (
                <p className="flex items-start gap-1.5 border border-[#B3D3BD] bg-[#F2F8F4] px-2.5 py-2 text-[13px] text-green">
                  <CheckCircle2 size={16} className="mt-0.5 shrink-0" /> No conflict for this allocation.
                </p>
              ) : (
                <div className="space-y-2">
                  <ul className="space-y-1">
                    {assignConflicts.map((c, i) => (
                      <li key={i} className="border-l-4 border-danger bg-[#FDF5F5] px-2 py-1 text-[12.5px] text-[#8f2626]">
                        {c.message}
                      </li>
                    ))}
                  </ul>
                  {alternatives.length > 0 && (
                    <div className="border border-line bg-[#FAFBFD] p-2">
                      <p className="text-[12.5px] font-semibold text-navy">Available alternatives</p>
                      <ul className="mt-1 space-y-1">
                        {alternatives.map((m) => (
                          <li key={m.id} className="flex items-center justify-between gap-2 text-[12.5px]">
                            <span>{m.assetId} — {m.name}</span>
                            <button
                              type="button"
                              className="btn btn-outline btn-xs"
                              onClick={() => setAssignSelection((s) => ({ ...s, machineryId: m.id }))}
                            >
                              Use
                            </button>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </Modal>

      <Modal
        open={cancelOpen}
        title={`Cancel ${booking.id}?`}
        onClose={() => setCancelOpen(false)}
        width="max-w-lg"
        footer={
          <>
            <Button variant="outline" onClick={() => setCancelOpen(false)}>Keep booking</Button>
            <Button
              variant="danger"
              onClick={() => {
                const result = transitionBooking(
                  booking.id,
                  'cancelled',
                  cancelReason.trim() || 'Cancelled by centre staff',
                );
                setCancelOpen(false);
                if (!result.ok) {
                  pushToast(result.error ?? 'Unable to cancel.', 'error');
                  return;
                }
                pushToast('Booking cancelled. Machinery time released.', 'info');
              }}
            >
              Cancel booking
            </Button>
          </>
        }
      >
        <p className="text-[13.5px] text-slate">
          Cancelling releases the machinery and operator time held by this booking. The record remains in
          the register with its history.
        </p>
        <Field label="Reason (optional)" htmlFor="cancel-reason" className="mt-2">
          <textarea
            id="cancel-reason"
            className="input min-h-[70px]"
            value={cancelReason}
            onChange={(e) => setCancelReason(e.target.value)}
          />
        </Field>
      </Modal>
    </div>
  );
}
