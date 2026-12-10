import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import { devLogin } from "@/app/actions/auth";
import { TelegramLogin } from "@/components/TelegramLogin";
import { devLoginEnabled } from "@/lib/auth/dev";
import { getCurrentUser } from "@/lib/auth/session";
import { pageLocale, type SearchParams } from "@/lib/locale";
import { botUsername, safeReturnPath } from "@/lib/site";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "login" });
  return { title: t("title"), robots: { index: false } };
}

export default async function LoginPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: SearchParams }) {
  const locale = await pageLocale(params);
  const sp = await searchParams;
  const t = await getTranslations("login");
  const next = safeReturnPath(typeof sp.next === "string" ? sp.next : undefined);
  if (await getCurrentUser()) redirect(next === "/" ? `/${locale}` : next);
  const bot = botUsername();

  return (
    <div className="container-page max-w-md py-12">
      <div className="card p-6 text-center">
        <h1 className="h1">{t("title")}</h1>
        {sp.next && <p className="mt-2 text-sm text-slate-600">{t("required")}</p>}
        <p className="mt-3 text-sm text-slate-600">{t("lead")}</p>
        {sp.error && (
          <p role="alert" className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800">
            {sp.error === "rate" ? t("tooMany") : t("failed")}
          </p>
        )}
        <div className="mt-6">
          {bot ? <TelegramLogin bot={bot} locale={locale} next={next} /> : <p className="text-sm text-amber-800">{t("notConfigured")}</p>}
        </div>
      </div>

      {devLoginEnabled() && (
        <form action={devLogin} className="card mt-6 space-y-3 border-dashed p-5">
          <p className="text-sm font-semibold text-slate-700">{t("dev")}</p>
          <input type="hidden" name="locale" value={locale} />
          <input type="hidden" name="next" value={next} />
          <div className="grid grid-cols-2 gap-2">
            <input name="telegram_id" defaultValue="1000001" inputMode="numeric" className="input" aria-label="telegram_id" />
            <input name="first_name" defaultValue="Test" className="input" aria-label="first_name" />
          </div>
          <button className="btn-secondary w-full">Dev login</button>
        </form>
      )}
    </div>
  );
}
