"use client";

import { useTranslations } from "next-intl";
import { useActionState } from "react";
import { deleteAccount, updateProfile, type FormState } from "@/app/actions/profile";
import { BUDGET_PREFERENCES, ENGLISH_LEVELS, LOCALES, SUBJECTS, USER_GOALS, UZ_REGIONS } from "@/lib/constants";
import type { AppUser } from "@/lib/types";
import { IconCheck, IconChevronDown, IconTrash } from "./icons";

const LANG_NAME: Record<string, string> = { uz: "Oʻzbekcha", ru: "Русский", en: "English" };

function Check({ name, value, checked, label }: { name: string; value: string; checked: boolean; label: string }) {
  return (
    <label className="group inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-surface px-3.5 py-2 text-[14px] font-semibold text-ink shadow-[0_0_0_1px_rgb(15_31_25/0.1)] transition-colors select-none hover:bg-stone-50 has-checked:bg-brand-700 has-checked:text-white has-checked:shadow-none has-focus-visible:ring-2 has-focus-visible:ring-brand-500 has-focus-visible:ring-offset-2">
      <input type="checkbox" name={name} value={value} defaultChecked={checked} className="sr-only" />
      <IconCheck className="-ml-1 hidden size-4 group-has-checked:block" />
      {label}
    </label>
  );
}

function Toggle({ name, checked, label, hint }: { name: string; checked: boolean; label: string; hint?: string }) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-4 rounded-[16px] bg-stone-50 px-4 py-3.5">
      <span>
        <span className="block text-[15px] font-bold text-ink">{label}</span>
        {hint && <span className="block text-[13px] text-muted">{hint}</span>}
      </span>
      <input type="checkbox" name={name} defaultChecked={checked} className="peer sr-only" />
      <span aria-hidden className="relative h-7 w-12 shrink-0 rounded-full bg-stone-300 transition-colors peer-checked:bg-brand-600 peer-focus-visible:ring-2 peer-focus-visible:ring-brand-500 peer-focus-visible:ring-offset-2 after:absolute after:top-1 after:left-1 after:size-5 after:rounded-full after:bg-surface after:shadow after:transition-transform peer-checked:after:translate-x-5" />
    </label>
  );
}

export function Block({ n, title, hint, id, children }: { n: string; title: string; hint?: string; id?: string; children: React.ReactNode }) {
  return (
    <section id={id} className="surface scroll-mt-24 p-5 sm:p-7">
      <div className="flex items-baseline gap-3">
        <span className="text-[13px] font-extrabold text-accent-500 tabular-nums">{n}</span>
        <div>
          <h2 className="text-[20px] font-extrabold tracking-[-0.03em] text-ink">{title}</h2>
          {hint && <p className="mt-0.5 text-[13px] text-muted">{hint}</p>}
        </div>
      </div>
      <div className="mt-5">{children}</div>
    </section>
  );
}

export function ProfileForm({ user, countries, locale }: { user: AppUser; countries: [string, string][]; locale: string }) {
  const t = useTranslations();
  const [state, action, pending] = useActionState<FormState, FormData>(updateProfile, {});
  const [delState, delAction, deleting] = useActionState<FormState, FormData>(deleteAccount, {});
  const bad = (f: string) => state.fields?.includes(f);

  const subjects = SUBJECTS.map((s) => [s, t(`subject.${s}`)] as const).sort((a, b) => a[1].localeCompare(b[1], locale));

  return (
    <>
      <form action={action} className="space-y-4">
        <Block n="01" title={t("profile.aboutMe")}>
          <div className="grid gap-4 sm:grid-cols-2">
            <label>
              <span className="label">{t("profile.grade")}</span>
              <select name="grade" defaultValue={user.grade ?? ""} className={`input ${bad("grade") ? "shadow-[0_0_0_2px_var(--color-red-500)]" : ""}`}>
                <option value="">{t("profile.notSet")}</option>
                {[8, 9, 10, 11, 12].map((g) => <option key={g} value={g}>{t("catalog.gradeN", { grade: g })}</option>)}
              </select>
            </label>
            <label>
              <span className="label">{t("profile.region")}</span>
              <select name="region" defaultValue={user.region ?? ""} className="input">
                <option value="">{t("profile.notSet")}</option>
                {UZ_REGIONS.map((r) => <option key={r} value={r}>{t(`region.${r}`)}</option>)}
              </select>
            </label>
            <label>
              <span className="label">{t("profile.english")}</span>
              <select name="english_level" defaultValue={user.english_level ?? ""} className="input">
                <option value="">{t("profile.notSet")}</option>
                {ENGLISH_LEVELS.map((e) => <option key={e} value={e}>{t(`english.${e}`)}</option>)}
              </select>
            </label>
            <label>
              <span className="label">{t("profile.budget")}</span>
              <select name="budget_preference" defaultValue={user.budget_preference} className="input">
                {BUDGET_PREFERENCES.map((b) => <option key={b} value={b}>{t(`budget.${b}`)}</option>)}
              </select>
            </label>
          </div>
        </Block>

        <Block n="02" title={t("profile.interests")}>
          <div className="flex flex-wrap gap-2">
            {subjects.map(([s, l]) => <Check key={s} name="interests" value={s} checked={user.interests.includes(s)} label={l} />)}
          </div>
        </Block>

        <Block n="03" title={t("profile.goals")}>
          <div className="flex flex-wrap gap-2">
            {USER_GOALS.map((g) => <Check key={g} name="goals" value={g} checked={user.goals.includes(g)} label={t(`goal.${g}`)} />)}
          </div>
        </Block>

        <Block n="04" title={t("profile.countries")} hint={t("profile.countriesHint")}>
          <div className="flex max-h-72 flex-wrap gap-2 overflow-y-auto p-0.5">
            {countries.map(([c, l]) => <Check key={c} name="target_countries" value={c} checked={user.target_countries.includes(c)} label={l} />)}
          </div>
        </Block>

        <Block n="05" title={t("profile.settings")}>
          <div className="grid gap-2">
            <Toggle name="notifications_enabled" checked={user.notifications_enabled} label={t("profile.notifications")} hint={t("profile.notificationsHint")} />
            <Toggle name="digest" checked={user.digest_frequency === "weekly"} label={t("profile.digest")} hint={t("profile.digestHint")} />
            <label className="mt-2 block sm:max-w-xs">
              <span className="label">{t("profile.language")}</span>
              <select name="language" defaultValue={user.language} className="input">
                {LOCALES.map((l) => <option key={l} value={l}>{LANG_NAME[l]}</option>)}
              </select>
            </label>
          </div>
        </Block>

        <div className="sticky bottom-3 z-10 flex items-center gap-3 rounded-[20px] bg-surface/90 p-3 shadow-[0_20px_40px_-20px_rgb(15_31_25/0.35),0_0_0_1px_rgb(15_31_25/0.06)] backdrop-blur">
          <button className="btn-primary h-12 rounded-[14px] px-7 text-[15px]" disabled={pending}>{t("profile.save")}</button>
          <span aria-live="polite" className="text-[14px] font-semibold">
            {state.ok && !pending && <span className="inline-flex items-center gap-1 text-open"><IconCheck className="size-4" /> {t("profile.saved")}</span>}
            {state.error && <span className="text-red-700">{t(`errors.${state.error}`)}</span>}
          </span>
        </div>
      </form>

      <details className="group mt-10 rounded-[24px] border-2 border-dashed border-red-200 p-5 sm:p-6">
        <summary className="flex cursor-pointer list-none items-center gap-2 text-[15px] font-extrabold text-red-800 [&::-webkit-details-marker]:hidden">
          <IconTrash className="size-[18px]" /> {t("profile.danger")}
          <IconChevronDown className="ml-auto size-4 transition-transform group-open:rotate-180" />
        </summary>
        <p className="mt-3 text-[14px] text-muted">{t("profile.dangerText")}</p>
        <form action={delAction} className="mt-4 flex flex-col gap-2 sm:flex-row">
          <input type="hidden" name="locale" value={locale} />
          <input name="confirm" placeholder="DELETE" autoComplete="off" className="input sm:max-w-48" aria-label={t("profile.deleteConfirm")} />
          <button className="btn-danger rounded-[14px]" disabled={deleting}>{t("profile.delete")}</button>
        </form>
        <p className="mt-2 text-[12px] text-muted">{t("profile.deleteConfirm")}</p>
        {delState.error && <p className="mt-2 text-sm text-red-700">{t(`errors.${delState.error}`)}</p>}
      </details>
    </>
  );
}
