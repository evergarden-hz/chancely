"use client";

import { useTranslations } from "next-intl";
import { useActionState } from "react";
import { submitSuggestion, type SuggestState } from "@/app/actions/suggest";
import { OPPORTUNITY_TYPES } from "@/lib/constants";
import { IconCheck } from "./icons";

export function SuggestForm({ about }: { about?: string }) {
  const t = useTranslations();
  const [state, action, pending] = useActionState<SuggestState, FormData>(submitSuggestion, {});
  if (state.ok)
    return (
      <div className="grid place-items-center gap-3 py-8 text-center">
        <span className="grid size-14 place-items-center rounded-full bg-open-soft text-open"><IconCheck className="size-7" /></span>
        <p className="text-[17px] font-bold text-ink">{t("suggest.thanks")}</p>
      </div>
    );
  return (
    <form action={action} className="space-y-4">
      <label className="block">
        <span className="label">{t("suggest.name")}</span>
        <input name="title" required minLength={3} maxLength={300} defaultValue={about ?? ""} className="input" />
      </label>
      <label className="block">
        <span className="label">{t("suggest.url")}</span>
        <input name="url" type="url" required maxLength={2000} placeholder="https://" className="input" />
      </label>
      <label className="block">
        <span className="label">{t("catalog.type")}</span>
        <select name="type" className="input" defaultValue="">
          <option value="">—</option>
          {OPPORTUNITY_TYPES.map((v) => <option key={v} value={v}>{t(`type.${v}`)}</option>)}
        </select>
      </label>
      <label className="block">
        <span className="label">{t("suggest.comment")}</span>
        <textarea name="comment" rows={4} maxLength={2000} className="input" />
      </label>
      <div className="flex items-center gap-3">
        <button className="btn-primary h-12 rounded-[14px] px-7" disabled={pending}>{t("suggest.send")}</button>
        {state.error && <span className="text-sm text-red-700">{t(`errors.${state.error}`)}</span>}
      </div>
    </form>
  );
}
