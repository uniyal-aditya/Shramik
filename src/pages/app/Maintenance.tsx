import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  Plus,
  Wrench,
} from 'lucide-react';
import { useApp } from '../../state/AppContext';
import { Badge, Button, EmptyState, Field, Modal, PageHeader, Panel } from '../../components/ui';
import { maintenanceAlerts } from '../../services/analytics';
import { currency, fmtDate, todayISO } from '../../utils/dates';
import type { MaintenanceRecord } from '../../types';

export default function Maintenance() {
  const { db, chc, addMaintenance, completeMaintenance, pushToast, t } = useApp();
  const [params] = useSearchParams();
  const machineParam = params.get('machine') ?? '';
  const [addOpen, setAddOpen] = useState(Boolean(machineParam));
  const [closing, setClosing] = useState<MaintenanceRecord | null>(null);
  const [closeCost, setCloseCost] = useState('');
  const [closeNext, setCloseNext] = useState('');
  const [filter, setFilter] = useState<'open' | 'closed' | 'all'>('open');
  const [machineFilter, setMachineFilter] = useState(machineParam || 'all');
  const [form, setForm] = useState({
    machineryId: machineParam,
    type: 'service' as MaintenanceRecord['type'],
    date: todayISO(),
    description: '',
    cost: '',
    nextServiceDate: '',
    completed: false,
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);

  const machines = useMemo(
    () => (chc ? db.machinery.filter((m) => m.chcId === chc.id) : []),
    [db.machinery, chc],
  );
  const records = useMemo(() => {
    if (!chc) return [];
    return db.maintenance
      .filter((m) => m.chcId === chc.id)
      .filter((m) => (filter === 'all' ? true : filter === 'open' ? !m.completed : m.completed))
      .filter((m) => (machineFilter === 'all' ? true : m.machineryId === machineFilter))
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [db.maintenance, chc, filter, machineFilter]);

  if (!chc) return null;

  const alerts = maintenanceAlerts(db, chc.id);

  const save = () => {
    const next: Record<string, string> = {};
    if (!form.machineryId) next.machineryId = 'Choose the machine.';
    if (!form.description.trim()) next.description = 'Describe the work required or completed.';
    if (form.cost !== '' && Number(form.cost) < 0) next.cost = 'Cost cannot be negative.';
    setErrors(next);
    if (Object.keys(next).length > 0) {
      setFormError('Please correct the highlighted fields.');
      return;
    }
    const result = addMaintenance({
      machineryId: form.machineryId,
      type: form.type,
      date: form.date,
      description: form.description,
      cost: form.cost === '' ? 0 : Number(form.cost),
      nextServiceDate: form.nextServiceDate || undefined,
      completed: form.completed,
    });
    if (!result.ok) {
      setFormError(result.error ?? 'Unable to save the maintenance record.');
      return;
    }
    setAddOpen(false);
    setForm({
      machineryId: machineParam,
      type: 'service',
      date: todayISO(),
      description: '',
      cost: '',
      nextServiceDate: '',
      completed: false,
    });
    pushToast('Maintenance record saved. Availability updated.', 'success');
  };

  const closeRecord = () => {
    if (!closing) return;
    completeMaintenance(closing.id, {
      cost: closeCost === '' ? undefined : Number(closeCost),
      nextServiceDate: closeNext || undefined,
    });
    setClosing(null);
    pushToast('Maintenance record closed.', 'success');
  };

  return (
    <div className="space-y-3">
      <PageHeader
        eyebrow={chc.name}
        title={t('maintenance.title')}
        description="Services, repairs, breakdowns and inspections. An open record withholds the machine from new allocations."
        actions={
          <Button size="sm" icon={<Plus size={15} />} onClick={() => setAddOpen(true)}>
            Add maintenance record
          </Button>
        }
      />

      <Panel
        title={`Alerts (${alerts.length})`}
        icon={<AlertTriangle size={17} />}
        actions={<span className="text-[11.5px] text-slate">Open records and services due within 14 days</span>}
      >
        {alerts.length === 0 ? (
          <p className="text-[13.5px] text-slate">No maintenance alerts. All machines are serviceable.</p>
        ) : (
          <ul className="grid gap-2 sm:grid-cols-2">
            {alerts.map((a) => (
              <li
                key={a.machinery.id}
                className={`border-l-4 px-2.5 py-2 text-[13px] ${
                  a.severity === 'danger' ? 'border-danger bg-[#FDF5F5]' : 'border-warn bg-[#FFFAF0]'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-1">
                  <Link to={`/app/machinery/${a.machinery.id}`} className="font-semibold text-navy underline">
                    {a.machinery.assetId} — {a.machinery.name}
                  </Link>
                  <Badge
                    className={
                      a.severity === 'danger'
                        ? 'border-[#EBC1C1] bg-white text-danger'
                        : 'border-[#F0CE93] bg-white text-[#8a5400]'
                    }
                  >
                    {a.machinery.status.replace(/_/g, ' ')}
                  </Badge>
                </div>
                <p className={`text-[12.5px] ${a.severity === 'danger' ? 'text-[#8f2626]' : 'text-[#6b4700]'}`}>
                  {a.message}
                </p>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <Panel
        title={`Maintenance records (${records.length})`}
        icon={<Wrench size={17} />}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <div>
              <label htmlFor="maint-state" className="sr-only">Record state</label>
              <select
                id="maint-state"
                className="input min-h-[36px] w-auto py-1 text-[13px]"
                value={filter}
                onChange={(e) => setFilter(e.target.value as typeof filter)}
              >
                <option value="open">Open</option>
                <option value="closed">Closed</option>
                <option value="all">All</option>
              </select>
            </div>
            <div>
              <label htmlFor="maint-machine" className="sr-only">Filter by machine</label>
              <select
                id="maint-machine"
                className="input min-h-[36px] w-auto py-1 text-[13px]"
                value={machineFilter}
                onChange={(e) => setMachineFilter(e.target.value)}
              >
                <option value="all">All machinery</option>
                {machines.map((m) => (
                  <option key={m.id} value={m.id}>{m.assetId} — {m.name}</option>
                ))}
              </select>
            </div>
          </div>
        }
        bodyClassName="p-0"
      >
        {records.length === 0 ? (
          <div className="p-4">
            <EmptyState
              title="No maintenance records"
              description="Log a service, repair or breakdown to track cost and keep unsafe machines out of the schedule."
              action={
                <Button size="sm" icon={<Plus size={15} />} onClick={() => setAddOpen(true)}>
                  Add record
                </Button>
              }
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="table-gov">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Machinery</th>
                  <th>Type</th>
                  <th>Description</th>
                  <th>Cost</th>
                  <th>Next service</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {records.map((r) => {
                  const machine = machines.find((m) => m.id === r.machineryId);
                  return (
                    <tr key={r.id}>
                      <td className="whitespace-nowrap">{fmtDate(r.date)}</td>
                      <td>
                        {machine ? (
                          <Link to={`/app/machinery/${machine.id}`} className="text-navy underline">
                            {machine.assetId}
                          </Link>
                        ) : (
                          '—'
                        )}
                        <span className="block text-[11.5px] text-slate">{machine?.name}</span>
                      </td>
                      <td className="capitalize">{r.type}</td>
                      <td className="max-w-[280px] text-[12.5px]">{r.description}</td>
                      <td className="whitespace-nowrap">{currency(r.cost)}</td>
                      <td className="whitespace-nowrap">{r.nextServiceDate ? fmtDate(r.nextServiceDate) : '—'}</td>
                      <td>
                        <Badge
                          className={
                            r.completed
                              ? 'border-[#CBD5E0] bg-[#EDF1F5] text-slate'
                              : 'border-[#EBC1C1] bg-[#FBEAEA] text-danger'
                          }
                        >
                          {r.completed ? 'Closed' : 'Open'}
                        </Badge>
                      </td>
                      <td>
                        {!r.completed ? (
                          <Button
                            size="xs"
                            variant="outline"
                            icon={<CheckCircle2 size={13} />}
                            onClick={() => {
                              setClosing(r);
                              setCloseCost(String(r.cost || ''));
                              setCloseNext(r.nextServiceDate ?? '');
                            }}
                          >
                            Close
                          </Button>
                        ) : (
                          <span className="text-[11.5px] text-slate">—</span>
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

      <Modal
        open={addOpen}
        title="Add maintenance record"
        onClose={() => setAddOpen(false)}
        width="max-w-2xl"
        footer={
          <>
            <Button variant="outline" onClick={() => setAddOpen(false)}>Cancel</Button>
            <Button onClick={save} icon={<Wrench size={16} />}>Save record</Button>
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
            <Field label="Machinery" htmlFor="maint-form-machine" error={errors.machineryId} required>
              <select
                id="maint-form-machine"
                className="input"
                value={form.machineryId}
                onChange={(e) => setForm({ ...form, machineryId: e.target.value })}
              >
                <option value="">Select machine</option>
                {machines.map((m) => (
                  <option key={m.id} value={m.id}>{m.assetId} — {m.name}</option>
                ))}
              </select>
            </Field>
            <Field label="Record type" htmlFor="maint-form-type" required>
              <select
                id="maint-form-type"
                className="input"
                value={form.type}
                onChange={(e) => setForm({ ...form, type: e.target.value as MaintenanceRecord['type'] })}
              >
                <option value="service">Service</option>
                <option value="repair">Repair</option>
                <option value="breakdown">Breakdown</option>
                <option value="inspection">Inspection</option>
              </select>
            </Field>
            <Field label="Date" htmlFor="maint-form-date" required>
              <input
                id="maint-form-date"
                type="date"
                className="input"
                value={form.date}
                onChange={(e) => setForm({ ...form, date: e.target.value })}
              />
            </Field>
            <Field label="Cost (₹)" htmlFor="maint-form-cost" error={errors.cost}>
              <input
                id="maint-form-cost"
                type="number"
                min={0}
                className="input"
                value={form.cost}
                onChange={(e) => setForm({ ...form, cost: e.target.value })}
              />
            </Field>
            <Field label="Next service due" htmlFor="maint-form-next" hint="Updates the machine’s service date.">
              <input
                id="maint-form-next"
                type="date"
                className="input"
                value={form.nextServiceDate}
                onChange={(e) => setForm({ ...form, nextServiceDate: e.target.value })}
              />
            </Field>
            <label className="flex min-h-[44px] items-center gap-2 border border-line bg-[#FAFBFD] px-2.5 text-[13.5px]">
              <input
                type="checkbox"
                className="h-5 w-5"
                checked={form.completed}
                onChange={(e) => setForm({ ...form, completed: e.target.checked })}
              />
              Work already completed (record is closed)
            </label>
            <Field label="Description" htmlFor="maint-form-desc" error={errors.description} className="sm:col-span-2" required>
              <textarea
                id="maint-form-desc"
                className="input min-h-[80px]"
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="What was done, what is required, parts needed."
              />
            </Field>
          </div>
          <p className="text-[11.5px] text-slate">
            Open records remove the machine from the available pool. Closing the last open record makes
            it available again, unless it is marked inactive.
          </p>
        </div>
      </Modal>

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
          <p className="text-[13px] text-slate">{closing?.description}</p>
          <Field label="Final cost (₹)" htmlFor="maint-close-cost">
            <input
              id="maint-close-cost"
              type="number"
              min={0}
              className="input"
              value={closeCost}
              onChange={(e) => setCloseCost(e.target.value)}
            />
          </Field>
          <Field label="Next service date" htmlFor="maint-close-next">
            <input
              id="maint-close-next"
              type="date"
              className="input"
              value={closeNext}
              onChange={(e) => setCloseNext(e.target.value)}
            />
          </Field>
        </div>
      </Modal>
    </div>
  );
}
