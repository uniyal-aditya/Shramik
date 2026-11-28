export function Logo({ size = 46 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      role="img"
      aria-label="SHRAMIK emblem"
      className="shrink-0"
    >
      <rect x="1" y="1" width="62" height="62" rx="3" fill="#173B65" stroke="#0D2854" strokeWidth="2" />
      <circle cx="46" cy="17" r="6" fill="#E9A23B" />
      <path d="M8 46h48v10H8z" fill="#176B3A" />
      <path d="M12 49h8v4h-8zM24 49h8v4h-8zM36 49h8v4h-8z" fill="#E7F3EA" opacity="0.85" />
      <path
        d="M13 40v-8h9v-5h8v5h5l6 8v4H36v-6h-9v6h-5v-6h-4v6h-5z"
        fill="#FFFFFF"
        opacity="0.94"
      />
      <circle cx="21" cy="41.5" r="4.5" fill="#173B65" stroke="#FFFFFF" strokeWidth="2" />
      <circle cx="39" cy="41.5" r="4.5" fill="#173B65" stroke="#FFFFFF" strokeWidth="2" />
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
