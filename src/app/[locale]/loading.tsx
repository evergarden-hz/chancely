/** Shown instantly while a page's data loads, so a tap on a link feels answered at once. */
export default function Loading() {
  return (
    <div className="container-page flex justify-center py-24" role="status" aria-live="polite">
      <span className="h-8 w-8 animate-spin rounded-full border-[3px] border-brand-600/25 border-t-brand-600" />
    </div>
  );
}
