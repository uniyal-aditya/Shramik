import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, Info, Save, Tractor } from 'lucide-react';
import type { Booking, BookingInput, BookingSource, PaymentStatus } from '../../types';
import { useApp } from '../../state/AppContext';
import { Button, Field, Panel } from '../../components/ui';
import {
  bookingInterval,
  checkAllocation,
  suggestAlternatives,
} from '../../services/scheduling';
import { sourceMeta } from '../shared/statusMeta';
import { addDays, fmtDate, fmtDateTime, fmtTime, todayISO } from '../../utils/dates';

const emptyForm = (): BookingInput => ({
  farmerName: '',
  mobile: '',
  village: '',
  address: '',
  categoryId: 'tractor',
  machineryId: '',
  landArea: 1,
  requiredDate: todayISO(),
  startTime: '09:00',
  durationHours: 4,
  needsOperator: false,
  needsTractor: false,
  notes: '',
  source: 'phone',
  operatorId: '',
  tractorId: '',
  rentalAmount: undefined,
  paymentStatus: 'unpaid',
});

export function bookingToInput(booking: Booking): BookingInput {
  return {
    farmerName: booking.farmerName,
    mobile: booking.mobile,
    village: booking.village,
    address: booking.address,
    categoryId: booking.categoryId,
    machineryId: booking.machineryId ?? '',
    landArea: booking.landArea,
    requiredDate: booking.requiredDate,
    startTime: booking.startTime,
    durationHours: booking.durationHours,
    needsOperator: booking.needsOperator,
    needsTractor: booking.needsTractor,
    notes: booking.notes,
    source: booking.source,
    operatorId: booking.operatorId ?? '',
    tractorId: booking.tractorId ?? '',
    rentalAmount: booking.rentalAmount,
    paymentStatus: booking.paymentStatus,
  };
}

export function BookingForm({
  booking,
  extraction,
  onSaved,
}: {
  booking?: Booking;
  extraction?: { fields: Partial<BookingInput>; key: number };
  onSaved: (id: string) => void;
}) {
  const { db, chc, saveBooking, pushToast, t } = useApp();
  const [form, setForm] = useState<BookingInput>(() =>
    booking ? bookingToInput(booking) : emptyForm(),
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!extraction) return;
    setForm((prev) => {
      const next = { ...prev, ...extraction.fields };
      if (extraction.fields.categoryId) next.machineryId = '';
      return next;
    });
    setErrors({});
    setFormError(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [extraction?.key]);

  const conflictState = useMemo(() => {
    if (!chc) return null;
    if (!form.machineryId && !form.operatorId && !form.tractorId) return null;
    const conflicts = checkAllocation(db, chc.id, {
      machineryId: form.machineryId || undefined,
      operatorId: form.needsOperator ? form.operatorId || undefined : undefined,
      tractorId: form.needsTractor ? form.tractorId || undefined : undefined,
      requiredDate: form.requiredDate,
      startTime: form.startTime,
      durationHours: form.durationHours,
      excludeBookingId: booking?.id,
    });
    const alternatives = conflicts.length
      ? suggestAlternatives(
          db,
          chc.id,
          {
            requiredDate: form.requiredDate,
            startTime: form.startTime,
            durationHours: form.durationHours,
            machineryId: form.machineryId || undefined,
          },
          form.categoryId,
        )
      : [];
    return { conflicts, alternatives };
  }, [db, chc, form, booking?.id]);

  if (!chc) return null;

  const machines = db.machinery.filter((m) => m.chcId === chc.id);
  const categoryMachines = machines.filter((m) => m.categoryId === form.categoryId);
  const tractors = machines.filter((m) => m.categoryId === 'tractor');
  const operators = db.operators.filter((o) => o.chcId === chc.id && o.active);

  const set = <K extends keyof BookingInput>(key: K, value: BookingInput[K]) => {
    setForm((prev) => {
      const next = { ...prev, [key]: value };
      if (key === 'categoryId') next.machineryId = '';
      if (key === 'needsOperator' && value === false) next.operatorId = '';
      if (key === 'needsTractor' && value === false) next.tractorId = '';
      return next;
    });
    setErrors((prev) => ({ ...prev, [key]: '' }));
  };

  const selectedMachine = machines.find((m) => m.id === form.machineryId);
  const nextBooking = selectedMachine
    ? db.bookings
        .filter(
          (b) =>
            b.chcId === chc.id &&
            b.machineryId === selectedMachine.id &&
            b.id !== booking?.id &&
            ['confirmed', 'scheduled', 'dispatched', 'in_progress'].includes(b.status),
        )
        .sort((a, b) => (a.requiredDate + a.startTime).localeCompare(b.requiredDate + b.startTime))[0]
    : undefined;

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const next: Record<string, string> = {};
    if (!form.farmerName.trim()) next.farmerName = t('form.err.name');
    if (!/^\d{10}$/.test(form.mobile.replace(/\D/g, ''))) {
      next.mobile = t('form.err.mobile');
    }
    if (!form.village.trim()) next.village = t('form.err.village');
    if (!(form.landArea > 0)) next.landArea = t('form.err.area');
    if (!form.requiredDate) next.requiredDate = t('form.err.date');
    if (!(form.durationHours > 0)) next.durationHours = t('form.err.duration');
    if (form.needsOperator && !form.operatorId) next.operatorId = t('form.err.operator');
    if (form.needsTractor && !form.tractorId) next.tractorId = t('form.err.tractor');
    setErrors(next);
    if (Object.keys(next).length > 0) {
      setFormError(t('form.err.summary'));
      return;
    }
    setBusy(true);
    setFormError(null);
    const result = saveBooking(form, booking?.id);
    setBusy(false);
    if (!result.ok) {
      setFormError(result.error ?? t('form.err.save'));
      pushToast(result.error ?? t('form.err.save'), 'error');
      return;
    }
    pushToast(
      booking
        ? `Booking ${booking.id} updated.`
        : `Booking ${result.id} recorded${navigator.onLine ? '' : ' offline as provisional'}.`,
      'success',
    );
    onSaved(result.id!);
  };

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-3 lg:grid-cols-[1.7fr_1fr] lg:items-start">
      <div className="space-y-3">
        {formError && (
          <div role="alert" className="flex items-start gap-2 border border-[#EBC1C1] bg-[#FDF3F3] px-3 py-2 text-[13.5px] text-[#8f2626]">
            <AlertTriangle size={17} className="mt-0.5 shrink-0" />
            <p>{formError}</p>
          </div>
        )}

        <Panel title={t('form.requestDetails')} icon={<Info size={17} />}>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <Field label={t('form.source')} htmlFor="bf-source" required>
              <select
                id="bf-source"
                className="input"
                value={form.source}
                onChange={(e) => set('source', e.target.value as BookingSource)}
              >
                {Object.keys(sourceMeta).map((value) => (
                  <option key={value} value={value}>
                    {t(`form.source.${value}`)}
                  </option>
                ))}
              </select>
            </Field>
            <Field label={t('form.requiredDate')} htmlFor="bf-date" error={errors.requiredDate} required>
              <input
                id="bf-date"
                type="date"
                className="input"
                value={form.requiredDate}
                min={booking ? undefined : addDays(todayISO(), -30)}
                onChange={(e) => set('requiredDate', e.target.value)}
              />
            </Field>
            <Field label={t('form.startTime')} htmlFor="bf-time" required>
              <input
                id="bf-time"
                type="time"
                className="input"
                value={form.startTime}
                onChange={(e) => set('startTime', e.target.value)}
              />
            </Field>
            <Field label={t('form.duration')} htmlFor="bf-duration" error={errors.durationHours} required>
              <input
                id="bf-duration"
                type="number"
                min={1}
                max={24}
                step={0.5}
                className="input"
                value={form.durationHours || ''}
                onChange={(e) => set('durationHours', Number(e.target.value))}
              />
            </Field>
            <Field label={t('form.landArea')} htmlFor="bf-area" error={errors.landArea} required>
              <input
                id="bf-area"
                type="number"
                min={0.1}
                step={0.1}
                className="input"
                value={form.landArea || ''}
                onChange={(e) => set('landArea', Number(e.target.value))}
              />
            </Field>
            <Field label={t('form.window')} htmlFor="bf-window" hint={t('form.windowHint')}>
              <input
                id="bf-window"
                className="input"
                value={`${fmtTime(form.startTime)} – ${fmtTime(
                  addHoursToTime(form.startTime, form.durationHours),
                )}`}
                readOnly
              />
            </Field>
          </div>
        </Panel>

        <Panel title={t('form.farmerDetails')} icon={<CheckCircle2 size={17} />}>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label={t('form.farmerName')} htmlFor="bf-name" error={errors.farmerName} required>
              <input
                id="bf-name"
                className="input"
                value={form.farmerName}
                onChange={(e) => set('farmerName', e.target.value)}
                autoComplete="off"
              />
            </Field>
            <Field label={t('form.mobile')} htmlFor="bf-mobile" error={errors.mobile} hint={t('form.mobileHint')} required>
              <input
                id="bf-mobile"
                className="input"
                inputMode="numeric"
                maxLength={10}
                value={form.mobile}
                onChange={(e) => set('mobile', e.target.value.replace(/\D/g, ''))}
              />
            </Field>
            <Field label={t('form.village')} htmlFor="bf-village" error={errors.village} required>
              <input
                id="bf-village"
                className="input"
                value={form.village}
                onChange={(e) => set('village', e.target.value)}
              />
            </Field>
            <Field label={t('form.address')} htmlFor="bf-address">
              <input
                id="bf-address"
                className="input"
                value={form.address ?? ''}
                onChange={(e) => set('address', e.target.value)}
              />
            </Field>
          </div>
        </Panel>

        <Panel title={t('form.resources')} icon={<Tractor size={17} />}>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label={t('form.category')} htmlFor="bf-category" required>
              <select
                id="bf-category"
                className="input"
                value={form.categoryId}
                onChange={(e) => set('categoryId', e.target.value)}
              >
                {db.categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field
              label={t('form.machine')}
              htmlFor="bf-machinery"
              hint={t('form.machineHint')}
            >
              <select
                id="bf-machinery"
                className="input"
                value={form.machineryId ?? ''}
                onChange={(e) => set('machineryId', e.target.value)}
              >
                <option value="">{t('form.machineNone')}</option>
                {categoryMachines.map((m) => (
                  <option
                    key={m.id}
                    value={m.id}
                    disabled={m.status === 'inactive'}
                  >
                    {m.assetId} — {m.name} ({t(`status.machine.${m.status}`)})
                  </option>
                ))}
              </select>
            </Field>

            <label className="flex min-h-[44px] items-center gap-2 border border-line bg-[#FAFBFD] px-2.5 text-[13.5px]">
              <input
                type="checkbox"
                className="h-5 w-5"
                checked={form.needsOperator}
                onChange={(e) => set('needsOperator', e.target.checked)}
              />
              {t('form.operatorRequired')}
            </label>
            <Field label={t('form.operator')} htmlFor="bf-operator" error={errors.operatorId}>
              <select
                id="bf-operator"
                className="input"
                value={form.operatorId ?? ''}
                disabled={!form.needsOperator}
                onChange={(e) => set('operatorId', e.target.value)}
              >
                <option value="">{t('form.operatorNone')}</option>
                {operators.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.name} — {o.skills.join(', ')}
                  </option>
                ))}
              </select>
            </Field>

            <label className="flex min-h-[44px] items-center gap-2 border border-line bg-[#FAFBFD] px-2.5 text-[13.5px]">
              <input
                type="checkbox"
                className="h-5 w-5"
                checked={form.needsTractor}
                onChange={(e) => set('needsTractor', e.target.checked)}
              />
              {t('form.tractorRequired')}
            </label>
            <Field label={t('form.tractor')} htmlFor="bf-tractor" error={errors.tractorId}>
              <select
                id="bf-tractor"
                className="input"
                value={form.tractorId ?? ''}
                disabled={!form.needsTractor}
                onChange={(e) => set('tractorId', e.target.value)}
              >
                <option value="">{t('form.tractorNone')}</option>
                {tractors.map((m) => (
                  <option key={m.id} value={m.id} disabled={m.status === 'inactive' || m.status === 'maintenance'}>
                    {m.assetId} — {m.name} ({t(`status.machine.${m.status}`)})
                  </option>
                ))}
              </select>
            </Field>

            <Field label={t('form.notes')} htmlFor="bf-notes" className="sm:col-span-2">
              <textarea
                id="bf-notes"
                className="input min-h-[80px]"
                value={form.notes ?? ''}
                onChange={(e) => set('notes', e.target.value)}
                placeholder={t('form.notesPlaceholder')}
              />
            </Field>
          </div>
        </Panel>

        <Panel title={t('form.rental')} icon={<Info size={17} />}>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label={t('form.amount')} htmlFor="bf-amount" hint={t('form.amountHint')}>
              <input
                id="bf-amount"
                type="number"
                min={0}
                step={50}
                className="input"
                value={form.rentalAmount ?? ''}
                onChange={(e) =>
                  set('rentalAmount', e.target.value === '' ? undefined : Number(e.target.value))
                }
              />
            </Field>
            <Field label={t('form.payment')} htmlFor="bf-payment">
              <select
                id="bf-payment"
                className="input"
                value={form.paymentStatus ?? 'unpaid'}
                onChange={(e) => set('paymentStatus', e.target.value as PaymentStatus)}
              >
                <option value="unpaid">{t('form.payment.unpaid')}</option>
                <option value="partial">{t('form.payment.partial')}</option>
                <option value="paid">{t('form.payment.paid')}</option>
              </select>
            </Field>
          </div>
        </Panel>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <Link to={booking ? `/app/bookings/${booking.id}` : '/app/bookings'} className="btn btn-outline no-underline">
            {t('common.cancel')}
          </Link>
          <Button type="submit" loading={busy} icon={<Save size={16} />}>
            {booking ? t('form.saveChanges') : t('form.save')}
          </Button>
        </div>
      </div>

      <div className="space-y-3 lg:sticky lg:top-3">
        <Panel title={t('form.availability')} icon={<Tractor size={17} />}>
          {!form.machineryId && !form.operatorId && !form.tractorId ? (
            <p className="text-[13px] text-slate">{t('form.checkPrompt')}</p>
          ) : conflictState && conflictState.conflicts.length > 0 ? (
            <div className="space-y-2">
              <p className="flex items-center gap-1.5 text-[13.5px] font-semibold text-danger">
                <AlertTriangle size={16} /> {t('form.conflict')}
              </p>
              <ul className="space-y-1.5">
                {conflictState.conflicts.map((c, i) => (
                  <li key={i} className="border-l-4 border-danger bg-[#FDF5F5] px-2 py-1 text-[12.5px] text-[#8f2626]">
                    {c.message}
                  </li>
                ))}
              </ul>
              {conflictState.alternatives.length > 0 && (
                <div className="border border-line bg-[#FAFBFD] p-2">
                  <p className="text-[12.5px] font-semibold text-navy">{t('form.alternatives')}</p>
                  <ul className="mt-1 space-y-1">
                    {conflictState.alternatives.map((m) => (
                      <li key={m.id} className="flex items-center justify-between gap-2 text-[12.5px]">
                        <span>
                          {m.assetId} · {m.name}
                        </span>
                        <button
                          type="button"
                          className="btn btn-outline btn-xs"
                          onClick={() => set('machineryId', m.id)}
                        >
                          {t('form.use')}
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          ) : (
            <p className="flex items-start gap-1.5 text-[13.5px] text-green">
              <CheckCircle2 size={16} className="mt-0.5 shrink-0" />
              {t('form.noConflict')}
            </p>
          )}

          {selectedMachine && (
            <div className="mt-2 border-t border-line pt-2 text-[12.5px] text-slate">
              <p className="font-semibold text-ink">
                {selectedMachine.assetId} · {selectedMachine.name}
              </p>
              <p>
                {t('form.machineStatus')}: {t(`status.machine.${selectedMachine.status}`)} ·{' '}
                {t('form.condition')} {selectedMachine.condition}
              </p>
              <p>
                {t('form.nextBooking')}:{' '}
                {nextBooking
                  ? `${fmtDate(nextBooking.requiredDate)} ${fmtTime(nextBooking.startTime)} (${nextBooking.id})`
                  : t('form.none')}
              </p>
            </div>
          )}
        </Panel>

        <div className="panel p-3 text-[12.5px] text-slate">
          <p className="mb-1 font-semibold text-navy">{t('form.guidance')}</p>
          <p>{t('form.guidance1')}</p>
          <p className="mt-1.5">{t('form.guidance2')}</p>
        </div>

        {form.machineryId && conflictState && conflictState.conflicts.length === 0 && (
          <div className="panel p-3 text-[12px] text-slate">
            <p className="font-semibold text-ink">{t('form.windowChecked')}</p>
            {fmtDateTime(new Date(bookingInterval({
              requiredDate: form.requiredDate,
              startTime: form.startTime,
              durationHours: form.durationHours,
            }).start).toISOString())}
          </div>
        )}
      </div>
    </form>
  );
}

function addHoursToTime(time: string, hours: number): string {
  const [h, m] = time.split(':').map(Number);
  const total = (h || 0) * 60 + (m || 0) + Math.round(hours * 60);
  const hh = Math.floor(total / 60) % 24;
  const mm = total % 60;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}
