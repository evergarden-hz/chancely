"use client";

import { ProNote } from "./ProNote";
import { useTranslations } from "next-intl";
import { useActionState } from "react";
import { createExtensionKey, revokeExtensionKey, type ExtensionKeyState } from "@/app/actions/applicant";
import { CopyField } from "./CopyButton";
import { IconPlus, IconTrash } from "./icons";
import { Block } from "./ProfileForm";

export interface ExtensionKeyRow {
  id: string;
  created: string;
  used: string | null;
}

/** "Data for applications" → Chrome extension: download, install steps, read-only keys. */
export function ExtensionBlock({ n, keys }: { n: string; keys: ExtensionKeyRow[] }) {
  const t = useTranslations("extension");
  const [state, create, pending] = useActionState<ExtensionKeyState>(createExtensionKey, {});
  return (
    <Block n={n} id="extension" title={t("title")} hint={t("limits")}>
      <p className="text-[14px] leading-relaxed text-muted">{t("lead")}</p>
      <a href="/api/extension/download" download className="btn-secondary mt-4 rounded-[14px]">{t("download")}</a>
      <ol className="mt-4 list-decimal space-y-1 pl-5 text-[14px] text-ink">
        {(["step1", "step2", "step3", "step4"] as const).map((s) => <li key={s}>{t(s)}</li>)}
      </ol>

      <div className="mt-5 rounded-[18px] bg-stone-50 p-4">
        <form action={create} className="flex flex-wrap items-center gap-3">
          <button className="btn-primary rounded-[14px]" disabled={pending}><IconPlus className="size-4" /> {t("create")}</button>
          <p className="min-w-[12rem] flex-1 text-[12px] text-muted">{t("readOnly")}</p>
        </form>
        {state.token && (
          <div className="mt-3 grid grid-cols-[minmax(0,1fr)] gap-1.5">
            <p className="text-[13px] font-bold text-accent-600">{t("once")}</p>
            <CopyField label={t("title")} value={state.token} />
          </div>
        )}
        {state.error === "pro" && <ProNote url={state.proUrl ?? null} />}
        {state.error && state.error !== "pro" && <p className="mt-3 text-[13px] text-red-700 dark:text-red-400" role="alert">{state.error === "tooMany" ? t("tooMany") : null}</p>}

        {keys.length > 0 && (
          <div className="mt-4">
            <h3 className="text-[13px] font-extrabold text-ink">{t("keys")}</h3>
            <ul className="mt-2 space-y-1.5">
              {keys.map((k) => (
                <li key={k.id} className="flex items-center gap-3 rounded-[12px] bg-surface px-3 py-2 text-[13px]">
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold text-ink">{t("created", { date: k.created })}</span>
                    <span className="block text-muted">{k.used ? t("used", { date: k.used }) : t("unused")}</span>
                  </span>
                  <form action={revokeExtensionKey}>
                    <input type="hidden" name="id" value={k.id} />
                    <button className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-bold text-red-700 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950"><IconTrash className="size-3.5" /> {t("revoke")}</button>
                  </form>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </Block>
  );
}
