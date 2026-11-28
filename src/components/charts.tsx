import { EmptyState } from './ui';

export function WeeklyBars({
  data,
}: {
  data: { label: string; count: number; completed: number }[];
}) {
  const max = Math.max(1, ...data.map((d) => d.count));
  return (
    <div>
      <div className="flex items-end gap-2 border-b border-line pb-1" style={{ height: 130 }}>
        {data.map((d) => {
          const height = Math.round((d.count / max) * 100);
          return (
            <div key={d.label} className="flex flex-1 flex-col items-center justify-end gap-1">
              <span className="text-[11.5px] font-semibold text-ink">{d.count || ''}</span>
              <div
                className="w-full border border-[#9FC4AC] bg-[#2C8552]"
                style={{ height: `${Math.max(d.count ? 8 : 2, height)}%`, maxWidth: 46 }}
                title={`${d.count} bookings, ${d.completed} completed`}
              >
                {d.completed > 0 && (
                  <div
                    className="w-full bg-navy2"
                    style={{ height: `${(d.completed / Math.max(d.count, 1)) * 100}%`, marginTop: 'auto' }}
                  />
                )}
              </div>
            </div>
          );
        })}
      </div>
      <div className="mt-1 flex gap-2">
        {data.map((d) => (
          <p key={d.label} className="flex-1 text-center text-[11px] text-slate">
            {d.label}
          </p>
        ))}
      </div>
      <p className="mt-1.5 flex flex-wrap items-center gap-3 text-[11px] text-slate">
        <span className="inline-flex items-center gap-1">
          <span className="inline-block h-2.5 w-3 border border-[#9FC4AC] bg-[#2C8552]" /> Bookings
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="inline-block h-2.5 w-3 border border-navy2 bg-navy2" /> Completed / returned
        </span>
      </p>
    </div>
  );
}

export function HorizontalBars({
  items,
  unit = 'hrs',
  emptyLabel = 'No usage recorded in this period.',
}: {
  items: { label: string; value: number; caption?: string }[];
  unit?: string;
  emptyLabel?: string;
}) {
  if (items.length === 0) return <EmptyState title="Nothing to chart yet" description={emptyLabel} />;
  const max = Math.max(1, ...items.map((i) => i.value));
  return (
    <ul className="space-y-2.5">
      {items.map((item) => (
        <li key={item.label}>
          <div className="mb-0.5 flex items-baseline justify-between gap-2 text-[12.5px]">
            <span className="truncate font-medium text-ink">{item.label}</span>
            <span className="shrink-0 text-slate">
              {item.value} {unit}
              {item.caption ? ` · ${item.caption}` : ''}
            </span>
          </div>
          <div className="h-2.5 w-full border border-line bg-[#EEF2F8]">
            <div
              className="h-full bg-green"
              style={{ width: `${Math.max(2, (item.value / max) * 100)}%` }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}
