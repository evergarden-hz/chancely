"use client";

import { useTranslations } from "use-intl";
import { IconCalendar, IconCheck, IconExternal } from "@/components/icons";
import type { ExamCard, ExamsView } from "@/lib/exams-view";
import { confirmDialog, haptic } from "../telegram";
import { useMainButton, useTma } from "../TmaRoot";
import { ErrorBox, ScreenTitle, Spinner, useApiData } from "../ui";

type Data = ExamsView & { today: string };

/** Exam calendar in the Mini App: what the applications need, dates, "I'll take it", "I've registered". */
export default function ExamsScreen() {
  const t = useTranslations("exams");
  const { api } = useTma();
  const { data, setData, error, loading, reload } = useApiData<Data>("/api/tma/exams");
  useMainButton(null);

  async function post(body: Record<string, unknown>) {
    try {
      setData(await api<Data>("/api/tma/exams", { method: "POST", body }));
      haptic.success();
    } catch {
      haptic.error();
    }
  }

  if (error) return <ErrorBox onRetry={() => void reload()} />;
  if (loading && !data) return <Spinner />;
  if (!data) return null;
  const needed = data.cards.filter((c) => c.need);

  return (
    <div className="space-y-4">
      <ScreenTitle eyebrow={t("eyebrow")}>{t.rich("titleRich", { em: (c) => <em>{c}</em> })}</ScreenTitle>

      <section className="section p-4">
        <h2 className="text-[16px] font-extrabold">{t("summaryTitle")}</h2>
        {needed.length === 0 ? (
          <p className="hint mt-1 text-[13px]">{t("summaryEmpty")}</p>
        ) : (
          <ul className="mt-2 space-y-2">
            {needed.map((c) => {
              const n = c.need!;
              return (
                <li key={c.test} className="text-[14px]">
                  <p className="flex items-center gap-2 font-bold">
                    {c.name}{n.min !== null && <span className="hint font-semibold">{t("minScore", { min: n.min })}</span>}
                    <span className={`ml-auto rounded-full px-2 py-0.5 text-[11px] ${n.enough ? "bg-open-soft text-open" : "bg-urgent-soft text-urgent"}`}>
                      {n.enough ? t("enough") : n.best === null ? t("noScore") : t("notEnough")}
                    </span>
                  </p>
                  <p className="hint text-[12px]">
                    {t("needIn", { n: n.apps, apps: data.applications })}{n.deadline && ` · ${t("nearest", { date: n.deadline })}`}{n.best !== null && ` · ${t("yourBest", { score: n.best })}`}
                  </p>
                  {!n.enough && n.suggest && <p className="text-[12px] font-bold text-tg-link">{t("suggest", { date: n.suggest.dateText })}</p>}
                </li>
              );
            })}
          </ul>
        )}
        {data.other.length > 0 && <p className="hint mt-2 text-[12px]">{t("otherTests", { list: data.other.map((o) => o.name).join(", ") })}</p>}
      </section>

      {data.cards.map((c) => <Card key={c.test} c={c} today={data.today} post={post} />)}
      <p className="hint px-1 text-[12px]">{t("remindHint")}</p>
    </div>
  );
}

function Card({ c, today, post }: { c: ExamCard; today: string; post: (b: Record<string, unknown>) => Promise<void> }) {
  const t = useTranslations("exams");
  const pick = !c.plan ? "-" : c.plan.session_id ? `s:${c.plan.session_id}` : c.plan.own_date ? "own" : "";
  const choose = (value: string, own_date: string | null = null) =>
    void post({ action: "plan", test: c.test, session_id: value.startsWith("s:") ? value.slice(2) : null, own_date: value === "own" ? own_date ?? today : null });

  return (
    <section className="section p-4">
      <div className="flex items-start justify-between gap-2">
        <h2 className="text-[18px] font-extrabold">{c.name}</h2>
        <a href={c.bookingUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[13px] font-bold text-tg-link">
          {t("book")} <IconExternal className="size-3.5" />
        </a>
      </div>
      <p className="hint mt-1 text-[13px] leading-snug">{c.note}</p>

      {c.schedule === "sessions" ? (
        <ul className="mt-3 space-y-1">
          {c.sessions.slice(0, 5).map((s) => (
            <li key={s.id} className={`flex flex-wrap items-baseline gap-x-2 rounded-[10px] px-2.5 py-1.5 text-[13px] ${c.plan?.session_id === s.id ? "bg-tg-button/10" : "bg-tg-secondary"}`}>
              <IconCalendar className="size-3.5 self-center text-tg-hint" />
              <b>{s.dateText}</b>
              <span className={s.soon ? "font-bold text-urgent" : "hint"}>{s.registration}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="hint mt-3 rounded-[10px] bg-tg-secondary px-2.5 py-1.5 text-[13px]">{t(c.schedule === "on_demand" ? "onDemand" : "annual")}</p>
      )}

      <div className="mt-3 space-y-2">
        {c.plan && (
          <p className="text-[14px] font-bold">{c.plan.dateText ? t("myPlan", { date: c.plan.dateText }) : t("myPlanNoDate")}</p>
        )}
        <div className="flex gap-2">
          <select className="field h-10 flex-1" value={pick} aria-label={t("pickSession")} onChange={(e) => choose(e.target.value, c.plan?.own_date)}>
            {!c.plan && <option value="-" disabled>{t("willTake")}…</option>}
            <option value="">{t("pickNone")}</option>
            {c.sessions.map((s) => <option key={s.id} value={`s:${s.id}`}>{s.dateText}</option>)}
            {c.schedule === "on_demand" && <option value="own">{t("pickOwn")}</option>}
          </select>
          {pick === "own" && (
            <input type="date" className="field h-10 w-auto" min={today} defaultValue={c.plan?.own_date ?? ""} aria-label={t("pickOwn")} onChange={(e) => e.target.value && choose("own", e.target.value)} />
          )}
        </div>
        {c.plan && (
          <div className="flex items-center justify-between gap-2">
            <button onClick={() => void post({ action: "registered", test: c.test, registered: !c.plan!.registered })} className="inline-flex items-center gap-2 text-[14px] font-semibold">
              <span className={`grid size-6 place-items-center rounded-md border-2 ${c.plan.registered ? "border-open bg-open text-white" : "border-tg-hint/40 text-transparent"}`}><IconCheck className="size-3.5" /></span>
              {t("registered")}
            </button>
            <button className="text-[13px] font-bold text-tg-destructive" onClick={async () => (await confirmDialog(t("remove"))) && void post({ action: "remove", test: c.test })}>{t("remove")}</button>
          </div>
        )}
      </div>
      <p className="hint mt-3 text-[11px]">{t("source")}: {new URL(c.source).hostname} · {t("checked", { date: c.verified })}</p>
    </section>
  );
}
