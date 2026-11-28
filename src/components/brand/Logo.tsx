/**
 * SHRAMIK mark: a wheel rising out of a furrowed field in front of the sun.
 * Colours are the existing palette (navy, saffron, green). Source files live in
 * public/brand/ (shramik-mark.svg, shramik-logo.svg).
 */
export function Logo({ size = 46 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 256 256"
      role="img"
      aria-label="SHRAMIK emblem"
      className="shrink-0"
    >
      <defs>
        <clipPath id="shramik-tile">
          <rect width="256" height="256" rx="56" />
        </clipPath>
      </defs>
      <g clipPath="url(#shramik-tile)">
        <rect width="256" height="256" fill="#0D2854" />
        <circle cx="128" cy="150" r="96" fill="#173B65" />
        <circle cx="128" cy="112" r="46" fill="#E9A23B" />
        <g stroke="#E9A23B" strokeWidth="9" strokeLinecap="round">
          <path d="M128 44v-14" />
          <path d="M80 62l-10-10" />
          <path d="M176 62l10-10" />
          <path d="M58 112H44" />
          <path d="M198 112h14" />
        </g>
        <circle cx="128" cy="150" r="52" fill="none" stroke="#FFFFFF" strokeWidth="12" />
        <g stroke="#FFFFFF" strokeWidth="8" strokeLinecap="round">
          <path d="M128 98v104" />
          <path d="M76 150h104" />
          <path d="M91 113l74 74" />
          <path d="M165 113l-74 74" />
        </g>
        <circle cx="128" cy="150" r="13" fill="#0D2854" stroke="#FFFFFF" strokeWidth="8" />
        <path d="M0 190c60-22 136-22 256 0v66H0z" fill="#176B3A" />
        <path d="M0 214c70-18 150-18 256 0" fill="none" stroke="#3C8C58" strokeWidth="7" strokeLinecap="round" />
        <path d="M0 236c80-14 160-14 256 0" fill="none" stroke="#3C8C58" strokeWidth="7" strokeLinecap="round" />
      </g>
    </svg>
  );
}

export function Wordmark({ compact = false }: { compact?: boolean }) {
  return (
    <div className="leading-tight">
      <p className="text-[21px] font-bold tracking-tight text-navy sm:text-[23px]">
        SHR<span className="text-green">AMIK</span>
      </p>
      <p className="text-[11.5px] font-medium text-slate sm:text-[12px]">
        {compact ? 'Operations & Dispatch' : 'Custom Hiring Centre Operations System'}
      </p>
    </div>
  );
}
