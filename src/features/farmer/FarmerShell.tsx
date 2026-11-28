import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, CheckCircle2, IndianRupee, Mountain, Tractor } from 'lucide-react';
import { SpeakButton } from './Speak';
import { Assistant } from './Assistant';

const STEPS = [
  { Icon: Tractor, hi: 'काम' },
  { Icon: Mountain, hi: 'खेत' },
  { Icon: IndianRupee, hi: 'दाम' },
  { Icon: CheckCircle2, hi: 'पक्का' },
];

/**
 * Phone-first shell for the farmer flow: sticky header with a four-picture
 * progress strip, a 520px column (so it still reads on a desktop) and a sticky
 * action bar. Deliberately NOT the vendor/public layout — the two experiences
 * must not look like the same product.
 *
 * AGENTS.md: status is a four-picture strip, not a status word; every screen
 * carries one speaker icon that reads its question.
 */
export function FarmerShell({
  step,
  title,
  backTo,
  speak,
  children,
  bar,
}: {
  step: 1 | 2 | 3 | 4;
  title: string;
  backTo: string;
  speak?: string;
  children: ReactNode;
  bar?: ReactNode;
}) {
  return (
    <div className="mx-auto min-h-screen w-full max-w-[520px] bg-surface pb-32">
      <header className="sticky top-0 z-20 bg-navy2 text-white">
        <div className="flex items-center gap-1 px-2 py-2">
          <Link
            to={backTo}
            aria-label="वापस"
            className="flex h-10 w-10 items-center justify-center no-underline"
          >
            <ArrowLeft size={20} />
          </Link>
          <p className="flex-1 text-[14px] font-semibold">{title}</p>
          {speak && <SpeakButton text={speak} label={`${title} सुनें`} />}
        </div>

        <ol className="flex items-stretch gap-1.5 px-3 pb-2.5" aria-label="चार चरण">
          {STEPS.map(({ Icon, hi }, i) => {
            const n = (i + 1) as 1 | 2 | 3 | 4;
            const state = n < step ? 'done' : n === step ? 'current' : 'todo';
            return (
              <li
                key={hi}
                aria-current={state === 'current' ? 'step' : undefined}
                className="flex-1"
              >
                <span
                  className={`flex h-8 items-center justify-center transition-colors duration-300 ${
                    state === 'done'
                      ? 'bg-green text-white'
                      : state === 'current'
                        ? 'bg-saffron text-navy2 shadow-[0_0_0_2px_rgba(255,255,255,0.45)]'
                        : 'bg-white/12 text-white/55'
                  }`}
                >
                  <Icon size={17} aria-hidden="true" />
                </span>
                <span className="sr-only">
                  {hi}
                  {state === 'done' ? ' — पूरा' : state === 'current' ? ' — अभी' : ''}
                </span>
              </li>
            );
          })}
        </ol>
      </header>

      {children}

      <Assistant />

      {bar && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white">
          <div className="mx-auto w-full max-w-[520px] px-3 pb-[max(10px,env(safe-area-inset-bottom))] pt-2.5">
            {bar}
          </div>
        </div>
      )}
    </div>
  );
}

export function BarButton({
  label,
  onClick,
  disabled,
  to,
  hint,
}: {
  label: string;
  onClick?: () => void;
  disabled?: boolean;
  to?: string;
  hint?: string;
}) {
  const content = (
    <>
      {label} <ArrowRight size={18} />
    </>
  );
  const className =
    'btn btn-primary h-12 w-full justify-center text-[16px] no-underline disabled:opacity-50';

  return (
    <>
      {hint && <p className="mb-1.5 min-h-[18px] text-[13px] font-semibold text-navy">{hint}</p>}
      {to ? (
        <Link to={to} className={className} aria-disabled={disabled}>
          {content}
        </Link>
      ) : (
        <button type="button" className={className} onClick={onClick} disabled={disabled}>
          {content}
        </button>
      )}
    </>
  );
}
