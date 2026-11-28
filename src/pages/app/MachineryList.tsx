import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  Gauge,
  LayoutGrid,
  List,
  Plus,
  Search,
  Tractor,
  Wrench,
} from 'lucide-react';
import { useApp } from '../../state/AppContext';
import { Badge, Button, EmptyState, PageHeader, Panel } from '../../components/ui';
import { MachineryStatusBadge } from '../../components/StatusBadge';
import { MachineryForm } from '../../features/machinery/MachineryForm';
import { nextBookingFor } from '../../services/scheduling';
import { maintenanceAlerts } from '../../services/analytics';
import { fmtDate, fmtTime, todayISO } from '../../utils/dates';
import type { Machinery } from '../../types';

const statusFilters = [
  'all', 'available', 'reserved', 'dispatched', 'in_use', 'maintenance', 'inactive',
] as const;

export default function MachineryList() {
  const { db, chc, t } = useApp();
  const [params, setParams] = useSearchParams();
  const [view, setView] = useState<'cards' | 'table'>('cards');
  const [addOpen, setAddOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<Machinery | null>(null);

  const search = params.get('q') ?? '';
  const status = params.get('status') ?? 'all';
  const category = params.get('category') ?? 'all';

  const update = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (!value || value === 'all') next.delete(key);
    else next.set(key, value);
    setParams(next, { replace: true });
  };

  const machines = useMemo(() => {
    if (!chc) return [];
    return db.machinery
      .filter((m) => m.chcId === chc.id)
      .filter((m) => {
        if (search) {
          const hay = `${m.assetId} ${m.name} ${m.brand} ${m.model}`.toLowerCase();
          if (!hay.includes(search.toLowerCase())) return false;
        }
        if (status !== 'all' && m.status !== status) return false;
        if (category !== 'all' && m.categoryId !== category) return false;
        return true;
      })
      .sort((a, b) => a.assetId.localeCompare(b.assetId));
  }, [db.machinery, chc, search, status, category]);

  if (!chc) return null;

  const alerts = maintenanceAlerts(db, chc.id);
  const alertIds = new Set(alerts.map((a) => a.machinery.id));
  const statusCounts = statusFilters.slice(1).map((s) => ({
    status: s,
    count: db.machinery.filter((m) => m.chcId === chc.id && m.status === s).length,
  }));

  return (
    <div className="space-y-3">
      <PageHeader
        eyebrow={chc.name}
        title={t('machinery.title')}
        description="Machines, implements and vehicles owned or managed by the centre. Status follows bookings and maintenance automatically."
        actions={
          <>
            <Link to="/app/maintenance" className="btn btn-outline btn-sm no-underline">
              <Wrench size={15} /> Maintenance
            </Link>
            <Button size="sm" icon={<Plus size={15} />} onClick={() => setAddOpen(true)}>
              {t('machinery.add')}
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
        {statusCounts.map((s) => (
          <button
            key={s.status}
            type="button"
            onClick={() => update('status', status === s.status ? 'all' : s.status)}
            className={`stat-card items-start text-left hover:bg-[#F8FAFD] ${
              status === s.status ? 'border-navy bg-[#F1F5FA]' : ''
            }`}
            aria-pressed={status === s.status}
          >
            <span className="text-[11.5px] font-semibold uppercase tracking-wide text-slate">
              {s.status.replace(/_/g, ' ')}
            </span>
            <span className="text-[24px] font-bold leading-none text-navy">{s.count}</span>
          </button>
        ))}
      </div>

      <Panel
        title="Inventory"
        icon={<Tractor size={17} />}
        actions={
          <div className="flex gap-1">
            <button
              type="button"
              className={`btn btn-xs ${view === 'cards' ? 'btn-navy' : 'btn-outline'}`}
              onClick={() => setView('cards')}
              aria-pressed={view === 'cards'}
            >
              <LayoutGrid size={14} /> Cards
            </button>
            <button
              type="button"
              className={`btn btn-xs ${view === 'table' ? 'btn-navy' : 'btn-outline'}`}
              onClick={() => setView('table')}
              aria-pressed={view === 'table'}
            >
              <List size={14} /> Table
            </button>
          </div>
        }
      >
        <div className="mb-3 grid gap-2 sm:grid-cols-3">
          <div className="relative">
            <label htmlFor="machine-search" className="label">Search</label>
            <Search size={15} className="pointer-events-none absolute bottom-3.5 left-2.5 text-slate" />
            <input
              id="machine-search"
              className="input pl-8"
              placeholder="Asset number, name or brand"
              defaultValue={search}
              onChange={(e) => update('q', e.target.value)}
            />
          </div>
          <div>
            <label htmlFor="machine-status" className="label">Status</label>
            <select id="machine-status" className="input" value={status} onChange={(e) => update('status', e.target.value)}>
              <option value="all">All statuses</option>
              {statusFilters.slice(1).map((s) => (
                <option key={s} value={s}>{s.replace(/_/g, ' ')}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="machine-category" className="label">Category</label>
            <select id="machine-category" className="input" value={category} onChange={(e) => update('category', e.target.value)}>
              <option value="all">All categories</option>
              {db.categories.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>
        </div>

        {machines.length === 0 ? (
          <EmptyState
            title={
              db.machinery.filter((m) => m.chcId === chc.id).length === 0
                ? 'No machinery registered'
                : 'No machinery matches these filters'
            }
            description={
              db.machinery.filter((m) => m.chcId === chc.id).length === 0
                ? 'Add tractors and implements so the centre can take bookings, dispatch equipment and track maintenance.'
                : 'Clear the search or choose a different status.'
            }
            action={
              db.machinery.filter((m) => m.chcId === chc.id).length === 0 ? (
                <Button size="sm" icon={<Plus size={15} />} onClick={() => setAddOpen(true)}>
                  Add machinery
                </Button>
              ) : (
                <button type="button" className="btn btn-outline btn-sm" onClick={() => setParams(new URLSearchParams())}>
                  Clear filters
                </button>
              )
            }
          />
        ) : view === 'cards' ? (
          <div className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
            {machines.map((m) => {
              const booking = nextBookingFor(db, chc.id, m.id);
              const alert = alerts.find((a) => a.machinery.id === m.id);
              const categoryName = db.categories.find((c) => c.id === m.categoryId)?.name;
              return (
                <article key={m.id} className="panel flex flex-col overflow-hidden">
                  <div className="flex items-start justify-between gap-2 border-b border-line bg-[#F7F9FC] px-3 py-2">
                    <div className="flex items-center gap-2">
                      <span className="flex h-8 w-8 items-center justify-center border border-line bg-white text-navy">
                        <Tractor size={17} />
                      </span>
                      <div>
                        <Link to={`/app/machinery/${m.id}`} className="text-[14px] font-semibold text-navy underline">
                          {m.assetId}
                        </Link>
                        <p className="text-[11.5px] text-slate">{categoryName}</p>
                      </div>
                    </div>
                    <MachineryStatusBadge status={m.status} />
                  </div>
                  <div className="flex flex-1 flex-col gap-1 px-3 py-2">
                    <p className="text-[14px] font-medium text-ink">
                      {m.name} <span className="text-[12px] text-slate">· {m.brand} {m.model}</span>
                    </p>
                    <p className="text-[12px] text-slate">
                      Condition: {m.condition} · Hour meter: {m.hourMeter}
                    </p>
                    <p className="text-[12px] text-slate">
                      Next booking:{' '}
                      {booking ? (
                        <Link to={`/app/bookings/${booking.id}`} className="text-navy underline">
                          {fmtDate(booking.requiredDate)}, {fmtTime(booking.startTime)}
                        </Link>
                      ) : (
                        'None scheduled'
                      )}
                    </p>
                    {alert ? (
                      <p className="mt-1 flex items-start gap-1 border-l-4 border-warn bg-[#FFFAF0] px-2 py-1 text-[11.5px] text-[#8a5400]">
                        <AlertTriangle size={13} className="mt-0.5 shrink-0" /> {alert.message}
                      </p>
                    ) : (
                      m.nextServiceDate && (
                        <p className="text-[11.5px] text-slate">Service due {fmtDate(m.nextServiceDate)}</p>
                      )
                    )}
                    {m.status === 'inactive' && (
                      <p className="text-[11.5px] font-semibold text-danger">Not bookable</p>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-1.5 border-t border-line px-3 py-2">
                    <Link to={`/app/machinery/${m.id}`} className="btn btn-outline btn-xs no-underline">
                      Open record
                    </Link>
                    <button type="button" className="btn btn-outline btn-xs" onClick={() => setEditTarget(m)}>
                      Edit
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="table-gov">
              <thead>
                <tr>
                  <th>Asset</th>
                  <th>Machine</th>
                  <th>Category</th>
                  <th>Status</th>
                  <th>Condition</th>
                  <th>Hour meter</th>
                  <th>Next service</th>
                  <th>Next booking</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {machines.map((m) => {
                  const booking = nextBookingFor(db, chc.id, m.id);
                  return (
                    <tr key={m.id}>
                      <td>
                        <Link to={`/app/machinery/${m.id}`} className="font-semibold text-navy underline">
                          {m.assetId}
                        </Link>
                      </td>
                      <td>
                        {m.name}
                        <span className="block text-[11.5px] text-slate">{m.brand} {m.model}</span>
                      </td>
                      <td>{db.categories.find((c) => c.id === m.categoryId)?.name}</td>
                      <td><MachineryStatusBadge status={m.status} /></td>
                      <td>
                        {m.condition}
                        {alertIds.has(m.id) && (
                          <Badge className="ml-1 border-[#F0CE93] bg-[#FFF4E0] text-[#8a5400]">Alert</Badge>
                        )}
                      </td>
                      <td>{m.hourMeter}</td>
                      <td className="whitespace-nowrap">
                        {m.nextServiceDate ? fmtDate(m.nextServiceDate) : '—'}
                        {m.nextServiceDate && m.nextServiceDate <= todayISO() && (
                          <Badge className="ml-1 border-[#EBC1C1] bg-[#FBEAEA] text-danger">Due</Badge>
                        )}
                      </td>
                      <td>
                        {booking ? (
                          <Link to={`/app/bookings/${booking.id}`} className="text-navy underline">
                            {fmtDate(booking.requiredDate)}
                          </Link>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td>
                        <div className="flex gap-1">
                          <Link to={`/app/machinery/${m.id}`} className="btn btn-outline btn-xs no-underline">Open</Link>
                          <button type="button" className="btn btn-outline btn-xs" onClick={() => setEditTarget(m)}>Edit</button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <p className="mt-2 flex items-center gap-1.5 text-[11.5px] text-slate">
          <Gauge size={13} /> {machines.length} record(s) shown · status is derived from active bookings and
          open maintenance records.
        </p>
      </Panel>

      <MachineryForm open={addOpen} onClose={() => setAddOpen(false)} />
      {editTarget && (
        <MachineryForm open={Boolean(editTarget)} machinery={editTarget} onClose={() => setEditTarget(null)} />
      )}
    </div>
  );
}
