/** GoChance mark: a radar sweep with a forward arrow. */
export function Logo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden>
      <rect width="32" height="32" rx="9" fill="#1f63e0" />
      <circle cx="16" cy="16" r="9.5" fill="none" stroke="#fff" strokeOpacity=".35" strokeWidth="2" />
      <circle cx="16" cy="16" r="4.5" fill="none" stroke="#fff" strokeOpacity=".6" strokeWidth="2" />
      <path d="M16 16 L24 9" stroke="#ffb020" strokeWidth="3" strokeLinecap="round" />
      <path d="M19.5 8.2 L24.6 8.4 L24.4 13.5" fill="none" stroke="#ffb020" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
