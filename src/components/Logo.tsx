/**
 * GoChance mark: a hand-drawn loop circling a lime dot — "we circle the chance for you".
 * The loop follows the text colour; the dot is always the brand lime.
 */
export function Logo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden>
      <path
        d="M22.5 5.2C15.8 2.6 5.6 5 4.2 14.2 2.9 22.6 10 28.4 17.6 27.6 25.3 26.8 29.4 20.4 27.9 13.6 26.6 7.6 20.6 4.4 14.2 5.6"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <circle cx="16" cy="16.4" r="5.2" fill="#d4fa64" />
      <circle cx="16" cy="16.4" r="5.2" fill="none" stroke="currentColor" strokeWidth="1.2" />
    </svg>
  );
}

/** Logo + wordmark: "Go" upright, "Chance" in serif italic. */
export function Wordmark({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <Logo className="h-8 w-8" />
      <span className="font-serif text-[22px] leading-none tracking-[-0.02em]">
        Go<span className="italic">Chance</span>
      </span>
    </span>
  );
}
