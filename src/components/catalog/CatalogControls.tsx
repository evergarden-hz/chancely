"use client";

/**
 * Website catalog controls: search, filter panel (sidebar on desktop, sheet on phones), active chips, sort.
 * Every change updates the URL right away; the server page re-renders the results.
 */
import { createContext, useContext, useEffect, useRef, useState, useTransition, type ReactNode } from "react";
import { IconChevronDown, IconClose, IconFilters, IconSearch, TYPE_ICON } from "@/components/icons";
import { usePathname, useRouter } from "@/i18n/navigation";
import {
  activeCount,
  activeValues,
  clearFilters,
  filtersToParams,
  removeValue,
  toggleValue,
  type CatalogFilters,
  type FilterKey,
} from "@/lib/catalog-filters";

export type Option = [value: string, label: string];
export interface FilterGroup {
  key: FilterKey;
  title: string;
  options: Option[];
  /** Show this many, then "more". */
  fold?: number;
}
export interface ControlLabels {
  search: string;
  filters: string;
  clearAll: string;
  close: string;
  show: string;
  remove: string;
  sortDeadline: string;
  sortMatch: string;
  sortMatchHint: string;
}

interface Nav {
  filters: CatalogFilters;
  pending: boolean;
  go: (next: CatalogFilters) => void;
}
const NavCtx = createContext<Nav | null>(null);
const useNav = () => {
  const n = useContext(NavCtx);
  if (!n) throw new Error("CatalogNav missing");
  return n;
};

export function CatalogNav({ filters, children }: { filters: CatalogFilters; children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [pending, start] = useTransition();
  const go = (next: CatalogFilters) => {
    const qs = filtersToParams(next).toString();
    start(() => router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false }));
  };
  return <NavCtx.Provider value={{ filters, pending, go }}>{children}</NavCtx.Provider>;
}

/** Results area: dims while the next page of results is on its way. */
export function Results({ children }: { children: ReactNode }) {
  const { pending } = useNav();
  return <div className={`transition-opacity duration-200 ${pending ? "opacity-50" : ""}`} aria-busy={pending}>{children}</div>;
}

export function SearchBox({ label }: { label: string }) {
  const { filters, go } = useNav();
  const [q, setQ] = useState(filters.q ?? "");
  const first = useRef(true);
  useEffect(() => {
    if (first.current) return void (first.current = false);
    const id = setTimeout(() => go({ ...filters, q: q.trim() || undefined }), 400);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);
  return (
    <label className="relative block">
      <span className="sr-only">{label}</span>
      <IconSearch className="pointer-events-none absolute top-1/2 left-5 size-5 -translate-y-1/2 text-stone-400" />
      <input
        type="search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder={label}
        maxLength={100}
        enterKeyHint="search"
        className="h-14 w-full rounded-[18px] bg-surface pr-4 pl-13 text-[16px] shadow-[0_1px_2px_rgb(15_31_25/0.05),0_12px_32px_-18px_rgb(15_31_25/0.2)] ring-1 ring-stone-900/[0.06] outline-none placeholder:text-stone-400 focus:border-brand-600 focus:ring-4 focus:ring-brand-600/10"
      />
    </label>
  );
}

/** Big type switches above the results: several can be on. */
export function TypeSwitches({ options }: { options: Option[] }) {
  const { filters, go } = useNav();
  const on = new Set<string>(filters.type ?? []);
  const tone: Record<string, string> = {
    olympiad: "data-[on=true]:bg-olympiad data-[on=true]:border-olympiad",
    contest_grant: "data-[on=true]:bg-contest data-[on=true]:border-contest",
    summer_program: "data-[on=true]:bg-summer data-[on=true]:border-summer",
    scholarship: "data-[on=true]:bg-scholarship data-[on=true]:border-scholarship",
  };
  return (
    <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0">
      {options.map(([v, label]) => {
        const Icon = TYPE_ICON[v as keyof typeof TYPE_ICON];
        return (
          <button
            key={v}
            type="button"
            data-on={on.has(v)}
            aria-pressed={on.has(v)}
            onClick={() => go(toggleValue(filters, "type", v))}
            className={`inline-flex shrink-0 items-center gap-2 rounded-[14px] border border-transparent bg-surface py-2.5 pr-4 pl-3 text-sm font-bold text-ink shadow-[0_1px_2px_rgb(15_31_25/0.05),0_0_0_1px_rgb(15_31_25/0.06)] transition-colors hover:bg-stone-50 data-[on=true]:text-white data-[on=true]:shadow-none ${tone[v] ?? ""}`}
          >
            {Icon && <Icon className="size-[18px]" />}
            {label}
          </button>
        );
      })}
    </div>
  );
}

function Group({ group }: { group: FilterGroup }) {
  const { filters, go } = useNav();
  const [open, setOpen] = useState(false);
  const picked = new Set<string>(activeValues(filters).filter((a) => a.key === group.key).map((a) => a.value));
  const fold = group.fold ?? Infinity;
  // Keep picked values visible even when folded.
  const shown = open || group.options.length <= fold ? group.options : group.options.filter(([v], i) => i < fold || picked.has(v));
  return (
    <fieldset className="border-t border-stone-100 py-4 first:border-t-0 first:pt-0 last:pb-0">
      <legend className="float-left mb-3 w-full text-[12px] font-extrabold text-ink">{group.title}</legend>
      <div className="clear-left flex flex-wrap gap-1.5">
        {shown.map(([v, label]) => {
          const on = picked.has(v);
          return (
            <button
              key={v}
              type="button"
              aria-pressed={on}
              onClick={() => go(toggleValue(filters, group.key, v))}
              className={`rounded-[10px] border px-3 py-1.5 text-[13px] font-semibold transition-colors ${
                on ? "border-brand-700 bg-brand-700 text-white" : "border-stone-200 bg-stone-50 text-stone-700 hover:border-stone-300 hover:bg-surface"
              }`}
            >
              {label}
            </button>
          );
        })}
      </div>
      {group.options.length > fold && (
        <button type="button" onClick={() => setOpen(!open)} className="mt-2 inline-flex items-center gap-1 text-[13px] font-semibold text-brand-700 dark:text-brand-300">
          {open ? "−" : `+${group.options.length - fold}`}
          <IconChevronDown className={`size-4 transition-transform ${open ? "rotate-180" : ""}`} />
        </button>
      )}
    </fieldset>
  );
}

export function FilterPanel({ groups }: { groups: FilterGroup[] }) {
  return <div>{groups.map((g) => <Group key={g.key} group={g} />)}</div>;
}

/** Phone: "Filters · N" button and a bottom sheet with the same panel. */
export function FilterSheet({ groups, labels, total }: { groups: FilterGroup[]; labels: ControlLabels; total: string }) {
  const { filters, go, pending } = useNav();
  const [open, setOpen] = useState(false);
  const n = activeCount({ ...filters, type: undefined });
  useEffect(() => {
    document.documentElement.style.overflow = open ? "hidden" : "";
    return () => void (document.documentElement.style.overflow = "");
  }, [open]);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex h-11 items-center gap-2 rounded-[14px] bg-surface px-4 text-sm font-bold text-ink shadow-[0_1px_2px_rgb(15_31_25/0.05),0_0_0_1px_rgb(15_31_25/0.06)] lg:hidden"
      >
        <IconFilters className="size-[18px]" />
        {labels.filters}
        {n > 0 && <span className="grid size-5 place-items-center rounded-full bg-brand-700 text-[11px] text-white tabular-nums">{n}</span>}
      </button>
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label={labels.filters}>
          <div className="absolute inset-0 bg-black/50 backdrop-blur-[2px]" onClick={() => setOpen(false)} />
          <div className="absolute inset-x-0 bottom-0 flex max-h-[88dvh] flex-col rounded-t-[28px] bg-paper shadow-2xl">
            <span className="mx-auto mt-2.5 mb-2 block h-1 w-10 rounded-full bg-stone-300" aria-hidden />
            <div className="flex items-center justify-between px-5 pb-3">
              <h2 className="text-2xl font-extrabold tracking-[-0.03em]">{labels.filters}</h2>
              <button type="button" onClick={() => setOpen(false)} className="grid size-10 place-items-center rounded-full bg-stone-200/70" aria-label={labels.close}>
                <IconClose className="size-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-5 pb-4">
              <FilterPanel groups={groups} />
            </div>
            <div className="flex gap-2 border-t border-stone-200 bg-paper px-5 pt-3 pb-[max(12px,env(safe-area-inset-bottom))]">
              <button type="button" onClick={() => go(clearFilters(filters))} className="btn-secondary h-12 rounded-full px-5">
                {labels.clearAll}
              </button>
              <button type="button" onClick={() => setOpen(false)} className="btn-primary h-12 flex-1 rounded-full text-[15px]" disabled={pending}>
                {total}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

/** Picked values as removable chips + "clear all". */
export function ActiveChips({ labelOf, labels }: { labelOf: Record<string, string>; labels: ControlLabels }) {
  const { filters, go } = useNav();
  const active = activeValues(filters);
  if (!active.length) return null;
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {active.map(({ key, value }) => (
        <button
          key={`${key}:${value}`}
          type="button"
          onClick={() => go(removeValue(filters, key, value))}
          className="inline-flex items-center gap-1 rounded-full bg-brand-50 py-1 pr-2 pl-3 text-[13px] font-medium text-brand-800 dark:text-brand-300 ring-1 ring-brand-200 hover:bg-brand-100"
          aria-label={`${labels.remove}: ${labelOf[`${key}:${value}`] ?? value}`}
        >
          {labelOf[`${key}:${value}`] ?? value}
          <IconClose className="size-3.5" />
        </button>
      ))}
      <button type="button" onClick={() => go(clearFilters(filters))} className="px-2 text-[13px] font-semibold text-stone-500 underline-offset-4 hover:text-ink hover:underline">
        {labels.clearAll}
      </button>
    </div>
  );
}

export function SortSwitch({ labels, canMatch }: { labels: ControlLabels; canMatch: boolean }) {
  const { filters, go } = useNav();
  const sort = filters.sort ?? "deadline";
  const item = (v: "deadline" | "match", label: string, disabled = false) => (
    <button
      type="button"
      disabled={disabled}
      title={disabled ? labels.sortMatchHint : undefined}
      aria-pressed={sort === v}
      onClick={() => go({ ...filters, sort: v === "deadline" ? undefined : v })}
      className={`rounded-[10px] px-3 py-1.5 text-[13px] font-bold whitespace-nowrap sm:px-3.5 transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
        sort === v ? "bg-brand-700 text-white" : "text-stone-500 hover:text-ink"
      }`}
    >
      {label}
    </button>
  );
  return (
    <div className="inline-flex rounded-[14px] bg-surface p-1 shadow-[0_1px_2px_rgb(15_31_25/0.05),0_0_0_1px_rgb(15_31_25/0.06)]">
      {item("deadline", labels.sortDeadline)}
      {item("match", labels.sortMatch, !canMatch)}
    </div>
  );
}
