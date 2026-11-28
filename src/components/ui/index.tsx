import type { ReactNode } from 'react';
import { useEffect, useId, useRef } from 'react';
import { AlertCircle, CheckCircle2, Info, X, ChevronLeft, ChevronRight, Inbox } from 'lucide-react';
import { cn } from '../../utils/dates';

type ButtonVariant = 'primary' | 'navy' | 'outline' | 'danger' | 'saffron';
type ButtonSize = 'md' | 'sm' | 'xs';

const variantClass: Record<ButtonVariant, string> = {
  primary: 'btn-primary',
  navy: 'btn-navy',
  outline: 'btn-outline',
  danger: 'btn-danger',
  saffron: 'btn-saffron',
};

const sizeClass: Record<ButtonSize, string> = {
  md: '',
  sm: 'btn-sm',
  xs: 'btn-xs',
};

export function Button({
  variant = 'primary',
  size = 'md',
  loading,
  icon,
  children,
  className,
  type = 'button',
  ...rest
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  icon?: ReactNode;
}) {
  return (
    <button
      type={type}
      className={cn('btn', variantClass[variant], sizeClass[size], className)}
      {...rest}
    >
      {loading ? (
        <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
      ) : (
        icon
      )}
      {children}
    </button>
  );
}

export function Panel({
  title,
  icon,
  actions,
  children,
  className,
  bodyClassName,
  id,
}: {
  title?: ReactNode;
  icon?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
  id?: string;
}) {
  return (
    <section className={cn('panel', className)} id={id}>
      {title && (
        <div className="panel-head">
          <h2 className="panel-title">
            {icon}
            {title}
          </h2>
          {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
        </div>
      )}
      <div className={cn('panel-body', bodyClassName)}>{children}</div>
    </section>
  );
}

export function Badge({ children, className }: { children: ReactNode; className?: string }) {
  return <span className={cn('badge', className)}>{children}</span>;
}

export function Field({
  label,
  htmlFor,
  error,
  hint,
  required,
  children,
  className,
}: {
  label: ReactNode;
  htmlFor?: string;
  error?: string;
  hint?: string;
  required?: boolean;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={className}>
      <label className="label" htmlFor={htmlFor}>
        {label}
        {required && (
          <span className="text-danger" aria-hidden="true">
            {' '}
            *
          </span>
        )}
      </label>
      {children}
      {hint && !error && <p className="hint mt-1">{hint}</p>}
      {error && (
        <p className="field-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  icon,
  action,
}: {
  title: string;
  description?: string;
  icon?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 border border-dashed border-line bg-[#FAFBFD] px-4 py-8 text-center rounded-gov">
      <div className="text-slate" aria-hidden="true">
        {icon ?? <Inbox size={26} />}
      </div>
      <p className="font-semibold text-navy">{title}</p>
      {description && <p className="max-w-md text-[13.5px] text-slate">{description}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

export function Modal({
  open,
  title,
  onClose,
  children,
  footer,
  width = 'max-w-2xl',
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  width?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const titleId = useId();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    ref.current?.querySelector<HTMLElement>('input,select,textarea,button')?.focus();
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = previous;
    };
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-40 flex items-start justify-center overflow-y-auto bg-[#0d1b2acc] p-3 sm:p-6">
      <div
        className={cn('w-full bg-white border border-line rounded-gov', width)}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        ref={ref}
      >
        <div className="panel-head">
          <h2 id={titleId} className="panel-title">
            {title}
          </h2>
          <button
            type="button"
            className="btn btn-outline btn-xs"
            onClick={onClose}
            aria-label="Close dialog"
          >
            <X size={16} />
            Close
          </button>
        </div>
        <div className="max-h-[70vh] overflow-y-auto p-4">{children}</div>
        {footer && <div className="flex flex-wrap justify-end gap-2 border-t border-line bg-[#F7F9FC] p-3">{footer}</div>}
      </div>
    </div>
  );
}

export function Pagination({
  page,
  pages,
  onPage,
  total,
  pageSize,
}: {
  page: number;
  pages: number;
  onPage: (p: number) => void;
  total: number;
  pageSize: number;
}) {
  if (total === 0) return null;
  const from = (page - 1) * pageSize + 1;
  const to = Math.min(total, page * pageSize);
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-3 py-2 text-[13px] text-slate">
      <p>
        Showing <strong className="text-ink">{from}</strong>–<strong className="text-ink">{to}</strong>{' '}
        of <strong className="text-ink">{total}</strong>
      </p>
      <div className="flex items-center gap-1">
        <button
          type="button"
          className="btn btn-outline btn-xs"
          onClick={() => onPage(page - 1)}
          disabled={page <= 1}
        >
          <ChevronLeft size={14} /> Previous
        </button>
        <span className="px-2">
          Page {page} of {Math.max(1, pages)}
        </span>
        <button
          type="button"
          className="btn btn-outline btn-xs"
          onClick={() => onPage(page + 1)}
          disabled={page >= pages}
        >
          Next <ChevronRight size={14} />
        </button>
      </div>
    </div>
  );
}

export function ToastStack({
  toasts,
  onDismiss,
}: {
  toasts: { id: string; message: string; kind: 'success' | 'error' | 'info' }[];
  onDismiss: (id: string) => void;
}) {
  const icons = {
    success: <CheckCircle2 size={18} />,
    error: <AlertCircle size={18} />,
    info: <Info size={18} />,
  };
  const tone = {
    success: 'border-[#B3D3BD] bg-[#F1F8F3] text-[#1a5c33]',
    error: 'border-[#EBC1C1] bg-[#FDF3F3] text-[#8f2626]',
    info: 'border-[#B8CBE4] bg-[#F1F6FC] text-navy',
  };
  return (
    <div className="fixed bottom-3 left-1/2 z-50 flex w-[min(94vw,520px)] -translate-x-1/2 flex-col gap-2">
      {toasts.map((t) => (
        <div
          key={t.id}
          role="status"
          className={cn('flex items-start gap-2 border px-3 py-2.5 text-[14px] shadow-sm rounded-gov', tone[t.kind])}
        >
          <span className="mt-0.5" aria-hidden="true">
            {icons[t.kind]}
          </span>
          <p className="flex-1">{t.message}</p>
          <button type="button" onClick={() => onDismiss(t.id)} aria-label="Dismiss message">
            <X size={15} />
          </button>
        </div>
      ))}
    </div>
  );
}

export function PageHeader({
  title,
  description,
  actions,
  eyebrow,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
  eyebrow?: string;
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line pb-3">
      <div>
        {eyebrow && (
          <p className="text-[12px] font-semibold uppercase tracking-wide text-slate">{eyebrow}</p>
        )}
        <h1 className="text-[24px] leading-tight sm:text-[27px]">{title}</h1>
        {description && <p className="mt-1 max-w-3xl text-[14px] text-slate">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function ProgressBar({ value, tone = 'green' }: { value: number; tone?: 'green' | 'amber' | 'navy' }) {
  const colors = { green: 'bg-green', amber: 'bg-warn', navy: 'bg-navy' };
  const pct = Math.max(0, Math.min(100, Math.round(value)));
  return (
    <div
      className="h-2 w-full overflow-hidden border border-line bg-[#EDF1F6]"
      role="progressbar"
      aria-valuenow={pct}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div className={cn('h-full', colors[tone])} style={{ width: `${pct}%` }} />
    </div>
  );
}

export function InfoItem({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div>
      <p className="meta-label">{label}</p>
      <p className="text-[14.5px] text-ink">{value ?? '—'}</p>
    </div>
  );
}
