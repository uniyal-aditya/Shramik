import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  ClipboardList,
  Clock,
  RotateCcw,
  Truck,
  Undo2,
} from 'lucide-react';
import { useApp } from '../../state/AppContext';
import { Badge, Button, EmptyState, PageHeader, Panel } from '../../components/ui';
import { BookingStatusBadge } from '../../components/StatusBadge';
import { DispatchDialog, ReturnDialog } from '../../features/bookings/BookingFlowModals';
import { bookingEndTime, isOverdueReturn } from '../../services/scheduling';
import { fmtDate, fmtDateTime, fmtTime } from '../../utils/dates';
import type { Booking } from '../../types';

export default function DispatchBoard() {
  const { db, chc, t } = useApp();
  const [dispatchTarget, setDispatchTarget] = useState<Booking | null>(null);
  const [returnTarget, setReturnTarget] = useState<Booking | null>(null);

  const data = useMemo(() => {
    if (!chc) return null;
    const all = db.bookings.filter((b) => b.chcId === chc.id);
    return {
      ready: all.filter((b) => b.status === 'confirmed' || (b.status === 'scheduled' && b.requiredDate >= new Date().toISOString().slice(0, 10))),
      out: all.filter((b) => b.status === 'dispatched' || b.status === 'in_progress'),
      overdue: all.filter(isOverdueReturn),
      returns: db.returns
        .filter((r) => r.chcId === chc.id)
        .sort((a, b) => b.returnedAt.localeCompare(a.returnedAt))
        .slice(0, 6),
      machines: db.machinery.filter((m) => m.chcId === chc.id),
      operators: db.operators.filter((o) => o.chcId === chc.id),
    };
  }, [db, chc]);

  if (!chc || !data) return null;

  const Card = ({ booking, tone }: { booking: Booking; tone: 'ready' | 'out' | 'overdue' }) => {
    const machine = data.machines.find((m) => m.id === booking.machineryId);
    const operator = data.operators.find((o) => o.id === booking.operatorId);
    const overdue = tone === 'overdue';
    return (
      <article
        className={`border bg-white p-2.5 rounded-gov ${
          overdue ? 'border-[#EBC1C1] border-l-4 border-l-danger' : 'border-line'
        }`}
      >
        <div className="flex items-start justify-between gap-2">
          <Link to={`/app/bookings/${booking.id}`} className="text-[13.5px] font-semibold text-navy underline">
            {booking.id}
          </Link>
          <BookingStatusBadge status={booking.status} />
        </div>
        <p className="mt-0.5 text-[13px] font-medium text-ink">{booking.farmerName} · {booking.village}</p>
        <p className="text-[12px] text-slate">
          {machine ? `${machine.assetId} — ${machine.name}` : 'No machinery assigned'}
        </p>
        <p className="text-[12px] text-slate">
          Operator: {operator?.name ?? '—'} · {booking.durationHours}h
        </p>
        <p className={`mt-1 text-[12px] ${overdue ? 'font-semibold text-danger' : 'text-slate'}`}>
          <Clock size={12} className="mr-1 inline" />
          {fmtDate(booking.requiredDate)} · {fmtTime(booking.startTime)}–{fmtTime(bookingEndTime(booking))}
          {overdue ? ' · overdue return' : ''}
        </p>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {tone === 'ready' && (
            <Button size="xs" icon={<Truck size={13} />} onClick={() => setDispatchTarget(booking)}>
              Dispatch
            </Button>
          )}
          {tone === 'out' && (
            <>
              {booking.status === 'dispatched' && (
                <Link to={`/app/bookings/${booking.id}`} className="btn btn-outline btn-xs no-underline">
                  Update stage
                </Link>
              )}
              <Button size="xs" variant="outline" icon={<Undo2 size={13} />} onClick={() => setReturnTarget(booking)}>
                Record return
              </Button>
            </>
          )}
          {tone === 'overdue' && (
            <Button size="xs" variant="outline" icon={<Undo2 size={13} />} onClick={() => setReturnTarget(booking)}>
              Record return
            </Button>
          )}
          <Link to={`/app/bookings/${booking.id}`} className="btn btn-outline btn-xs no-underline">
            Open <ArrowRight size={12} />
          </Link>
        </div>
      </article>
    );
  };

  const columnTitle = (title: string, count: number, icon: React.ReactNode) => (
    <div className="panel-head">
      <h2 className="panel-title">{icon} {title}</h2>
      <Badge className="border-line bg-white text-slate">{count}</Badge>
    </div>
  );

  return (
    <div className="space-y-3">
      <PageHeader
        eyebrow={chc.name}
        title={t('app.dispatch')}
        description="Move equipment out and back in. Dispatching records the meter reading and condition; returns determine whether the machine is usable."
        actions={
          <>
            <Link to="/app/schedule" className="btn btn-outline btn-sm no-underline">
              Schedule
            </Link>
            <Link to="/app/bookings/new" className="btn btn-primary btn-sm no-underline">
              New booking
            </Link>
          </>
        }
      />

      <div className="grid gap-3 lg:grid-cols-3">
        <Panel className="overflow-hidden" bodyClassName="p-2 space-y-2" title={undefined}>
          {columnTitle('Ready to dispatch', data.ready.length, <ClipboardList size={16} />)}
          <div className="space-y-2">
            {data.ready.length === 0 ? (
              <p className="px-1 py-3 text-[13px] text-slate">
                No confirmed bookings waiting for dispatch.
              </p>
            ) : (
              data.ready.map((b) => <Card key={b.id} booking={b} tone="ready" />)
            )}
          </div>
        </Panel>

        <Panel bodyClassName="p-2 space-y-2" title={undefined}>
          {columnTitle('Out in the field', data.out.length, <Truck size={16} />)}
          <div className="space-y-2">
            {data.out.length === 0 ? (
              <p className="px-1 py-3 text-[13px] text-slate">Nothing is currently dispatched.</p>
            ) : (
              data.out.map((b) => <Card key={b.id} booking={b} tone="out" />)
            )}
          </div>
        </Panel>

        <Panel bodyClassName="p-2 space-y-2" title={undefined}>
          {columnTitle('Overdue returns', data.overdue.length, <AlertTriangle size={16} />)}
          <div className="space-y-2" id="overdue">
            {data.overdue.length === 0 ? (
              <p className="px-1 py-3 text-[13px] text-slate">No overdue returns. All equipment accounted for.</p>
            ) : (
              data.overdue.map((b) => <Card key={b.id} booking={b} tone="overdue" />)
            )}
          </div>
        </Panel>
      </div>

      <Panel title="Recent returns" icon={<RotateCcw size={17} />} bodyClassName="p-0">
        {data.returns.length === 0 ? (
          <div className="p-4">
            <EmptyState
              title="No returns recorded yet"
              description="Returns appear here with ending meter readings, condition and damage notes."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="table-gov">
              <thead>
                <tr>
                  <th>Booking</th>
                  <th>Machinery</th>
                  <th>Returned</th>
                  <th>Ending meter</th>
                  <th>Condition</th>
                  <th>Damage / notes</th>
                </tr>
              </thead>
              <tbody>
                {data.returns.map((r) => {
                  const machine = data.machines.find((m) => m.id === r.machineryId);
                  const booking = db.bookings.find((b) => b.id === r.bookingId);
                  return (
                    <tr key={r.id}>
                      <td>
                        <Link to={`/app/bookings/${r.bookingId}`} className="font-semibold text-navy underline">
                          {r.bookingId}
                        </Link>
                        {booking && <span className="block text-[11.5px] text-slate">{booking.farmerName}</span>}
                      </td>
                      <td>{machine ? `${machine.assetId} — ${machine.name}` : '—'}</td>
                      <td className="whitespace-nowrap">{fmtDateTime(r.returnedAt)}</td>
                      <td>{r.endMeter}</td>
                      <td>
                        <Badge
                          className={
                            r.condition === 'good'
                              ? 'border-[#B3D3BD] bg-[#E8F2EA] text-success'
                              : r.condition === 'minor_damage'
                                ? 'border-[#F0CE93] bg-[#FFF4E0] text-[#8a5400]'
                                : 'border-[#EBC1C1] bg-[#FBEAEA] text-danger'
                          }
                        >
                          {r.condition.replace(/_/g, ' ')}
                        </Badge>
                      </td>
                      <td className="text-[12.5px] text-slate">
                        {r.damageNotes || 'None'} {r.missingAccessories ? `· Missing: ${r.missingAccessories}` : ''}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      <DispatchDialog booking={dispatchTarget} open={Boolean(dispatchTarget)} onClose={() => setDispatchTarget(null)} />
      <ReturnDialog booking={returnTarget} open={Boolean(returnTarget)} onClose={() => setReturnTarget(null)} />
    </div>
  );
}
