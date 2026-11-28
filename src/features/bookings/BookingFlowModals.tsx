import { useEffect, useState } from 'react';
import { AlertTriangle, Truck, Undo2 } from 'lucide-react';
import type { Booking } from '../../types';
import { useApp } from '../../state/AppContext';
import { Button, Field, Modal } from '../../components/ui';
import { fmtDateTime } from '../../utils/dates';

export function DispatchDialog({
  booking,
  open,
  onClose,
}: {
  booking: Booking | null;
  open: boolean;
  onClose: () => void;
}) {
  const { db, chc, dispatchBooking, pushToast } = useApp();
  const machine = db.machinery.find((m) => m.id === booking?.machineryId);
  const [startMeter, setStartMeter] = useState(0);
  const [condition, setCondition] = useState('Good working condition');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setStartMeter(machine?.hourMeter ?? 0);
      setCondition('Good working condition');
      setNotes('');
      setError(null);
    }
  }, [open, machine?.hourMeter]);

  if (!booking || !chc) return null;

  const onSubmit = () => {
    const result = dispatchBooking(booking.id, { startMeter, condition, notes: notes || undefined });
    if (!result.ok) {
      setError(result.error ?? 'Unable to dispatch this booking.');
      return;
    }
    pushToast(`Booking ${booking.id} dispatched.`, 'success');
    onClose();
  };

  return (
    <Modal
      open={open}
      title={`Dispatch ${booking.id}`}
      onClose={onClose}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={onSubmit} icon={<Truck size={16} />}>Confirm dispatch</Button>
        </>
      }
    >
      <div className="space-y-3">
        {error && (
          <p role="alert" className="flex items-start gap-2 border border-[#EBC1C1] bg-[#FDF3F3] px-2.5 py-2 text-[13px] text-[#8f2626]">
            <AlertTriangle size={16} className="mt-0.5 shrink-0" /> {error}
          </p>
        )}
        <dl className="meta-grid border border-line bg-[#FAFBFD] p-2.5">
          <div>
            <dt className="meta-label">Machinery</dt>
            <dd>{machine ? `${machine.assetId} — ${machine.name}` : 'Not assigned'}</dd>
          </div>
          <div>
            <dt className="meta-label">Farmer</dt>
            <dd>{booking.farmerName} · {booking.village}</dd>
          </div>
          <div>
            <dt className="meta-label">Window</dt>
            <dd>{fmtDateTime(new Date(`${booking.requiredDate}T${booking.startTime}`).toISOString())}</dd>
          </div>
        </dl>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Starting meter / hour reading" htmlFor="dispatch-meter" required>
            <input
              id="dispatch-meter"
              type="number"
              min={0}
              className="input"
              value={startMeter}
              onChange={(e) => setStartMeter(Number(e.target.value))}
            />
          </Field>
          <Field label="Dispatch condition" htmlFor="dispatch-condition" required>
            <input
              id="dispatch-condition"
              className="input"
              value={condition}
              onChange={(e) => setCondition(e.target.value)}
            />
          </Field>
        </div>
        <Field label="Notes" htmlFor="dispatch-notes">
          <textarea
            id="dispatch-notes"
            className="input min-h-[70px]"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Fuel level, accessories issued, instructions to the operator."
          />
        </Field>
        <p className="text-[11.5px] text-slate">
          Dispatch time is recorded as the current time. The machine is marked dispatched and the
          booking appears on the dispatch board.
        </p>
      </div>
    </Modal>
  );
}

export function ReturnDialog({
  booking,
  open,
  onClose,
}: {
  booking: Booking | null;
  open: boolean;
  onClose: () => void;
}) {
  const { db, recordReturn, pushToast } = useApp();
  const machine = db.machinery.find((m) => m.id === booking?.machineryId);
  const [endMeter, setEndMeter] = useState(0);
  const [condition, setCondition] = useState<'good' | 'minor_damage' | 'major_damage'>('good');
  const [damageNotes, setDamageNotes] = useState('');
  const [missing, setMissing] = useState('');
  const [fuel, setFuel] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setEndMeter(machine?.hourMeter ?? 0);
      setCondition('good');
      setDamageNotes('');
      setMissing('');
      setFuel('');
      setNotes('');
      setError(null);
    }
  }, [open, machine?.hourMeter]);

  if (!booking) return null;

  const onSubmit = () => {
    if (endMeter < (machine?.hourMeter ?? 0)) {
      setError('Ending meter cannot be lower than the recorded meter reading.');
      return;
    }
    if (condition !== 'good' && !damageNotes.trim()) {
      setError('Describe the damage so an inspection record is meaningful.');
      return;
    }
    const result = recordReturn(booking.id, {
      endMeter,
      condition,
      damageNotes: damageNotes || undefined,
      missingAccessories: missing || undefined,
      fuelLevel: fuel || undefined,
      notes: notes || undefined,
    });
    if (!result.ok) {
      setError(result.error ?? 'Unable to record this return.');
      return;
    }
    pushToast(`Return recorded for ${booking.id}.`, 'success');
    onClose();
  };

  return (
    <Modal
      open={open}
      title={`Record return — ${booking.id}`}
      onClose={onClose}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={onSubmit} icon={<Undo2 size={16} />}>Record return</Button>
        </>
      }
    >
      <div className="space-y-3">
        {error && (
          <p role="alert" className="flex items-start gap-2 border border-[#EBC1C1] bg-[#FDF3F3] px-2.5 py-2 text-[13px] text-[#8f2626]">
            <AlertTriangle size={16} className="mt-0.5 shrink-0" /> {error}
          </p>
        )}
        <p className="text-[13px] text-slate">
          {machine ? `${machine.assetId} — ${machine.name}` : 'Machinery'} · {booking.farmerName}
        </p>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Ending meter / hour reading" htmlFor="return-meter" required>
            <input
              id="return-meter"
              type="number"
              min={0}
              className="input"
              value={endMeter}
              onChange={(e) => setEndMeter(Number(e.target.value))}
            />
          </Field>
          <Field label="Equipment condition" htmlFor="return-condition" required>
            <select
              id="return-condition"
              className="input"
              value={condition}
              onChange={(e) => setCondition(e.target.value as typeof condition)}
            >
              <option value="good">Good — usable</option>
              <option value="minor_damage">Minor damage</option>
              <option value="major_damage">Major damage</option>
            </select>
          </Field>
          <Field label="Missing accessories" htmlFor="return-missing">
            <input
              id="return-missing"
              className="input"
              value={missing}
              onChange={(e) => setMissing(e.target.value)}
              placeholder="e.g. tool kit spanner"
            />
          </Field>
          <Field label="Fuel information" htmlFor="return-fuel">
            <input
              id="return-fuel"
              className="input"
              value={fuel}
              onChange={(e) => setFuel(e.target.value)}
              placeholder="e.g. half tank"
            />
          </Field>
        </div>
        {condition !== 'good' && (
          <Field label="Damage notes" htmlFor="return-damage" required hint="An open inspection record is created and the machine is withheld from availability.">
            <textarea
              id="return-damage"
              className="input min-h-[70px]"
              value={damageNotes}
              onChange={(e) => setDamageNotes(e.target.value)}
            />
          </Field>
        )}
        <Field label="Additional notes" htmlFor="return-notes">
          <textarea
            id="return-notes"
            className="input min-h-[60px]"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </Field>
        <p className="text-[11.5px] text-slate">
          A machine returned with damage is not made available. It stays in maintenance until the
          inspection record is closed.
        </p>
      </div>
    </Modal>
  );
}
