"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useTranslations } from "use-intl";
import { OPPORTUNITY_TYPES, SUBJECTS } from "@/lib/constants";
import type { TmaCard, TmaSaved } from "@/lib/tma/present";
import { haptic } from "./telegram";
import { useMainButton, useTma } from "./TmaRoot";
import { Empty, ErrorBox, OpportunityCard, Spinner } from "./ui";

interface Filters {
  q: string;
  type: string;
  subject: string;
  budget: "" | "free";
  deadline: "" | "month" | "3months";
  mine: boolean;
  sort: "" | "match" | "deadline";
}
interface Page {
  items: TmaCard[];
  total: number;
  hasMore: boolean;
  sort: "match" | "deadline";
}

const EMPTY: Filters = { q: "", type: "", subject: "", budget: "", deadline: "", mine: false, sort: "" };

/** Survives navigation to an opportunity and back (the page component itself unmounts). */
const memory: { filters: Filters; page: Page | null; key: string; scrollY: number } = { filters: EMPTY, page: null, key: "", scrollY: 0 };

function query(f: Filters, offset: number): string {
  const p = new URLSearchParams();
  if (f.q.trim()) p.set("q", f.q.trim());
  if (f.type) p.set("type", f.type);
  if (f.subject) p.set("subject", f.subject);
  if (f.budget) p.set("budget", f.budget);
  if (f.deadline) p.set("deadline", f.deadline);
  if (f.mine) p.set("mine", "1");
  if (f.sort) p.set("sort", f.sort);
  if (offset) p.set("offset", String(offset));
  return p.toString();
}

export default function CatalogScreen() {
  const t = useTranslations();
  const { api, me, setLanguage } = useTma();
  const [filters, setFilters] = useState<Filters>(memory.filters);
  const [debouncedQ, setDebouncedQ] = useState(memory.filters.q);
  const [page, setPage] = useState<Page | null>(memory.page);
  const [error, setError] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const restored = useRef(false);

  useMainButton(null);

  useEffect(() => {
    const id = setTimeout(() => setDebouncedQ(filters.q), 350);
    return () => clearTimeout(id);
  }, [filters.q]);

  const effective = { ...filters, q: debouncedQ };
  const key = `${me.language}|${query(effective, 0)}`;

  const load = useCallback(async () => {
    setError(false);
    try {
      const data = await api<Page>(`/api/tma/opportunities?${query({ ...memory.filters, q: debouncedQ }, 0)}`);
      setPage(data);
      memory.page = data;
      memory.key = key;
    } catch {
      setError(true);
    }
  }, [api, debouncedQ, key]);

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

  function update(patch: Partial<Filters>) {
    haptic.select();
    const next = { ...filters, ...patch };
    memory.filters = next;
    memory.scrollY = 0;
    setFilters(next);
  }

  async function more() {
    if (!page) return;
    setLoadingMore(true);
    try {
      const data = await api<Page>(`/api/tma/opportunities?${query(effective, page.items.length)}`);
      const merged = { ...data, items: [...page.items, ...data.items] };
      setPage(merged);
      memory.page = merged;
    } catch {
      setError(true);
    } finally {
      setLoadingMore(false);
    }
  }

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

  const sort = filters.sort || page?.sort || (me.hasProfile ? "match" : "deadline");
  const pill = (on: boolean) => `pill ${on ? "bg-tg-button text-tg-button-text" : "bg-tg-section text-tg-text"}`;

  return (
    <div className="space-y-3">
      <header className="flex items-center justify-between gap-2 px-1">
        <h1 className="text-[22px] font-bold">GoChance</h1>
        <select
          aria-label={t("nav.language")}
          value={me.language}
          onChange={(e) => void setLanguage(e.target.value)}
          className="rounded-lg bg-tg-section px-2 py-1 text-sm font-semibold text-tg-text"
        >
          <option value="uz">UZ</option>
          <option value="ru">RU</option>
          <option value="en">EN</option>
        </select>
      </header>

      <input
        type="search"
        enterKeyHint="search"
        value={filters.q}
        onChange={(e) => {
          memory.filters = { ...filters, q: e.target.value };
          setFilters(memory.filters);
        }}
        placeholder={t("catalog.search")}
        className="field"
      />

      <div className="-mx-3 flex gap-2 overflow-x-auto px-3 pb-0.5 [scrollbar-width:none]">
        <button className={pill(!filters.type)} onClick={() => update({ type: "" })}>{t("catalog.all")}</button>
        {OPPORTUNITY_TYPES.map((ty) => (
          <button key={ty} className={pill(filters.type === ty)} onClick={() => update({ type: filters.type === ty ? "" : ty })}>
            {t(`typePlural.${ty}`)}
          </button>
        ))}
      </div>

      <div className="-mx-3 flex gap-2 overflow-x-auto px-3 pb-0.5 [scrollbar-width:none]">
        {me.hasProfile && (
          <button className={pill(sort === "match")} onClick={() => update({ sort: sort === "match" ? "deadline" : "match" })}>
            {sort === "match" ? `✨ ${t("tma.forYou")}` : `📅 ${t("tma.byDeadline")}`}
          </button>
        )}
        {me.grade && (
          <button className={pill(filters.mine)} onClick={() => update({ mine: !filters.mine })}>{t("tma.myGrade")}</button>
        )}
        <button className={pill(filters.budget === "free")} onClick={() => update({ budget: filters.budget === "free" ? "" : "free" })}>
          {t("catalog.budgetFree")}
        </button>
        <button
          className={pill(!!filters.deadline)}
          onClick={() => update({ deadline: filters.deadline === "" ? "month" : filters.deadline === "month" ? "3months" : "" })}
        >
          ⏳ {filters.deadline === "3months" ? t("catalog.deadline3") : t("catalog.deadlineMonth")}
        </button>
        <select
          aria-label={t("catalog.subject")}
          value={filters.subject}
          onChange={(e) => update({ subject: e.target.value })}
          className={`${pill(!!filters.subject)} appearance-none pr-3`}
        >
          <option value="">{t("catalog.subject")}: {t("catalog.all")}</option>
          {SUBJECTS.map((s) => (
            <option key={s} value={s}>{t(`subject.${s}`)}</option>
          ))}
        </select>
      </div>

      {!me.hasProfile && <p className="section px-3.5 py-3 text-sm text-tg-subtitle">💡 {t("tma.profileHint")}</p>}

      {error && !page ? (
        <ErrorBox onRetry={() => void load()} />
      ) : !page ? (
        <Spinner />
      ) : page.items.length === 0 ? (
        <Empty icon="🔍" text={t("catalog.empty")} action={<button className="tg-btn bg-tg-button text-tg-button-text" onClick={() => update(EMPTY)}>{t("catalog.reset")}</button>} />
      ) : (
        <>
          <p className="hint px-1">{t("catalog.results", { count: page.total })}</p>
          <div className="space-y-2.5">
            {page.items.map((c) => (
              <OpportunityCard key={c.id} card={c} onToggleSave={() => void toggleSave(c)} />
            ))}
          </div>
          {page.hasMore && (
            <button className="tg-btn w-full bg-tg-section text-tg-link" disabled={loadingMore} onClick={() => void more()}>
              {loadingMore ? "…" : t("tma.loadMore")}
            </button>
          )}
        </>
      )}
    </div>
  );
}
