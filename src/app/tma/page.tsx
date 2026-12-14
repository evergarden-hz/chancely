"use client";

import { Fragment, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useTranslations } from "use-intl";
import { IconClose, IconFilters, IconSearch, IconSparkle, TYPE_ICON } from "@/components/icons";
import {
  activeCount,
  activeValues,
  clearFilters,
  filtersToParams,
  GRADES,
  removeValue,
  toggleValue,
  type CatalogFilters,
  type FilterKey,
} from "@/lib/catalog-filters";
import { OPPORTUNITY_FORMATS, OPPORTUNITY_TYPES, SUBJECTS } from "@/lib/constants";
import type { TmaCard, TmaSaved } from "@/lib/tma/present";
import { promoSnoozed, snoozePromo } from "@/lib/pro-promo";
import { haptic, openTelegramLink } from "./telegram";
import { useMainButton, useTma } from "./TmaRoot";
import { Empty, ErrorBox, OpportunityCard } from "./ui";

type Filters = CatalogFilters & { mine?: boolean };
interface Page {
  items: TmaCard[];
  total: number;
  hasMore: boolean;
  sort: "match" | "deadline";
}
type Country = { code: string; name: string };

/** Survives navigation to an opportunity and back (the page component itself unmounts). */
const memory: { filters: Filters; page: Page | null; key: string; scrollY: number; countries: Country[] | null } = {
  filters: {},
  page: null,
  key: "",
  scrollY: 0,
  countries: null,
};

function query(f: Filters, offset = 0): string {
  const p = filtersToParams(f);
  if (f.mine) p.set("mine", "1");
  if (offset) p.set("offset", String(offset));
  return p.toString();
}

const TYPE_TEXT: Record<string, string> = {
  olympiad: "text-olympiad",
  contest_grant: "text-contest",
  summer_program: "text-summer",
  scholarship: "text-scholarship",
};

const TYPE_ON: Record<string, string> = {
  olympiad: "bg-olympiad text-white",
  contest_grant: "bg-contest text-white",
  summer_program: "bg-summer text-white",
  scholarship: "bg-scholarship text-white",
};

/** The quiet Pro card sits after this many catalogue cards (never on top, never a popup). */
const PROMO_AFTER = 6;

function ProPromoCard({ url }: { url: string }) {
  const t = useTranslations("pro");
  const [show, setShow] = useState(false);
  useEffect(() => setShow(!promoSnoozed()), []);
  if (!show) return null;
  return (
    <div className="flex items-start gap-3 rounded-[14px] bg-tg-section px-3.5 py-3 text-[13px] leading-snug">
      <span aria-hidden className="text-[18px]">⭐</span>
      <div className="flex-1">
        <p>
          <b className="font-extrabold">{t("promoTitle")}</b> {t("promoText")}
        </p>
        <div className="mt-2 flex gap-4 font-bold">
          <button type="button" className="text-tg-link" onClick={() => { haptic.select(); openTelegramLink(url); }}>{t("cta")}</button>
          <button type="button" className="text-tg-hint" onClick={() => { snoozePromo(); setShow(false); }}>{t("promoHide")}</button>
        </div>
      </div>
    </div>
  );
}

export default function CatalogScreen() {
  const t = useTranslations();
  const { api, me, setBackHandler, setLanguage } = useTma();
  const [filters, setFilters] = useState<Filters>(memory.filters);
  const [q, setQ] = useState(memory.filters.q ?? "");
  const [page, setPage] = useState<Page | null>(memory.page);
  const [error, setError] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [sheet, setSheet] = useState(false);
  const restored = useRef(false);
  const sentinel = useRef<HTMLDivElement>(null);

  const key = `${me.language}|${query(filters)}`;

  const update = useCallback((next: Filters) => {
    haptic.select();
    memory.filters = next;
    memory.scrollY = 0;
    setFilters(next);
  }, []);

  // Search text → filters, debounced.
  useEffect(() => {
    if ((filters.q ?? "") === q.trim()) return;
    const id = setTimeout(() => update({ ...memory.filters, q: q.trim() || undefined }), 350);
    return () => clearTimeout(id);
  }, [q, filters.q, update]);

  const load = useCallback(async () => {
    setError(false);
    try {
      const data = await api<Page>(`/api/tma/opportunities?${query(memory.filters)}`);
      setPage(data);
      memory.page = data;
      memory.key = key;
    } catch {
      setError(true);
    }
  }, [api, key]);

  useEffect(() => {
    if (memory.page && memory.key === key) return;
    setPage(null);
    void load();
  }, [key, load]);

  // Back from an opportunity: put the list where it was.
  useLayoutEffect(() => {
    if (!restored.current && page && memory.scrollY) window.scrollTo(0, memory.scrollY);
    if (page) restored.current = true;
  }, [page]);
  useEffect(() => {
    const onScroll = () => (memory.scrollY = window.scrollY);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const more = useCallback(async () => {
    if (!page || loadingMore || !page.hasMore) return;
    setLoadingMore(true);
    try {
      const data = await api<Page>(`/api/tma/opportunities?${query(memory.filters, page.items.length)}`);
      const merged = { ...data, items: [...page.items, ...data.items] };
      setPage(merged);
      memory.page = merged;
    } catch {
      setError(true);
    } finally {
      setLoadingMore(false);
    }
  }, [api, page, loadingMore]);

  // Infinite scroll: load the next 20 when the end of the list comes into view.
  useEffect(() => {
    const el = sentinel.current;
    if (!el) return;
    const io = new IntersectionObserver((e) => e[0]?.isIntersecting && void more(), { rootMargin: "400px" });
    io.observe(el);
    return () => io.disconnect();
  }, [more]);

  async function toggleSave(card: TmaCard) {
    const optimistic: TmaSaved | null = card.saved ? null : { status: "interested", remind: true, result: null, notes: null };
    const patch = (saved: TmaSaved | null) =>
      setPage((p) => {
        if (!p) return p;
        const next = { ...p, items: p.items.map((c) => (c.id === card.id ? { ...c, saved } : c)) };
        memory.page = next;
        return next;
      });
    patch(optimistic);
    try {
      const res = await api<{ saved: TmaSaved | null }>("/api/tma/saved", { method: "POST", body: { action: "toggle", opportunity_id: card.id } });
      patch(res.saved);
      haptic.success();
    } catch {
      patch(card.saved);
      haptic.error();
    }
  }

  const sort = filters.sort ?? page?.sort ?? (me.hasProfile ? "match" : "deadline");
  const types = new Set<string>(filters.type ?? []);
  const sheetCount = activeCount({ ...filters, type: undefined });
  const hello = me.firstName ? t("tma.hello", { name: me.firstName }) : t("tma.helloAnon");

  useMainButton(null);
  const closeSheet = useCallback(() => setSheet(false), []);

  return (
    <div className="space-y-4">
      <header className="relative px-1 pt-1">
        <select
          aria-label={t("nav.language")}
          value={me.language}
          onChange={(e) => void setLanguage(e.target.value)}
          className="absolute top-0 right-0 appearance-none rounded-full bg-tg-section px-3 py-1.5 text-[12px] font-bold tracking-wide text-tg-hint uppercase"
        >
          <option value="uz">UZ</option>
          <option value="ru">RU</option>
          <option value="en">EN</option>
        </select>
        <p className="text-[15px] text-tg-hint">{hello}</p>
        <h1 className="mt-1 text-[36px] leading-[1] font-extrabold tracking-[-0.02em] [&_em]:font-display [&_em]:font-medium [&_em]:tracking-[-0.02em] [&_em]:text-tg-accent">{t.rich("tma.headline", { em: (c) => <em>{c}</em> })}</h1>
      </header>

      <div className="flex gap-2">
        <label className="relative flex-1">
          <span className="sr-only">{t("catalog.search")}</span>
          <IconSearch className="pointer-events-none absolute top-1/2 left-3.5 size-[18px] -translate-y-1/2 text-tg-hint" />
          <input
            type="search"
            enterKeyHint="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={t("catalog.search")}
            className="h-12 w-full rounded-2xl bg-tg-section pr-3 pl-10 text-[15px] text-tg-text outline-none placeholder:text-tg-hint"
          />
        </label>
        <button
          type="button"
          onClick={() => {
            haptic.select();
            setSheet(true);
          }}
          className="relative grid size-12 shrink-0 place-items-center rounded-2xl bg-tg-section text-tg-text"
          aria-label={t("catalog.filters")}
        >
          <IconFilters className="size-[22px]" />
          {sheetCount > 0 && (
            <span className="absolute -top-1 -right-1 grid size-5 place-items-center rounded-full bg-tg-button text-[11px] font-bold text-tg-button-text tabular-nums">{sheetCount}</span>
          )}
        </button>
      </div>

      <div className="-mx-4 grid auto-cols-[minmax(132px,1fr)] grid-flow-col gap-2 overflow-x-auto px-4 [scrollbar-width:none]">
        {OPPORTUNITY_TYPES.map((ty) => {
          const Icon = TYPE_ICON[ty];
          const on = types.has(ty);
          return (
            <button
              key={ty}
              type="button"
              aria-pressed={on}
              onClick={() => update(toggleValue(filters, "type", ty))}
              className={`flex flex-col items-start gap-6 rounded-[20px] p-3.5 text-left transition-colors ${on ? TYPE_ON[ty] : "bg-tg-section text-tg-text"}`}
            >
              <Icon className={`size-6 ${on ? "" : TYPE_TEXT[ty]}`} />
              <span className="text-[14px] leading-tight font-bold tracking-[-0.01em]">{t(`typePlural.${ty}`)}</span>
            </button>
          );
        })}
      </div>

      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none]">
        {me.hasProfile && (
          <div className="flex shrink-0 rounded-full bg-tg-section p-1">
            {(["match", "deadline"] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => update({ ...filters, sort: s })}
                className={`inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-[13px] font-semibold whitespace-nowrap ${sort === s ? "bg-tg-button text-tg-button-text" : "text-tg-hint"}`}
              >
                {s === "match" && <IconSparkle className="size-3.5" />}
                {s === "match" ? t("tma.forYou") : t("tma.byDeadline")}
              </button>
            ))}
          </div>
        )}
        {me.grade && <Quick on={!!filters.mine} label={t("tma.myGrade")} onClick={() => update({ ...filters, mine: !filters.mine })} />}
        <Quick on={filters.budget === "free"} label={t("catalog.budgetFree")} onClick={() => update(toggleValue(filters, "budget", "free"))} />
        <Quick on={filters.deadline === "month"} label={t("catalog.deadlineMonth")} onClick={() => update(toggleValue(filters, "deadline", "month"))} />
      </div>

      <ActiveRow filters={filters} update={update} />

      {!me.hasProfile && (
        <p className="flex gap-2.5 rounded-2xl border border-dashed border-tg-hint/40 px-3.5 py-3 text-[13px] leading-snug text-tg-subtitle">
          <IconSparkle className="mt-0.5 size-4 shrink-0 text-tg-accent" />
          {t("tma.profileHint")}
        </p>
      )}

      {error && !page ? (
        <ErrorBox onRetry={() => void load()} />
      ) : !page ? (
        <Skeleton />
      ) : page.items.length === 0 ? (
        <Empty
          icon={<IconSearch />}
          text={t("catalog.empty")}
          action={<button className="tg-btn bg-tg-button text-tg-button-text" onClick={() => update(clearFilters(filters))}>{t("catalog.reset")}</button>}
        />
      ) : (
        <>
          <p className="px-1 text-[13px] font-bold tracking-[0.08em] text-tg-hint uppercase">{t("catalog.found", { count: page.total })}</p>
          <div className="space-y-2.5">
            {page.items.map((c, i) => (
              <Fragment key={c.id}>
                <OpportunityCard card={c} onToggleSave={() => void toggleSave(c)} />
                {i === PROMO_AFTER - 1 && !me.pro && me.proUrl && <ProPromoCard url={me.proUrl} />}
              </Fragment>
            ))}
          </div>
          <div ref={sentinel} aria-hidden />
          {page.hasMore && (
            <button className="tg-btn w-full bg-tg-section text-tg-link" disabled={loadingMore} onClick={() => void more()}>
              {loadingMore ? "…" : t("tma.loadMore")}
            </button>
          )}
        </>
      )}

      {sheet && (
        <FilterSheet
          initial={filters}
          onClose={closeSheet}
          onApply={(f) => {
            update(f);
            setSheet(false);
          }}
          setBackHandler={setBackHandler}
        />
      )}
    </div>
  );
}

function Quick({ on, label, onClick }: { on: boolean; label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={`shrink-0 rounded-full px-3.5 py-2 text-[13px] font-semibold whitespace-nowrap transition-colors ${on ? "bg-tg-button text-tg-button-text" : "bg-tg-section text-tg-text"}`}
    >
      {label}
    </button>
  );
}

function useLabels() {
  const t = useTranslations();
  return (key: FilterKey, value: string, countries: Country[] | null): string => {
    switch (key) {
      case "type":
        return t(`typePlural.${value}`);
      case "subject":
        return t(`subject.${value}`);
      case "format":
        return t(`format.${value}`);
      case "grade":
        return t("catalog.gradeN", { grade: Number(value) });
      case "budget":
        return value === "free" ? t("catalog.budgetFree") : t("catalog.budgetFull");
      case "deadline":
        return value === "month" ? t("catalog.deadlineMonth") : t("catalog.deadline3");
      case "country":
        return countries?.find((c) => c.code === value)?.name ?? value;
    }
  };
}

/** Chips for values picked in the sheet (types are already visible above). */
function ActiveRow({ filters, update }: { filters: Filters; update: (f: Filters) => void }) {
  const t = useTranslations();
  const label = useLabels();
  const active = activeValues(filters).filter((a) => a.key !== "type");
  if (!active.length) return null;
  return (
    <div className="flex flex-wrap gap-1.5">
      {active.map(({ key, value }) => (
        <button
          key={`${key}:${value}`}
          type="button"
          onClick={() => update(removeValue(filters, key, value))}
          className="inline-flex items-center gap-1 rounded-full bg-tg-button/12 py-1 pr-2 pl-3 text-[13px] font-medium text-tg-link"
          aria-label={`${t("catalog.removeFilter")}: ${label(key, value, memory.countries)}`}
        >
          {label(key, value, memory.countries)}
          <IconClose className="size-3.5" />
        </button>
      ))}
    </div>
  );
}

function FilterSheet({
  initial,
  onClose,
  onApply,
  setBackHandler,
}: {
  initial: Filters;
  onClose: () => void;
  onApply: (f: Filters) => void;
  setBackHandler: (h: (() => void) | null) => void;
}) {
  const t = useTranslations();
  const { api } = useTma();
  const label = useLabels();
  const [draft, setDraft] = useState<Filters>(initial);
  const [count, setCount] = useState<number | null>(null);
  const [countries, setCountries] = useState<Country[] | null>(memory.countries);

  useEffect(() => {
    setBackHandler(onClose);
    document.documentElement.style.overflow = "hidden";
    return () => {
      setBackHandler(null);
      document.documentElement.style.overflow = "";
    };
  }, [onClose, setBackHandler]);

  useEffect(() => {
    if (countries) return;
    api<{ items: Country[] }>("/api/tma/countries")
      .then((r) => {
        memory.countries = r.items;
        setCountries(r.items);
      })
      .catch(() => undefined);
  }, [api, countries]);

  // Live "Show N" on the Telegram MainButton.
  useEffect(() => {
    setCount(null);
    const id = setTimeout(() => {
      api<Page>(`/api/tma/opportunities?${query(draft)}`)
        .then((r) => setCount(r.total))
        .catch(() => undefined);
    }, 250);
    return () => clearTimeout(id);
  }, [api, draft]);

  useMainButton({
    text: count === null ? t("catalog.apply") : t("catalog.show", { count }),
    progress: count === null,
    active: count !== 0,
    onClick: () => {
      haptic.success();
      onApply(draft);
    },
  });

  const toggle = (key: FilterKey, value: string) => {
    haptic.select();
    setDraft((d) => toggleValue(d, key, value));
  };
  const picked = (key: FilterKey, value: string) => activeValues(draft).some((a) => a.key === key && a.value === value);

  const groups: { key: FilterKey; title: string; values: string[] }[] = [
    { key: "deadline", title: t("catalog.deadline"), values: ["month", "3months"] },
    { key: "budget", title: t("catalog.budget"), values: ["free", "full"] },
    { key: "grade", title: t("catalog.grade"), values: GRADES.map(String) },
    { key: "subject", title: t("catalog.subject"), values: [...SUBJECTS].sort((a, b) => t(`subject.${a}`).localeCompare(t(`subject.${b}`))) },
    { key: "format", title: t("catalog.format"), values: [...OPPORTUNITY_FORMATS] },
    { key: "country", title: t("catalog.country"), values: countries?.map((c) => c.code) ?? [] },
  ];

  return (
    <div className="fixed inset-0 z-40" role="dialog" aria-modal="true" aria-label={t("catalog.filters")}>
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div className="absolute inset-x-0 bottom-0 flex max-h-[90dvh] flex-col rounded-t-[26px] bg-tg-secondary">
        <span className="mx-auto mt-2.5 block h-1 w-10 rounded-full bg-tg-hint/40" aria-hidden />
        <div className="flex items-center justify-between px-4 pt-3 pb-2">
          <h2 className="text-[26px] font-extrabold tracking-[-0.035em]">{t("catalog.filters")}</h2>
          <button type="button" onClick={() => setDraft(clearFilters(draft))} className="px-2 py-1 text-[15px] font-medium text-tg-link">
            {t("catalog.reset")}
          </button>
        </div>
        <div className="flex-1 space-y-5 overflow-y-auto px-4 pb-6">
          {groups.map((g) =>
            g.values.length ? (
              <section key={g.key}>
                <h3 className="mb-2 px-1 text-[12px] font-semibold tracking-[0.08em] text-tg-hint uppercase">{g.title}</h3>
                <div className="flex flex-wrap gap-1.5">
                  {g.values.map((v) => {
                    const on = picked(g.key, v);
                    return (
                      <button
                        key={v}
                        type="button"
                        aria-pressed={on}
                        onClick={() => toggle(g.key, v)}
                        className={`rounded-full px-3.5 py-2 text-[14px] font-medium transition-colors ${on ? "bg-tg-button text-tg-button-text" : "bg-tg-section text-tg-text"}`}
                      >
                        {label(g.key, v, countries)}
                      </button>
                    );
                  })}
                </div>
              </section>
            ) : null,
          )}
        </div>
      </div>
    </div>
  );
}

function Skeleton() {
  return (
    <div className="space-y-2.5" aria-hidden>
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="flex h-[118px] overflow-hidden rounded-[20px] bg-tg-section">
          <div className="w-[76px] animate-pulse bg-tg-hint/10" />
          <div className="flex-1 space-y-2.5 p-3.5">
            <div className="h-3 w-24 animate-pulse rounded bg-tg-hint/15" />
            <div className="h-4 w-4/5 animate-pulse rounded bg-tg-hint/15" />
            <div className="h-3 w-1/2 animate-pulse rounded bg-tg-hint/10" />
          </div>
        </div>
      ))}
    </div>
  );
}
