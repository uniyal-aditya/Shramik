import { useState } from 'react';
import { AlertTriangle, Save } from 'lucide-react';
import type { Machinery } from '../../types';
import { useApp } from '../../state/AppContext';
import { Button, Field, Modal } from '../../components/ui';
import { addDays, todayISO } from '../../utils/dates';

export function MachineryForm({
  open,
  machinery,
  onClose,
}: {
  open: boolean;
  machinery?: Machinery;
  onClose: () => void;
}) {
  const { db, chc, addMachinery, updateMachinery, pushToast } = useApp();
  const [form, setForm] = useState({
    name: machinery?.name ?? '',
    categoryId: machinery?.categoryId ?? 'tractor',
    brand: machinery?.brand ?? '',
    model: machinery?.model ?? '',
    assetId: machinery?.assetId ?? '',
    registrationNo: machinery?.registrationNo ?? '',
    purchaseYear: machinery?.purchaseYear ?? new Date().getFullYear(),
    ownerName: machinery?.ownerName ?? 'CHC',
    condition: machinery?.condition ?? ('good' as Machinery['condition']),
    status: machinery?.status ?? ('available' as Machinery['status']),
    hourMeter: machinery?.hourMeter ?? 0,
    nextServiceDate: machinery?.nextServiceDate ?? addDays(todayISO(), 30),
    notes: machinery?.notes ?? '',
    /* Marketplace listing — the rate card a locked quote is computed from. */
    photoUrl: machinery?.photoUrl ?? '',
    ratePerAcre: machinery?.ratePerAcre ?? '',
    operatorPerAcre: machinery?.operatorPerAcre ?? '',
    fuelPerAcre: machinery?.fuelPerAcre ?? '',
    transportFlat: machinery?.transportFlat ?? '',
    operatorIncluded: machinery?.operatorIncluded ?? false,
    fuelIncluded: machinery?.fuelIncluded ?? false,
    transportAvailable: machinery?.transportAvailable ?? true,
    serviceDistricts: (machinery?.serviceDistricts ?? []).join(', '),
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);

  if (!chc) return null;

  const set = (key: keyof typeof form, value: string | number | boolean) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  const money = (value: string | number) => {
    const n = Number(value);
    return Number.isFinite(n) && n > 0 ? n : undefined;
  };

  const onSubmit = () => {
    const next: Record<string, string> = {};
    if (!form.name.trim()) next.name = 'Enter the machine name.';
    if (!form.assetId.trim()) next.assetId = 'Asset / registration number is required.';
    if (!form.brand.trim()) next.brand = 'Enter the manufacturer.';
    if (!(form.purchaseYear >= 1950 && form.purchaseYear <= new Date().getFullYear() + 1)) {
      next.purchaseYear = 'Enter a valid purchase year.';
    }
    if (form.hourMeter < 0) next.hourMeter = 'Hour meter cannot be negative.';
    setErrors(next);
    if (Object.keys(next).length > 0) {
      setFormError('Please correct the highlighted fields.');
      return;
    }
    setFormError(null);

    const payload = {
      name: form.name.trim(),
      categoryId: form.categoryId,
      brand: form.brand.trim(),
      model: form.model.trim(),
      assetId: form.assetId.trim(),
      registrationNo: form.registrationNo.trim() || undefined,
      purchaseYear: Number(form.purchaseYear),
      ownerName: form.ownerName.trim() || 'CHC',
      condition: form.condition,
      status: form.status === 'inactive' ? 'inactive' : 'available',
      hourMeter: Number(form.hourMeter),
      nextServiceDate: form.nextServiceDate || undefined,
      notes: form.notes.trim() || undefined,
      photoUrl: form.photoUrl.trim() || undefined,
      ratePerAcre: money(form.ratePerAcre),
      operatorPerAcre: money(form.operatorPerAcre),
      fuelPerAcre: money(form.fuelPerAcre),
      transportFlat: Number(form.transportFlat) > 0 ? Number(form.transportFlat) : 0,
      operatorIncluded: Boolean(form.operatorIncluded),
      fuelIncluded: Boolean(form.fuelIncluded),
      transportAvailable: Boolean(form.transportAvailable),
      serviceDistricts: form.serviceDistricts
        .split(',')
        .map((d) => d.trim())
        .filter(Boolean),
    } as Omit<Machinery, 'id' | 'chcId' | 'createdAt'>;

    const result = machinery ? updateMachinery(machinery.id, payload) : addMachinery(payload);
    if (!result.ok) {
      setFormError(result.error ?? 'Unable to save the machinery record.');
      return;
    }
    pushToast(machinery ? 'Machinery updated.' : 'Machinery added to the inventory.', 'success');
    onClose();
  };

  return (
    <Modal
      open={open}
      title={machinery ? `Edit ${machinery.assetId}` : 'Add machinery'}
      onClose={onClose}
      width="max-w-3xl"
      footer={
        <>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={onSubmit} icon={<Save size={16} />}>
            {machinery ? 'Save changes' : 'Add machinery'}
          </Button>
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
          <Field label="Machine name" htmlFor="mach-name" error={errors.name} required>
            <input id="mach-name" className="input" value={form.name} onChange={(e) => set('name', e.target.value)} placeholder="e.g. Super Seeder" />
          </Field>
          <Field label="Category" htmlFor="mach-category" required>
            <select id="mach-category" className="input" value={form.categoryId} onChange={(e) => set('categoryId', e.target.value)}>
              {db.categories.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </Field>
          <Field label="Brand / manufacturer" htmlFor="mach-brand" error={errors.brand} required>
            <input id="mach-brand" className="input" value={form.brand} onChange={(e) => set('brand', e.target.value)} />
          </Field>
          <Field label="Model" htmlFor="mach-model">
            <input id="mach-model" className="input" value={form.model} onChange={(e) => set('model', e.target.value)} />
          </Field>
          <Field label="Registration / asset number" htmlFor="mach-asset" error={errors.assetId} hint="Shown throughout the register, e.g. SS-03." required>
            <input id="mach-asset" className="input" value={form.assetId} onChange={(e) => set('assetId', e.target.value)} />
          </Field>
          <Field label="Vehicle registration (optional)" htmlFor="mach-reg">
            <input id="mach-reg" className="input" value={form.registrationNo} onChange={(e) => set('registrationNo', e.target.value)} placeholder="UK07 1234" />
          </Field>
          <Field label="Purchase year" htmlFor="mach-year" error={errors.purchaseYear} required>
            <input id="mach-year" type="number" className="input" value={form.purchaseYear} onChange={(e) => set('purchaseYear', Number(e.target.value))} />
          </Field>
          <Field label="Machine owner" htmlFor="mach-owner" hint="CHC-owned or a named owner.">
            <input id="mach-owner" className="input" value={form.ownerName} onChange={(e) => set('ownerName', e.target.value)} />
          </Field>
          <Field label="Current condition" htmlFor="mach-condition" required>
            <select id="mach-condition" className="input" value={form.condition} onChange={(e) => set('condition', e.target.value)}>
              <option value="excellent">Excellent</option>
              <option value="good">Good</option>
              <option value="fair">Fair</option>
              <option value="poor">Poor</option>
            </select>
          </Field>
          <Field
            label="Operational availability"
            htmlFor="mach-status"
            hint="Reserved, dispatched and in-use are derived from bookings. Maintenance is set by open maintenance records."
          >
            <select
              id="mach-status"
              className="input"
              value={form.status === 'inactive' ? 'inactive' : 'available'}
              onChange={(e) => set('status', e.target.value)}
            >
              <option value="available">Available for bookings</option>
              <option value="inactive">Inactive / out of service</option>
            </select>
          </Field>
          <Field label="Hour meter / usage" htmlFor="mach-hours" error={errors.hourMeter}>
            <input id="mach-hours" type="number" min={0} className="input" value={form.hourMeter} onChange={(e) => set('hourMeter', Number(e.target.value))} />
          </Field>
          <Field label="Next service date" htmlFor="mach-service" hint="Used for maintenance alerts.">
            <input id="mach-service" type="date" className="input" value={form.nextServiceDate ?? ''} onChange={(e) => set('nextServiceDate', e.target.value)} />
          </Field>
        </div>
        <Field label="Notes" htmlFor="mach-notes">
          <textarea id="mach-notes" className="input min-h-[70px]" value={form.notes} onChange={(e) => set('notes', e.target.value)} />
        </Field>
        <fieldset className="border-t border-line pt-3">
          <legend className="text-[13.5px] font-semibold text-navy">Rental rate card</legend>
          <p className="hint mb-2">
            These are the only numbers a farmer's locked quote is computed from. Leave the rate
            empty and the machine is not offered on SHRAMIK.
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Rate per acre (₹)" htmlFor="mach-rate" hint="Machine / implement charge.">
              <input
                id="mach-rate"
                type="number"
                min={0}
                className="input"
                value={form.ratePerAcre}
                onChange={(e) => set('ratePerAcre', e.target.value)}
              />
            </Field>
            <Field label="Operator per acre (₹)" htmlFor="mach-oprate" hint="Ignored when the operator is included in the rate.">
              <input
                id="mach-oprate"
                type="number"
                min={0}
                className="input"
                value={form.operatorPerAcre}
                onChange={(e) => set('operatorPerAcre', e.target.value)}
              />
            </Field>
            <Field label="Diesel per acre (₹)" htmlFor="mach-fuel" hint="Ignored when fuel is included.">
              <input
                id="mach-fuel"
                type="number"
                min={0}
                className="input"
                value={form.fuelPerAcre}
                onChange={(e) => set('fuelPerAcre', e.target.value)}
              />
            </Field>
            <Field label="Transport (flat ₹)" htmlFor="mach-transport" hint="0 means transport is included.">
              <input
                id="mach-transport"
                type="number"
                min={0}
                className="input"
                value={form.transportFlat}
                onChange={(e) => set('transportFlat', e.target.value)}
              />
            </Field>
          </div>
          <div className="mt-2 flex flex-wrap gap-x-5 gap-y-2 text-[13.5px]">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={Boolean(form.operatorIncluded)}
                onChange={(e) => set('operatorIncluded', e.target.checked)}
              />
              Operator included in the rate
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={Boolean(form.fuelIncluded)}
                onChange={(e) => set('fuelIncluded', e.target.checked)}
              />
              Fuel included in the rate
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={Boolean(form.transportAvailable)}
                onChange={(e) => set('transportAvailable', e.target.checked)}
              />
              Transport available
            </label>
          </div>
          <div className="mt-3">
            <Field
              label="Service districts"
              htmlFor="mach-districts"
              hint="Comma separated. Empty uses the centre's own district. A machine is never offered outside these."
            >
              <input
                id="mach-districts"
                className="input"
                value={form.serviceDistricts}
                onChange={(e) => set('serviceDistricts', e.target.value)}
                placeholder="देहरादून, हरिद्वार"
              />
            </Field>
          </div>
          <div className="mt-3">
            <Field label="Machine photograph URL (optional)" htmlFor="mach-photo">
              <input
                id="mach-photo"
                className="input"
                value={form.photoUrl}
                onChange={(e) => set('photoUrl', e.target.value)}
                placeholder="/images/work/tillage.jpg"
              />
            </Field>
          </div>
        </fieldset>
      </div>
    </Modal>
  );
}
