import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, CalendarDays, Plus, Save, UserCog, Users } from 'lucide-react';
import { useApp } from '../../state/AppContext';
import { Badge, Button, EmptyState, Field, Modal, PageHeader, Panel } from '../../components/ui';
import { BookingStatusBadge } from '../../components/StatusBadge';
import { bookingEndTime } from '../../services/scheduling';
import { fmtDateTime, fmtTime, todayISO } from '../../utils/dates';
import type { Operator } from '../../types';

const emptyOperator = () => ({
  name: '',
  mobile: '',
  role: 'Operator',
  skills: '',
  available: true,
  start: '08:00',
  end: '18:00',
  active: true,
  notes: '',
});

export default function Operators() {
  const { db, chc, addOperator, updateOperator, setOperatorActive, pushToast, t } = useApp();
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Operator | null>(null);
  const [form, setForm] = useState(emptyOperator());
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);

  const operators = useMemo(
    () => (chc ? db.operators.filter((o) => o.chcId === chc.id) : []),
    [db.operators, chc],
  );

  const todayBookings = useMemo(
    () =>
      chc
        ? db.bookings.filter(
            (b) =>
              b.chcId === chc.id &&
              b.requiredDate === todayISO() &&
              b.status !== 'cancelled' &&
              b.operatorId,
          )
        : [],
    [db.bookings, chc],
  );

  if (!chc) return null;

  const openForm = (operator?: Operator) => {
    if (operator) {
      setEditing(operator);
      setForm({
        name: operator.name,
        mobile: operator.mobile,
        role: operator.role,
        skills: operator.skills.join(', '),
        available: operator.available,
        start: operator.workingHours.start,
        end: operator.workingHours.end,
        active: operator.active,
        notes: operator.notes ?? '',
      });
    } else {
      setEditing(null);
      setForm(emptyOperator());
    }
    setErrors({});
    setFormError(null);
    setFormOpen(true);
  };

  const save = () => {
    const next: Record<string, string> = {};
    if (!form.name.trim()) next.name = 'Enter the operator name.';
    if (!/^\d{10}$/.test(form.mobile.replace(/\D/g, ''))) next.mobile = 'Enter a valid 10-digit mobile number.';
    if (form.start >= form.end) next.end = 'End time must be after the start time.';
    if (!form.skills.trim()) next.skills = 'List at least one machine skill.';
    setErrors(next);
    if (Object.keys(next).length > 0) {
      setFormError('Please correct the highlighted fields.');
      return;
    }
    const payload = {
      name: form.name.trim(),
      mobile: form.mobile.replace(/\D/g, ''),
      role: form.role,
      skills: form.skills.split(',').map((s) => s.trim()).filter(Boolean),
      available: form.available,
      workingHours: { start: form.start, end: form.end },
      active: form.active,
      notes: form.notes.trim() || undefined,
    };
    const result = editing ? updateOperator(editing.id, payload) : addOperator(payload);
    if (!result.ok) {
      setFormError(result.error ?? 'Unable to save the operator.');
      return;
    }
    setFormOpen(false);
    pushToast(editing ? 'Operator updated.' : 'Operator added.', 'success');
  };

  return (
    <div className="space-y-3">
      <PageHeader
        eyebrow={chc.name}
        title={t('operators.title')}
        description="Drivers and machine operators, their skills and working hours. Overlapping assignments are prevented by the scheduler."
        actions={
          <Button size="sm" icon={<Plus size={15} />} onClick={() => openForm()}>
            Add operator
          </Button>
        }
      />

      <div className="grid gap-3 lg:grid-cols-[1.4fr_1fr] lg:items-start">
        <Panel title={`${operators.length} operator(s)`} icon={<Users size={17} />} bodyClassName="p-0">
          {operators.length === 0 ? (
            <div className="p-4">
              <EmptyState
                title="No operators recorded"
                description="Add operators so machinery assignments can include a driver and avoid overlapping work."
                action={
                  <Button size="sm" icon={<Plus size={15} />} onClick={() => openForm()}>
                    Add operator
                  </Button>
                }
              />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="table-gov">
                <thead>
                  <tr>
                    <th>Operator</th>
                    <th>Skills</th>
                    <th>Working hours</th>
                    <th>Today</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {operators.map((o) => {
                    const today = todayBookings.filter((b) => b.operatorId === o.id);
                    return (
                      <tr key={o.id}>
                        <td>
                          <p className="font-semibold text-ink">{o.name}</p>
                          <p className="text-[11.5px] text-slate">{o.role} · {o.mobile}</p>
                          {o.notes && <p className="text-[11.5px] text-slate">{o.notes}</p>}
                        </td>
                        <td className="text-[12.5px]">{o.skills.join(', ') || '—'}</td>
                        <td className="whitespace-nowrap text-[12.5px]">
                          {fmtTime(o.workingHours.start)}–{fmtTime(o.workingHours.end)}
                        </td>
                        <td className="text-[12.5px]">
                          {today.length === 0 ? (
                            <span className="text-slate">Free</span>
                          ) : (
                            <ul className="space-y-0.5">
                              {today.map((b) => (
                                <li key={b.id}>
                                  <Link to={`/app/bookings/${b.id}`} className="text-navy underline">
                                    {fmtTime(b.startTime)}–{fmtTime(bookingEndTime(b))}
                                  </Link>
                                </li>
                              ))}
                            </ul>
                          )}
                        </td>
                        <td>
                          <div className="flex flex-col gap-1">
                            <Badge
                              className={
                                o.active
                                  ? 'border-[#B3D3BD] bg-[#E8F2EA] text-success'
                                  : 'border-[#CBD5E0] bg-[#EDF1F5] text-slate'
                              }
                            >
                              {o.active ? 'Active' : 'Inactive'}
                            </Badge>
                            {!o.available && (
                              <Badge className="border-[#F0CE93] bg-[#FFF4E0] text-[#8a5400]">On leave</Badge>
                            )}
                          </div>
                        </td>
                        <td>
                          <div className="flex flex-wrap gap-1">
                            <button type="button" className="btn btn-outline btn-xs" onClick={() => openForm(o)}>
                              Edit
                            </button>
                            <button
                              type="button"
                              className="btn btn-outline btn-xs"
                              onClick={() => setOperatorActive(o.id, !o.active)}
                            >
                              {o.active ? 'Deactivate' : 'Activate'}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Panel>

        <div className="space-y-3">
          <Panel title="Today's availability" icon={<CalendarDays size={17} />}>
            {operators.length === 0 ? (
              <p className="text-[13px] text-slate">Add operators to view availability.</p>
            ) : (
              <ul className="space-y-2">
                {operators
                  .filter((o) => o.active)
                  .map((o) => {
                    const today = todayBookings.filter((b) => b.operatorId === o.id);
                    return (
                      <li key={o.id} className="border border-line bg-[#FAFBFD] px-2 py-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[13px] font-semibold text-navy">{o.name}</span>
                          <Badge
                            className={
                              today.length > 0
                                ? 'border-[#B5D2E2] bg-[#E6F0F7] text-[#14536E]'
                                : 'border-[#B3D3BD] bg-[#E8F2EA] text-green'
                            }
                          >
                            {today.length > 0 ? `${today.length} assignment(s)` : 'Available'}
                          </Badge>
                        </div>
                        {today.length > 0 ? (
                          <ul className="mt-1 space-y-0.5 text-[11.5px] text-slate">
                            {today.map((b) => (
                              <li key={b.id}>
                                {fmtTime(b.startTime)}–{fmtTime(bookingEndTime(b))} · {b.farmerName} ·{' '}
                                <BookingStatusBadge status={b.status} />
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <p className="text-[11.5px] text-slate">
                            Free between {fmtTime(o.workingHours.start)} and {fmtTime(o.workingHours.end)}.
                          </p>
                        )}
                      </li>
                    );
                  })}
              </ul>
            )}
          </Panel>

          <div className="panel p-3 text-[12.5px] text-slate">
            <p className="mb-1 flex items-center gap-1.5 font-semibold text-navy">
              <AlertTriangle size={14} /> Scheduling rule
            </p>
            An operator cannot be assigned to two overlapping bookings, and allocations outside the
            recorded working hours are flagged. Availability is checked when machinery is assigned.
            <span className="mt-1 block text-[11px]">Last checked {fmtDateTime(new Date().toISOString())}</span>
          </div>
        </div>
      </div>

      <Modal
        open={formOpen}
        title={editing ? `Edit ${editing.name}` : 'Add operator'}
        onClose={() => setFormOpen(false)}
        width="max-w-2xl"
        footer={
          <>
            <Button variant="outline" onClick={() => setFormOpen(false)}>Cancel</Button>
            <Button onClick={save} icon={<Save size={16} />}>{editing ? 'Save changes' : 'Add operator'}</Button>
          </>
        }
      >
        <div className="space-y-3">
          {formError && (
            <p role="alert" className="flex items-start gap-2 border border-[#EBC1C1] bg-[#FDF3F3] px-2.5 py-2 text-[13px] text-[#8f2626]">
              <AlertTriangle size={16} className="mt-0.5 shrink-0" /> {formError}
            </p>
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Operator name" htmlFor="op-name" error={errors.name} required>
              <input id="op-name" className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </Field>
            <Field label="Mobile number" htmlFor="op-mobile" error={errors.mobile} required>
              <input
                id="op-mobile"
                className="input"
                inputMode="numeric"
                maxLength={10}
                value={form.mobile}
                onChange={(e) => setForm({ ...form, mobile: e.target.value.replace(/\D/g, '') })}
              />
            </Field>
            <Field label="Role" htmlFor="op-role">
              <input id="op-role" className="input" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })} />
            </Field>
            <Field label="Skills / machinery certified" htmlFor="op-skills" error={errors.skills} hint="Comma separated, e.g. Tractor, Rotavator." required>
              <input id="op-skills" className="input" value={form.skills} onChange={(e) => setForm({ ...form, skills: e.target.value })} />
            </Field>
            <Field label="Working hours start" htmlFor="op-start" required>
              <input id="op-start" type="time" className="input" value={form.start} onChange={(e) => setForm({ ...form, start: e.target.value })} />
            </Field>
            <Field label="Working hours end" htmlFor="op-end" error={errors.end} required>
              <input id="op-end" type="time" className="input" value={form.end} onChange={(e) => setForm({ ...form, end: e.target.value })} />
            </Field>
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            <label className="flex min-h-[44px] items-center gap-2 border border-line bg-[#FAFBFD] px-2.5 text-[13.5px]">
              <input
                type="checkbox"
                className="h-5 w-5"
                checked={form.available}
                onChange={(e) => setForm({ ...form, available: e.target.checked })}
              />
              Available for allocation
            </label>
            <label className="flex min-h-[44px] items-center gap-2 border border-line bg-[#FAFBFD] px-2.5 text-[13.5px]">
              <input
                type="checkbox"
                className="h-5 w-5"
                checked={form.active}
                onChange={(e) => setForm({ ...form, active: e.target.checked })}
              />
              Active staff member
            </label>
          </div>
          <Field label="Notes" htmlFor="op-notes">
            <textarea id="op-notes" className="input min-h-[60px]" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
          </Field>
          <p className="flex items-center gap-1.5 text-[11.5px] text-slate">
            <UserCog size={13} /> Operator records are used by the scheduling engine; availability and
            hours are enforced during allocation.
          </p>
        </div>
      </Modal>
    </div>
  );
}
