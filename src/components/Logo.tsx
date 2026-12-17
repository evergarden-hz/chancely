/** GoChance mark: a violet tile with a bold lime "go" arrow and an orchid spark. */
export function Logo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden>
      <rect width="32" height="32" rx="10" fill="#3d065f" />
      <path d="M9.5 22.5 21 11M12.5 10.5h9v9" fill="none" stroke="#baf24a" strokeWidth="4.2" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="10" cy="10" r="2.6" fill="#d075ff" />
    </svg>
  );
}

/** Logo + condensed wordmark. */
export function Wordmark({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <Logo className="h-9 w-9" />
      <span className="font-display text-[24px] leading-none font-bold tracking-[-0.005em] text-brand-800 dark:text-ink">GoChance</span>
    </span>
  );
}
