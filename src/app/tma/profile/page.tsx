"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useTranslations } from "use-intl";
import type { TmaProfile } from "@/app/api/tma/profile/route";
import { IconCheck, IconChevronRight, IconFile } from "@/components/icons";
import { BUDGET_PREFERENCES, ENGLISH_LEVELS, SUBJECTS, USER_GOALS, UZ_REGIONS } from "@/lib/constants";
import type { TmaMe } from "@/lib/tma/present";
import { haptic } from "../telegram";
import { ApiError, useMainButton, useTma } from "../TmaRoot";
import { ErrorBox, ScreenTitle, Spinner, useApiData } from "../ui";

type Editable = Omit<TmaProfile, "firstName" | "username">;
type ListKey = "interests" | "goals" | "target_countries";

export default function ProfileScreen() {
  const t = useTranslations();
  const { api, me, setMe } = useTma();
  const { data, error, loading, reload } = useApiData<{ profile: TmaProfile; countries: { code: string; name: string }[] }>("/api/tma/profile");
  const [draft, setDraft] = useState<Editable | null>(null);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<"saved" | "error" | null>(null);
  const [allCountries, setAllCountries] = useState(false);

  useEffect(() => {
    if (!data) return;
    const { firstName: _f, username: _u, ...rest } = data.profile;
    void _f;
    void _u;
    setDraft(rest);
  }, [data]);

  const dirty = useMemo(() => {
    if (!data || !draft) return false;
    const { firstName: _f, username: _u, ...base } = data.profile;
    void _f;
    void _u;
    return JSON.stringify(base) !== JSON.stringify(draft);
  }, [data, draft]);

  async function save() {
    if (!draft || saving) return;
    setSaving(true);
    setStatus(null);
    try {
      const res = await api<{ profile: TmaProfile; me: TmaMe }>("/api/tma/profile", { method: "PUT", body: draft });
      setMe(res.me);
      await reload();
      setStatus("saved");
      haptic.success();
    } catch (e) {
      setStatus("error");
      haptic.error();
      if (e instanceof ApiError && e.status === 401) return;
    } finally {
      setSaving(false);
    }
  }

  useMainButton(dirty ? { text: t("profile.save"), onClick: () => void save(), progress: saving } : null);

  if (error) return <ErrorBox onRetry={() => void reload()} />;
  if ((loading && !data) || !data || !draft) return <Spinner />;

  const set = <K extends keyof Editable>(k: K, v: Editable[K]) => {
    haptic.select();
    setStatus(null);
    setDraft({ ...draft, [k]: v });
  };
  const toggle = (k: ListKey, v: string) => {
    const list = draft[k] as string[];
    set(k, (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]) as Editable[ListKey]);
  };

  const checks = [draft.grade, draft.region, draft.interests.length, draft.goals.length, draft.english_level, draft.target_countries.length];
  const pct = Math.round((checks.filter(Boolean).length / checks.length) * 100);
  const name = data.profile.firstName || data.profile.username || me.firstName || "—";
  const subjects = SUBJECTS.map((s) => [s, t(`subject.${s}`)] as const).sort((a, b) => a[1].localeCompare(b[1], me.language));
  const chosen = new Set(draft.target_countries);
  const countries = allCountries ? data.countries : [...data.countries.filter((c) => chosen.has(c.code)), ...data.countries.filter((c) => !chosen.has(c.code))].slice(0, Math.max(12, chosen.size));

  return (
    <div className="space-y-3">
      <ScreenTitle eyebrow={t("profile.title")}>{t.rich("profile.titleRich", { em: (c) => <em>{c}</em> })}</ScreenTitle>

      <div className="relative overflow-hidden rounded-[24px] bg-gradient-to-br from-[#1f6b52] to-[#0d2e23] p-5 text-white">
        <div aria-hidden className="pointer-events-none absolute -right-10 -bottom-14 size-40 rounded-full bg-accent/35 blur-3xl" />
        <div className="relative flex items-center gap-3">
          <span className="grid size-12 place-items-center rounded-full bg-white/15 text-[20px] font-extrabold ring-4 ring-white/10">{name.slice(0, 1).toUpperCase()}</span>
          <div className="min-w-0">
            <p className="truncate text-[18px] font-extrabold tracking-[-0.02em]">{name}</p>
            {data.profile.username && <p className="truncate text-[13px] text-white/65">@{data.profile.username}</p>}
          </div>
          <span className="ml-auto text-[28px] font-extrabold tracking-[-0.04em] tabular-nums">{pct}%</span>
        </div>
        <div className="relative mt-4 h-2 overflow-hidden rounded-full bg-white/15">
          <div className="h-full rounded-full bg-accent transition-[width] duration-500" style={{ width: `${pct}%` }} />
        </div>
        <p className="relative mt-2.5 text-[12px] text-white/70">{pct < 100 ? t("profile.completenessHint") : t("profile.completenessDone")}</p>
      </div>

      <Link href="/tma/apply" onClick={() => haptic.select()} className="section flex items-center gap-3 p-4">
        <span className="grid size-11 shrink-0 place-items-center rounded-[14px] bg-accent/15 text-accent"><IconFile className="size-[22px]" /></span>
        <span className="min-w-0 flex-1">
          <span className="block text-[16px] font-extrabold tracking-[-0.02em]">{t("applicant.entry")}</span>
          <span className="hint block text-[12px]">{t("applicant.entryHint")}</span>
        </span>
        <IconChevronRight className="size-5 shrink-0 text-tg-hint" />
      </Link>

      <Block n="01" title={t("profile.aboutMe")}>
        <p className="mb-2 text-[12px] font-bold tracking-[0.06em] text-tg-hint uppercase">{t("profile.grade")}</p>
        <div className="grid grid-cols-5 gap-1.5">
          {[8, 9, 10, 11, 12].map((g) => (
            <button
              key={g}
              onClick={() => set("grade", draft.grade === g ? null : g)}
              aria-pressed={draft.grade === g}
              className={`h-12 rounded-[14px] text-[18px] font-extrabold tabular-nums transition-colors ${draft.grade === g ? "bg-tg-button text-tg-button-text" : "bg-tg-secondary"}`}
            >
              {g}
            </button>
          ))}
        </div>
        <div className="mt-4 grid gap-3">
          <Select label={t("profile.region")} value={draft.region ?? ""} onChange={(v) => set("region", (v || null) as Editable["region"])}>
            <option value="">{t("profile.notSet")}</option>
            {UZ_REGIONS.map((r) => <option key={r} value={r}>{t(`region.${r}`)}</option>)}
          </Select>
          <div className="grid grid-cols-2 gap-2">
            <Select label={t("profile.english")} value={draft.english_level ?? ""} onChange={(v) => set("english_level", (v || null) as Editable["english_level"])}>
              <option value="">{t("profile.notSet")}</option>
              {ENGLISH_LEVELS.map((e) => <option key={e} value={e}>{t(`english.${e}`)}</option>)}
            </Select>
            <Select label={t("profile.budget")} value={draft.budget_preference} onChange={(v) => set("budget_preference", v as Editable["budget_preference"])}>
              {BUDGET_PREFERENCES.map((b) => <option key={b} value={b}>{t(`budget.${b}`)}</option>)}
            </Select>
          </div>
        </div>
      </Block>

      <Block n="02" title={t("profile.interests")}>
        <Chips items={subjects} on={draft.interests} onToggle={(v) => toggle("interests", v)} />
      </Block>

      <Block n="03" title={t("profile.goals")}>
        <Chips items={USER_GOALS.map((g) => [g, t(`goal.${g}`)] as const)} on={draft.goals} onToggle={(v) => toggle("goals", v)} />
      </Block>

      <Block n="04" title={t("profile.countries")} hint={t("profile.countriesHint")}>
        <Chips items={countries.map((c) => [c.code, c.name] as const)} on={draft.target_countries} onToggle={(v) => toggle("target_countries", v)} />
        {!allCountries && data.countries.length > countries.length && (
          <button className="mt-3 text-[13px] font-bold text-tg-link" onClick={() => setAllCountries(true)}>
            {t("tma.moreCountries", { count: data.countries.length - countries.length })}
          </button>
        )}
      </Block>

      <Block n="05" title={t("profile.settings")}>
        <div className="grid gap-2">
          <Toggle on={draft.notifications_enabled} onChange={(v) => set("notifications_enabled", v)} label={t("profile.notifications")} hint={t("profile.notificationsHint")} />
          <Toggle on={draft.digest_frequency === "weekly"} onChange={(v) => set("digest_frequency", v ? "weekly" : "off")} label={t("profile.digest")} hint={t("profile.digestHint")} />
        </div>
      </Block>

      <p aria-live="polite" className="min-h-5 px-1 text-center text-[13px] font-semibold">
        {status === "saved" && <span className="inline-flex items-center gap-1 text-open"><IconCheck className="size-4" /> {t("profile.saved")}</span>}
        {status === "error" && <span className="text-tg-destructive">{t("tma.error")}</span>}
      </p>
      {/* Fallback for clients without the MainButton. */}
      {dirty && (
        <button className="sr-only" onClick={() => void save()}>{t("profile.save")}</button>
      )}
    </div>
  );
}

function Block({ n, title, hint, children }: { n: string; title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="section p-4">
      <div className="flex items-baseline gap-2.5">
        <span className="text-[12px] font-extrabold text-accent tabular-nums">{n}</span>
        <div>
          <h2 className="text-[18px] font-extrabold tracking-[-0.02em]">{title}</h2>
          {hint && <p className="hint text-[12px]">{hint}</p>}
        </div>
      </div>
      <div className="mt-3.5">{children}</div>
    </section>
  );
}

function Chips({ items, on, onToggle }: { items: readonly (readonly [string, string])[]; on: string[]; onToggle: (v: string) => void }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {items.map(([v, label]) => {
        const active = on.includes(v);
        return (
          <button
            key={v}
            onClick={() => onToggle(v)}
            aria-pressed={active}
            className={`pill font-semibold ${active ? "bg-tg-button text-tg-button-text" : "bg-tg-secondary text-tg-text"}`}
          >
            {active && <IconCheck className="-ml-0.5 size-4" />}
            {label}
          </button>
        );
      })}
    </div>
  );
}

function Select({ label, value, onChange, children }: { label: string; value: string; onChange: (v: string) => void; children: React.ReactNode }) {
  return (
    <label className="block min-w-0">
      <span className="mb-1.5 block text-[12px] font-bold tracking-[0.06em] text-tg-hint uppercase">{label}</span>
      <select className="field font-semibold" value={value} onChange={(e) => onChange(e.target.value)}>
        {children}
      </select>
    </label>
  );
}

function Toggle({ on, onChange, label, hint }: { on: boolean; onChange: (v: boolean) => void; label: string; hint: string }) {
  return (
    <button
      role="switch"
      aria-checked={on}
      onClick={() => onChange(!on)}
      className="flex items-center justify-between gap-3 rounded-[16px] bg-tg-secondary px-4 py-3 text-left"
    >
      <span>
        <span className="block text-[15px] font-bold">{label}</span>
        <span className="hint block text-[12px]">{hint}</span>
      </span>
      <span className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${on ? "bg-tg-button" : "bg-tg-hint/35"}`}>
        <span className={`absolute top-1 left-1 size-5 rounded-full bg-white shadow transition-transform ${on ? "translate-x-5" : ""}`} />
      </span>
    </button>
  );
}
