"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { useTranslations } from "use-intl";
import type { TmaDetail, TmaSaved } from "@/lib/tma/present";
import { haptic, openLink } from "../../telegram";
import { useMainButton, useTma } from "../../TmaRoot";
import { IconBell, IconBellOff, IconCheck, IconChevronRight, IconExternal, IconGlobe } from "@/components/icons";
import { TypeLabel } from "@/components/ui/ticket";
import { ErrorBox, MatchBadge, Spinner } from "../../ui";

export default function OpportunityScreen() {
  const t = useTranslations();
  const { slug } = useParams<{ slug: string }>();
  const { api } = useTma();
  const [item, setItem] = useState<TmaDetail | null>(null);
  const [error, setError] = useState<"notFound" | "generic" | null>(null);
  const [busy, setBusy] = useState(false);

  async function load() {
    setError(null);
    try {
      const data = await api<{ item: TmaDetail }>(`/api/tma/opportunities/${encodeURIComponent(slug)}`);
      setItem(data.item);
    } catch (e) {
      setError((e as { status?: number }).status === 404 ? "notFound" : "generic");
    }
  }
  useEffect(() => {
    setItem(null);
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reload only when the opportunity changes
  }, [slug]);

  async function act(action: "toggle" | "remind") {
    if (!item || busy) return;
    setBusy(true);
    try {
      const res = await api<{ saved: TmaSaved | null }>("/api/tma/saved", { method: "POST", body: { action, opportunity_id: item.id } });
      setItem({ ...item, saved: res.saved });
      haptic.success();
    } catch {
      haptic.error();
    } finally {
      setBusy(false);
    }
  }

  useMainButton(item ? { text: item.saved ? t("tma.saved") : t("tma.save"), onClick: () => void act("toggle"), progress: busy } : null);

  if (error === "notFound") return <p className="section p-5 text-center hint">{t("errors.notFound")}</p>;
  if (error) return <ErrorBox onRetry={() => void load()} />;
  if (!item) return <Spinner />;

  const link = (url: string) => () => {
    haptic.select();
    openLink(url);
  };
  const stub = item.deadline.stub;

  return (
    <article className="space-y-3">
      {/* boarding pass */}
      <div className="overflow-hidden rounded-[24px] bg-tg-section">
        <div className="p-5">
          <div className="flex flex-wrap items-center gap-2">
            <TypeLabel type={item.type} label={t(`type.${item.type}`)} />
            {item.match && <MatchBadge score={item.match.score} />}
          </div>
          <h1 className="mt-3 text-[26px] leading-[1.08] font-extrabold tracking-[-0.035em]">{item.title}</h1>
          {item.short && <p className="mt-2 text-[15px] leading-snug text-tg-subtitle">{item.short}</p>}
          <div className="mt-4 flex flex-wrap gap-1.5">
            <span className="rounded-full bg-tg-hint/12 px-2.5 py-1 text-[12px] font-bold text-tg-subtitle">{item.level}</span>
            {item.verified ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-open-soft px-2.5 py-1 text-[12px] font-bold text-open">
                <IconCheck className="size-3.5" /> {t("verification.verified")}
              </span>
            ) : (
              <span className="rounded-full bg-urgent-soft px-2.5 py-1 text-[12px] font-bold text-urgent">{t("verification.needs_check")}</span>
            )}
          </div>
        </div>
        <div className={`relative flex items-center gap-4 px-5 py-4 ${STUB[stub.tone]}`}>
          <span aria-hidden className="absolute inset-x-5 top-0 border-t-[1.5px] border-dashed border-current opacity-30" />
          <span aria-hidden className="absolute -top-2.5 -left-2.5 size-5 rounded-full bg-tg-secondary" />
          <span aria-hidden className="absolute -top-2.5 -right-2.5 size-5 rounded-full bg-tg-secondary" />
          <span className="text-[44px] leading-none font-extrabold tracking-[-0.06em] tabular-nums">{stub.value}</span>
          <span className="min-w-0">
            <span className="block text-[13px] font-bold">{stub.unit}</span>
            <span className="block text-[14px] font-semibold opacity-80">{item.deadline.main}</span>
          </span>
        </div>
      </div>
      {item.deadlineNote && <p className="hint px-1 text-[13px]">{item.deadlineNote}</p>}
      {!item.verified && <p className="rounded-[16px] bg-urgent-soft px-4 py-3 text-[13px] text-urgent">{t("verification.needsCheckHint")}</p>}

      <div className="grid grid-cols-1 gap-2">
        <button className="tg-btn bg-tg-button text-tg-button-text" onClick={link(item.applyUrl ?? item.officialUrl)}>
          {item.applyUrl ? t("opp.apply") : t("opp.official")} <IconExternal className="size-4" />
        </button>
        <div className="grid grid-cols-2 gap-2">
          {item.applyUrl && (
            <button className="tg-btn bg-tg-section text-tg-link" onClick={link(item.officialUrl)}>
              {t("opp.official")}
            </button>
          )}
          {item.saved && (
            <button
              className={`tg-btn ${item.applyUrl ? "" : "col-span-2"} ${item.saved.remind ? "bg-accent/15 text-accent" : "bg-tg-section text-tg-hint"}`}
              disabled={busy}
              onClick={() => void act("remind")}
              aria-pressed={item.saved.remind}
            >
              {item.saved.remind ? <IconBell className="size-[18px]" /> : <IconBellOff className="size-[18px]" />}
              {item.saved.remind ? t("opp.reminding") : t("opp.remind")}
            </button>
          )}
        </div>
      </div>

      <Link href={`/tma/o/${item.slug}/prepare`} onClick={() => haptic.select()} className="section flex items-center gap-3 p-4">
        <span className="grid size-10 shrink-0 place-items-center rounded-[12px] bg-accent/15 text-accent"><IconCheck className="size-5" /></span>
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-extrabold">{t("prepare.button")}</span>
          <span className="hint block text-[12px]">{t("prepare.buttonHint")}</span>
        </span>
        <IconChevronRight className="size-5 shrink-0 text-tg-hint" />
      </Link>

      {item.reasons.length > 0 && (
        <div className="rounded-[20px] bg-open-soft p-4">
          <p className="text-[11px] font-extrabold tracking-[0.12em] text-open uppercase">{t("opp.whyYou")}</p>
          <ul className="mt-2 space-y-1.5">
            {item.reasons.map((r) => (
              <li key={r} className="flex items-center gap-2 text-[14px] font-semibold"><IconCheck className="size-4 shrink-0 text-open" /> {r}</li>
            ))}
          </ul>
        </div>
      )}

      <dl className="grid grid-cols-2 gap-2">
        {item.facts.map(([k, v], i) => (
          <div key={k} className={`rounded-[18px] bg-tg-section px-4 py-3 ${i === 0 || v.length > 28 ? "col-span-2" : ""}`}>
            <dt className="text-[11px] font-bold tracking-[0.06em] text-tg-hint uppercase">{k}</dt>
            <dd className="mt-0.5 text-[15px] font-semibold">{v}</dd>
          </div>
        ))}
      </dl>

      <section className="section p-5">
        <p className="text-[11px] font-extrabold tracking-[0.12em] text-accent uppercase">{t("opp.about")}</p>
        <p className="mt-2 text-[15px] leading-relaxed whitespace-pre-line">{item.description}</p>
        {item.eligibility && (
          <>
            <h2 className="mt-5 text-[18px] font-extrabold tracking-[-0.02em]">{t("opp.eligibility")}</h2>
            <p className="mt-1 text-[15px] leading-relaxed whitespace-pre-line">{item.eligibility}</p>
          </>
        )}
      </section>

      <section className="section p-5">
        <h2 className="text-[18px] font-extrabold tracking-[-0.02em]">{t("opp.sources")}</h2>
        <ul className="mt-2 space-y-1.5">
          {item.sources.map((s) => (
            <li key={s}>
              <button className="flex w-full items-center gap-2 rounded-[12px] bg-tg-secondary px-3 py-2.5 text-left text-[13px] font-semibold text-tg-link" onClick={link(s)}>
                <IconGlobe className="size-4 shrink-0" />
                <span className="min-w-0 truncate">{s.replace(/^https?:\/\//, "")}</span>
              </button>
            </li>
          ))}
        </ul>
        {item.lastChecked && <p className="hint mt-3 text-xs">{t("verification.lastChecked", { date: item.lastChecked })}</p>}
        {/^https:/.test(item.siteUrl) && (
          <button className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-tg-link" onClick={link(item.siteUrl)}>
            {t("tma.openOnSite")} <IconExternal className="size-3.5" />
          </button>
        )}
      </section>
    </article>
  );
}

const STUB: Record<string, string> = {
  urgent: "bg-urgent-soft text-urgent",
  open: "bg-open-soft text-open",
  muted: "bg-tg-hint/10 text-tg-subtitle",
};
