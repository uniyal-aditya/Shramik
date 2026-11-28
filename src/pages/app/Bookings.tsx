import { useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  Download,
  FilterX,
  Plus,
  Search,
  SlidersHorizontal,
} from 'lucide-react';
import { useApp } from '../../state/AppContext';
import { Badge, EmptyState, PageHeader, Panel, Pagination } from '../../components/ui';
import { BookingStatusBadge, ProvisionalBadge } from '../../components/StatusBadge';
import { bookingEndTime, isOverdueReturn } from '../../services/scheduling';
import { bookingStatusMeta } from '../../features/shared/statusMeta';
import { currency, downloadCsv, fmtDate, fmtTime, todayISO } from '../../utils/dates';
import type { BookingStatus } from '../../types';

const PAGE_SIZE = 8;

export default function Bookings() {
  const { db, chc, t } = useApp();
  const [params, setParams] = useSearchParams();

  const statusOptions = [
    { value: 'all', label: t('bookings.filter.allStatuses') },
    { value: 'pending', label: t('bookings.filter.pending') },
    ...Object.keys(bookingStatusMeta).map((value) => ({
      value,
      label: t(`status.booking.${value}`),
    })),
    { value: 'overdue', label: t('bookings.filter.overdue') },
  ];

  const sortOptions = [
    { value: 'date_desc', label: t('bookings.sort.newest') },
    { value: 'date_asc', label: t('bookings.sort.oldest') },
    { value: 'created_desc', label: t('bookings.sort.created') },
    { value: 'farmer', label: t('bookings.sort.farmer') },
  ];

  const q = params.get('q') ?? '';
  const status = params.get('status') ?? 'all';
  const dateFilter = params.get('date') ?? 'all';
  const category = params.get('category') ?? 'all';
  const machineryId = params.get('machine') ?? 'all';
  const sort = params.get('sort') ?? 'date_desc';
  const page = Math.max(1, Number(params.get('page') ?? '1'));
  const from = params.get('from') ?? '';
  const to = params.get('to') ?? '';

  const update = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (!value || value === 'all') next.delete(key);
    else next.set(key, value);
    if (key !== 'page') next.delete('page');
    setParams(next, { replace: true });
  };

  const bookings = useMemo(() => {
    if (!chc) return [];
    const today = todayISO();
    return db.bookings
      .filter((b) => b.chcId === chc.id)
      .filter((b) => {
        if (q) {
          const machine = db.machinery.find((m) => m.id === b.machineryId);
          const haystack = `${b.id} ${b.farmerName} ${b.mobile} ${b.village} ${machine?.assetId ?? ''}`.toLowerCase();
          if (!haystack.includes(q.toLowerCase())) return false;
        }
        if (status === 'pending') {
          if (b.status !== 'new' && b.status !== 'awaiting_confirmation') return false;
        } else if (status === 'overdue') {
          if (!isOverdueReturn(b)) return false;
        } else if (status !== 'all' && b.status !== status) {
          return false;
        }
        if (dateFilter === 'today' && b.requiredDate !== today) return false;
        if (dateFilter === 'upcoming' && b.requiredDate < today) return false;
        if (dateFilter === 'past' && b.requiredDate >= today) return false;
        if (dateFilter === 'custom') {
          if (from && b.requiredDate < from) return false;
          if (to && b.requiredDate > to) return false;
        }
        if (category !== 'all' && b.categoryId !== category) return false;
        if (machineryId !== 'all' && b.machineryId !== machineryId) return false;
        return true;
      })
      .sort((a, b) => {
        if (sort === 'date_asc') return (a.requiredDate + a.startTime).localeCompare(b.requiredDate + b.startTime);
        if (sort === 'created_desc') return b.createdAt.localeCompare(a.createdAt);
        if (sort === 'farmer') return a.farmerName.localeCompare(b.farmerName);
        return (b.requiredDate + b.startTime).localeCompare(a.requiredDate + a.startTime);
      });
  }, [db, chc, q, status, dateFilter, category, machineryId, sort, from, to]);

  const statusCounts = useMemo(() => {
    const all = db.bookings.filter((b) => b.chcId === chc?.id);
    return {
      pending: all.filter((b) => b.status === 'new' || b.status === 'awaiting_confirmation').length,
      scheduled: all.filter((b) => b.status === 'scheduled').length,
      dispatched: all.filter((b) => b.status === 'dispatched' || b.status === 'in_progress').length,
      returned: all.filter((b) => b.status === 'returned').length,
    };
  }, [db.bookings, chc?.id]);

  if (!chc) return null;

  const machines = db.machinery.filter((m) => m.chcId === chc.id);
  const pages = Math.max(1, Math.ceil(bookings.length / PAGE_SIZE));
  const current = Math.min(page, pages);
  const rows = bookings.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);
  const hasFilters =
    Boolean(q) || status !== 'all' || dateFilter !== 'all' || category !== 'all' || machineryId !== 'all';

  const exportCsv = () => {
    downloadCsv(`shramik-bookings-${todayISO()}.csv`, [
      ['Booking ID', 'Farmer', 'Mobile', 'Village', 'Machinery', 'Category', 'Date', 'Start', 'End', 'Operator', 'Status', 'Source', 'Rental (INR)', 'Payment'],
      ...bookings.map((b) => {
        const machine = machines.find((m) => m.id === b.machineryId);
        return [
          b.id,
          b.farmerName,
          b.mobile,
          b.village,
          machine ? `${machine.assetId} ${machine.name}` : 'Not assigned',
          db.categories.find((c) => c.id === b.categoryId)?.name ?? b.categoryId,
          b.requiredDate,
          b.startTime,
          bookingEndTime(b),
          db.operators.find((o) => o.id === b.operatorId)?.name ?? '',
          b.status,
          b.source,
          b.rentalAmount ?? '',
          b.paymentStatus,
        ];
      }),
    ]);
  };

  return (
    <div className="space-y-3">
      <PageHeader
        eyebrow={chc.name}
        title={t('bookings.list')}
        description="Every request recorded by the centre, from the first phone call to the returned machine."
        actions={
          <>
            <button type="button" className="btn btn-outline btn-sm" onClick={exportCsv} disabled={bookings.length === 0}>
              <Download size={15} /> {t('common.export')}
            </button>
            <Link to="/app/bookings/new" className="btn btn-primary btn-sm no-underline">
              <Plus size={15} /> {t('bookings.new')}
            </Link>
          </>
        }
      />

      <div className="flex flex-wrap gap-2 text-[12.5px]">
        {[
          [t('bookings.card.pending'), statusCounts.pending, 'status=pending'],
          [t('bookings.card.scheduled'), statusCounts.scheduled, 'status=scheduled'],
          [t('bookings.card.out'), statusCounts.dispatched, 'status=dispatched'],
          [t('bookings.card.returned'), statusCounts.returned, 'status=returned'],
        ].map(([label, count, query]) => (
          <Link
            key={String(label)}
            to={`/app/bookings?${query}`}
            className="inline-flex items-center gap-1.5 border border-line bg-white px-2.5 py-1 no-underline hover:bg-[#F4F7FB]"
          >
            <span className="text-slate">{label}</span>
            <strong className="text-navy">{count}</strong>
          </Link>
        ))}
      </div>

      <Panel
        title={t('bookings.filters')}
        icon={<SlidersHorizontal size={17} />}
        actions={
          hasFilters ? (
            <button
              type="button"
              className="btn btn-outline btn-xs"
              onClick={() => setParams(new URLSearchParams(), { replace: true })}
            >
              <FilterX size={14} /> {t('bookings.filter.clear')}
            </button>
          ) : undefined
        }
      >
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          <div className="relative sm:col-span-2 xl:col-span-2">
            <label htmlFor="booking-search" className="label">{t('common.search')}</label>
            <Search size={15} className="pointer-events-none absolute bottom-3.5 left-2.5 text-slate" />
            <input
              id="booking-search"
              className="input pl-8"
              placeholder={t('bookings.filter.searchPlaceholder')}
              defaultValue={q}
              onChange={(e) => update('q', e.target.value)}
            />
          </div>
          <div>
            <label htmlFor="status-filter" className="label">{t('bookings.status')}</label>
            <select id="status-filter" className="input" value={status} onChange={(e) => update('status', e.target.value)}>
              {statusOptions.map((o) => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="date-filter" className="label">{t('bookings.date')}</label>
            <select id="date-filter" className="input" value={dateFilter} onChange={(e) => update('date', e.target.value)}>
              <option value="all">{t('bookings.filter.anyDate')}</option>
              <option value="today">{t('common.today')}</option>
              <option value="upcoming">{t('bookings.filter.upcoming')}</option>
              <option value="past">{t('bookings.filter.past')}</option>
              <option value="custom">{t('bookings.filter.custom')}</option>
            </select>
          </div>
          <div>
            <label htmlFor="category-filter" className="label">{t('bookings.filter.machineryType')}</label>
            <select id="category-filter" className="input" value={category} onChange={(e) => update('category', e.target.value)}>
              <option value="all">{t('bookings.filter.allTypes')}</option>
              {db.categories.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="machine-filter" className="label">{t('bookings.filter.machine')}</label>
            <select id="machine-filter" className="input" value={machineryId} onChange={(e) => update('machine', e.target.value)}>
              <option value="all">{t('bookings.filter.anyMachine')}</option>
              {machines.map((m) => (
                <option key={m.id} value={m.id}>{m.assetId} — {m.name}</option>
              ))}
            </select>
          </div>
          {dateFilter === 'custom' && (
            <>
              <div>
                <label htmlFor="from-filter" className="label">{t('bookings.filter.from')}</label>
                <input id="from-filter" type="date" className="input" value={from} onChange={(e) => update('from', e.target.value)} />
              </div>
              <div>
                <label htmlFor="to-filter" className="label">{t('bookings.filter.to')}</label>
                <input id="to-filter" type="date" className="input" value={to} onChange={(e) => update('to', e.target.value)} />
              </div>
            </>
          )}
        </div>
      </Panel>

      <Panel
        title={`${bookings.length} ${t(
          bookings.length === 1 ? 'bookings.countOne' : 'bookings.count',
        )}`}
        icon={<ArrowRight size={17} />}
        actions={
          <div className="flex items-center gap-2">
            <label htmlFor="sort-filter" className="text-[12.5px] text-slate">{t('bookings.filter.sort')}</label>
            <select id="sort-filter" className="input min-h-[36px] w-auto py-1 text-[13px]" value={sort} onChange={(e) => update('sort', e.target.value)}>
              {sortOptions.map((o) => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </select>
          </div>
        }
        bodyClassName="p-0"
      >
        {rows.length === 0 ? (
          <div className="p-4">
            <EmptyState
              title={hasFilters ? t('bookings.emptyFiltered') : t('bookings.empty')}
              description={
                hasFilters ? t('bookings.emptyFilteredDesc') : t('bookings.emptyDesc')
              }
              action={
                hasFilters ? (
                  <button type="button" className="btn btn-outline btn-sm" onClick={() => setParams(new URLSearchParams())}>
                    {t('bookings.filter.clear')}
                  </button>
                ) : (
                  <Link to="/app/bookings/new" className="btn btn-primary btn-sm no-underline">
                    {t('bookings.recordRequest')}
                  </Link>
                )
              }
            />
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="table-gov">
                <thead>
                  <tr>
                    <th>{t('bookings.id')}</th>
                    <th>{t('bookings.farmer')}</th>
                    <th>{t('bookings.village')}</th>
                    <th>{t('bookings.machinery')}</th>
                    <th>{t('bookings.col.bookingDate')}</th>
                    <th>{t('bookings.col.scheduledTime')}</th>
                    <th>{t('bookings.operator')}</th>
                    <th>{t('bookings.status')}</th>
                    <th>{t('common.actions')}</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((b) => {
                    const machine = machines.find((m) => m.id === b.machineryId);
                    const operator = db.operators.find((o) => o.id === b.operatorId);
                    return (
                      <tr key={b.id}>
                        <td>
                          <Link to={`/app/bookings/${b.id}`} className="font-semibold text-navy underline">
                            {b.id}
                          </Link>
                          {b.rentalAmount != null && (
                            <span className="block text-[11.5px] text-slate">{currency(b.rentalAmount)}</span>
                          )}
                        </td>
                        <td>
                          {b.farmerName}
                          <span className="block text-[11.5px] text-slate">{b.mobile}</span>
                        </td>
                        <td>{b.village}</td>
                        <td>
                          {machine ? `${machine.assetId}` : '—'}
                          <span className="block text-[11.5px] text-slate">
                            {machine?.name ?? db.categories.find((c) => c.id === b.categoryId)?.name}
                          </span>
                        </td>
                        <td className="whitespace-nowrap">
                          {fmtDate(b.requiredDate)}
                          {isOverdueReturn(b) && (
                            <Badge className="ml-1 border-[#EBC1C1] bg-[#FBEAEA] text-danger">
                              {t('bookings.overdue')}
                            </Badge>
                          )}
                        </td>
                        <td className="whitespace-nowrap text-[13px]">
                          {fmtTime(b.startTime)} – {fmtTime(bookingEndTime(b))}
                        </td>
                        <td>{operator?.name ?? '—'}</td>
                        <td>
                          <BookingStatusBadge status={b.status} />
                          {b.provisional && <div className="mt-1"><ProvisionalBadge booking={b} /></div>}
                        </td>
                        <td>
                          <Link to={`/app/bookings/${b.id}`} className="btn btn-outline btn-xs no-underline">
                            {t('bookings.open')}
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <Pagination
              page={current}
              pages={pages}
              onPage={(p) => update('page', String(p))}
              total={bookings.length}
              pageSize={PAGE_SIZE}
            />
          </>
        )}
      </Panel>
    </div>
  );
}
