"use client";

import { createClient } from "@supabase/supabase-js";
import { useTranslations } from "next-intl";
import { useRef, useState, useTransition } from "react";
import { prepareProofUpload, saveAchievement, type PortfolioState } from "@/app/actions/portfolio";
import { ACHIEVEMENT_TYPES, OPPORTUNITY_LEVELS, PROOF_BUCKET, PROOF_MAX_BYTES, PROOF_MIME_TYPES } from "@/lib/constants";
import type { Achievement } from "@/lib/types";

export interface AchievementDefaults extends Partial<Achievement> {}

export function AchievementForm({ initial, today, onDone }: { initial?: AchievementDefaults; today: string; onDone?: () => void }) {
  const t = useTranslations();
  const form = useRef<HTMLFormElement>(null);
  const [state, setState] = useState<PortfolioState>({});
  const [pending, start] = useTransition();

  async function submit(fd: FormData) {
    const file = fd.get("file");
    fd.delete("file");
    if (file instanceof File && file.size > 0) {
      if (file.size > PROOF_MAX_BYTES) return setState({ error: "fileTooBig" });
      if (!(PROOF_MIME_TYPES as readonly string[]).includes(file.type)) return setState({ error: "fileType" });
      const prep = await prepareProofUpload({ file_name: file.name, mime_type: file.type, size: file.size });
      if ("error" in prep) return setState({ error: prep.error });
      const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false } });
      const { error } = await sb.storage.from(PROOF_BUCKET).uploadToSignedUrl(prep.path, prep.token, file, { contentType: file.type });
      if (error) return setState({ error: "generic" });
      fd.set("proof_path", prep.path);
      fd.set("proof_name", file.name);
    }
    const res = await saveAchievement(fd);
    setState(res);
    if (res.ok) {
      if (!initial?.id) form.current?.reset();
      onDone?.();
    }
  }

  return (
    <form
      ref={form}
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        start(() => submit(fd));
      }}
      className="space-y-4"
    >
      {initial?.id && <input type="hidden" name="id" value={initial.id} />}
      {initial?.opportunity_id && <input type="hidden" name="opportunity_id" value={initial.opportunity_id} />}
      <label className="block">
        <span className="label">{t("portfolio.titleField")}</span>
        <input name="title" required maxLength={200} defaultValue={initial?.title ?? ""} className="input" />
      </label>
      <div className="grid grid-cols-2 gap-3">
        <label>
          <span className="label">{t("portfolio.type")}</span>
          <select name="type" defaultValue={initial?.type ?? "olympiad"} className="input">
            {ACHIEVEMENT_TYPES.map((a) => <option key={a} value={a}>{t(`achievementType.${a}`)}</option>)}
          </select>
        </label>
        <label>
          <span className="label">{t("portfolio.level")}</span>
          <select name="level" defaultValue={initial?.level ?? ""} className="input">
            <option value="">—</option>
            {OPPORTUNITY_LEVELS.map((l) => <option key={l} value={l}>{t(`level.${l}`)}</option>)}
          </select>
        </label>
        <label className="col-span-2">
          <span className="label">{t("portfolio.date")}</span>
          <input type="date" name="date" max={today} defaultValue={initial?.date ?? ""} className="input" />
        </label>
      </div>
      <label className="block">
        <span className="label">{t("portfolio.result")}</span>
        <input name="result" maxLength={200} defaultValue={initial?.result ?? ""} placeholder={t("tracker.resultPh")} className="input" />
      </label>
      <label className="block">
        <span className="label">{t("portfolio.description")}</span>
        <textarea name="description" rows={3} maxLength={2000} defaultValue={initial?.description ?? ""} className="input" />
      </label>
      <label className="block">
        <span className="label">{t("portfolio.proof")}</span>
        <input type="file" name="file" accept={PROOF_MIME_TYPES.join(",")} className="block w-full rounded-[14px] border-2 border-dashed border-stone-900/10 p-2 text-[13px] text-muted file:mr-3 file:rounded-[10px] file:border-0 file:bg-brand-50 file:px-3 file:py-2 file:font-bold file:text-brand-700" />
      </label>
      <div className="flex items-center gap-3">
        <button className="btn-primary h-12 rounded-[14px] px-6" disabled={pending}>{t("portfolio.save")}</button>
        <span aria-live="polite" className="text-sm">
          {state.ok && !pending && <span className="font-semibold text-open">{t("profile.saved")}</span>}
          {state.error && (
            <span className="text-red-700">
              {state.error === "fileTooBig" || state.error === "fileType" ? t(`portfolio.${state.error}`) : t(`errors.${state.error}`)}
            </span>
          )}
        </span>
      </div>
    </form>
  );
}
