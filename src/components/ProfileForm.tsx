"use client";

import { useTranslations } from "next-intl";
import { useActionState } from "react";
import { deleteAccount, updateProfile, type FormState } from "@/app/actions/profile";
import { BUDGET_PREFERENCES, ENGLISH_LEVELS, LOCALES, SUBJECTS, USER_GOALS, UZ_REGIONS } from "@/lib/constants";
import type { AppUser } from "@/lib/types";

const LANG_NAME: Record<string, string> = { uz: "Oʻzbekcha", ru: "Русский", en: "English" };

function Check({ name, value, checked, label }: { name: string; value: string; checked: boolean; label: string }) {
  return (
    <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm has-checked:border-brand-500 has-checked:bg-brand-50">
      <input type="checkbox" name={name} value={value} defaultChecked={checked} className="h-4 w-4 accent-brand-600" />
      {label}
    </label>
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
      <form action={action} className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-2">
          <label>
            <span className="label">{t("profile.grade")}</span>
            <select name="grade" defaultValue={user.grade ?? ""} className={`input ${bad("grade") ? "border-red-500" : ""}`}>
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
        </div>

        <fieldset>
          <legend className="label">{t("profile.interests")}</legend>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {subjects.map(([s, l]) => <Check key={s} name="interests" value={s} checked={user.interests.includes(s)} label={l} />)}
          </div>
        </fieldset>

        <fieldset>
          <legend className="label">{t("profile.goals")}</legend>
          <div className="grid grid-cols-2 gap-2">
            {USER_GOALS.map((g) => <Check key={g} name="goals" value={g} checked={user.goals.includes(g)} label={t(`goal.${g}`)} />)}
          </div>
        </fieldset>

        <fieldset>
          <legend className="label">{t("profile.countries")}</legend>
          <p className="mb-2 text-xs text-stone-500">{t("profile.countriesHint")}</p>
          <div className="grid max-h-64 grid-cols-2 gap-2 overflow-y-auto sm:grid-cols-3">
            {countries.map(([c, l]) => <Check key={c} name="target_countries" value={c} checked={user.target_countries.includes(c)} label={l} />)}
          </div>
        </fieldset>

        <div className="grid gap-4 sm:grid-cols-3">
          <label>
            <span className="label">{t("profile.budget")}</span>
            <select name="budget_preference" defaultValue={user.budget_preference} className="input">
              {BUDGET_PREFERENCES.map((b) => <option key={b} value={b}>{t(`budget.${b}`)}</option>)}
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
            <span className="label">{t("profile.language")}</span>
            <select name="language" defaultValue={user.language} className="input">
              {LOCALES.map((l) => <option key={l} value={l}>{LANG_NAME[l]}</option>)}
            </select>
          </label>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:gap-6">
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="notifications_enabled" defaultChecked={user.notifications_enabled} className="h-4 w-4 accent-brand-600" />
            {t("profile.notifications")}
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="digest" defaultChecked={user.digest_frequency === "weekly"} className="h-4 w-4 accent-brand-600" />
            {t("profile.digest")}
          </label>
        </div>

        <div className="flex items-center gap-3">
          <button className="btn-primary" disabled={pending}>{t("profile.save")}</button>
          <span aria-live="polite" className="text-sm">
            {state.ok && !pending && <span className="text-emerald-700">✓ {t("profile.saved")}</span>}
            {state.error && <span className="text-red-700">{t(`errors.${state.error}`)}</span>}
          </span>
        </div>
      </form>

      <section className="card mt-10 border-red-200 p-5">
        <h2 className="h2 text-red-800">{t("profile.danger")}</h2>
        <p className="mt-1 text-sm text-stone-600">{t("profile.dangerText")}</p>
        <form action={delAction} className="mt-4 flex flex-col gap-2 sm:flex-row">
          <input type="hidden" name="locale" value={locale} />
          <input name="confirm" placeholder="DELETE" autoComplete="off" className="input sm:max-w-48" aria-label={t("profile.deleteConfirm")} />
          <button className="btn-danger" disabled={deleting}>{t("profile.delete")}</button>
        </form>
        <p className="mt-2 text-xs text-stone-500">{t("profile.deleteConfirm")}</p>
        {delState.error && <p className="mt-2 text-sm text-red-700">{t(`errors.${delState.error}`)}</p>}
      </section>
    </>
  );
}
