"use client";

import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { useTranslations } from "use-intl";
import type { TmaDetail, TmaSaved } from "@/lib/tma/present";
import { haptic, openLink } from "../../telegram";
import { useMainButton, useTma } from "../../TmaRoot";
import { DeadlineText, ErrorBox, MatchBadge, Spinner, TypeChip } from "../../ui";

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

  return (
    <article className="space-y-3">
      <div className="section space-y-2 p-4">
        <div className="flex flex-wrap items-center gap-1.5">
          <TypeChip type={item.type} />
          <span className="rounded-md bg-tg-hint/15 px-1.5 py-0.5 text-xs font-semibold text-tg-subtitle">{item.level}</span>
          {item.verified ? (
            <span className="rounded-md bg-emerald-500/15 px-1.5 py-0.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">✓ {t("verification.verified")}</span>
          ) : (
            <span className="rounded-md bg-amber-500/15 px-1.5 py-0.5 text-xs font-semibold text-amber-700 dark:text-amber-300">{t("verification.needs_check")}</span>
          )}
        </div>
        <h1 className="text-[21px] leading-tight font-bold">{item.title}</h1>
        {item.short && <p className="text-[15px] text-tg-subtitle">{item.short}</p>}
        <DeadlineText card={item} className="pt-1" />
        {item.deadlineNote && <p className="hint">{item.deadlineNote}</p>}
        {!item.verified && <p className="rounded-xl bg-amber-500/10 px-3 py-2 text-sm">{t("verification.needsCheckHint")}</p>}
      </div>

      <div className="grid grid-cols-1 gap-2">
        <button className="tg-btn bg-tg-button text-tg-button-text" onClick={link(item.applyUrl ?? item.officialUrl)}>
          {item.applyUrl ? t("opp.apply") : t("opp.official")} ↗
        </button>
        {item.applyUrl && (
          <button className="tg-btn bg-tg-section text-tg-link" onClick={link(item.officialUrl)}>{t("opp.official")} ↗</button>
        )}
        {item.saved && (
          <button className="tg-btn bg-tg-section text-tg-text" disabled={busy} onClick={() => void act("remind")} aria-pressed={item.saved.remind}>
            {item.saved.remind ? t("tma.remindOn") : t("tma.remindOff")}
          </button>
        )}
      </div>

      {item.match && (
        <div className="section space-y-2 p-4">
          <MatchBadge score={item.match.score} />
          <ul className="flex flex-wrap gap-1.5">
            {item.reasons.map((r) => (
              <li key={r} className="rounded-md bg-tg-hint/15 px-2 py-1 text-xs">✓ {r}</li>
            ))}
          </ul>
        </div>
      )}

      <dl className="section divide-y divide-tg-separator">
        {item.facts.map(([k, v]) => (
          <div key={k} className="px-4 py-2.5">
            <dt className="text-xs text-tg-hint">{k}</dt>
            <dd className="text-[15px]">{v}</dd>
          </div>
        ))}
      </dl>

      <section className="section p-4">
        <p className="text-[15px] leading-relaxed whitespace-pre-line">{item.description}</p>
        {item.eligibility && (
          <>
            <h2 className="mt-4 font-semibold">{t("opp.eligibility")}</h2>
            <p className="mt-1 text-[15px] leading-relaxed whitespace-pre-line">{item.eligibility}</p>
          </>
        )}
      </section>

      <section className="section p-4">
        <h2 className="font-semibold">{t("opp.sources")}</h2>
        <ul className="mt-1.5 space-y-1">
          {item.sources.map((s) => (
            <li key={s}>
              <button className="text-left text-sm break-all text-tg-link" onClick={link(s)}>{s}</button>
            </li>
          ))}
        </ul>
        {item.lastChecked && <p className="hint mt-2 text-xs">{t("verification.lastChecked", { date: item.lastChecked })}</p>}
        {/^https:/.test(item.siteUrl) && (
          <button className="mt-2 text-sm text-tg-link" onClick={link(item.siteUrl)}>{t("tma.openOnSite")} ↗</button>
        )}
      </section>
    </article>
  );
}
