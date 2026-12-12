import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { LoginMethods } from "@/components/LoginMethods";
import { ProfileForm } from "@/components/ProfileForm";
import { requireUser } from "@/lib/auth/guard";
import { countryName } from "@/lib/format";
import { pageLocale, type SearchParams } from "@/lib/locale";
import { publicCountries } from "@/lib/opportunities";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "profile" });
  return { title: t("title"), robots: { index: false } };
}

export default async function ProfilePage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: SearchParams }) {
  const locale = await pageLocale(params);
  const sp = await searchParams;
  const user = await requireUser(`/${locale}/profile`);
  const t = await getTranslations("profile");
  const codes = new Set([...(await publicCountries()), ...user.target_countries]);
  const countries = [...codes].map((c) => [c, countryName(c, locale)] as [string, string]).sort((a, b) => a[1].localeCompare(b[1], locale));

  const checks = [user.grade, user.region, user.interests.length, user.goals.length, user.english_level, user.target_countries.length];
  const done = checks.filter(Boolean).length;
  const pct = Math.round((done / checks.length) * 100);
  const name = user.first_name || user.telegram_username || user.email?.split("@")[0] || "—";

  return (
    <div className="relative overflow-x-clip">
      <div aria-hidden className="pointer-events-none absolute inset-x-0 -top-[72px] bottom-0 overflow-hidden [mask-image:linear-gradient(to_bottom,black_50%,transparent)]">
        <div className="absolute -top-40 -right-40 size-[520px] rounded-full bg-accent-300/25 blur-[120px]" />
      </div>
      <div className="container-page relative py-8 sm:py-14">
        <p className="eyebrow">{t("title")}</p>
        <h1 className="display-2 mt-3">{t.rich("titleRich", { em: (c) => <em>{c}</em> })}</h1>
        <p className="mt-4 max-w-xl text-[16px] leading-relaxed text-muted">{t("lead")}</p>

        <div className="mt-10 grid items-start gap-6 lg:grid-cols-[300px_minmax(0,1fr)] lg:gap-10">
          <aside className="space-y-3 lg:sticky lg:top-24">
            <div className="relative overflow-hidden rounded-[28px] bg-gradient-to-br from-brand-600 to-brand-900 p-6 text-white">
              <div aria-hidden className="pointer-events-none absolute -right-10 -bottom-16 size-48 rounded-full bg-accent-400/30 blur-3xl" />
              <span className="relative grid size-16 place-items-center rounded-full bg-white/15 text-[28px] font-extrabold ring-4 ring-white/10">{name.slice(0, 1).toUpperCase()}</span>
              <p className="relative mt-4 text-[22px] font-extrabold tracking-[-0.03em]">{name}</p>
              <p className="relative truncate text-[13px] text-white/70">{user.telegram_id !== null ? `${t("telegram")}${user.telegram_username ? ` · @${user.telegram_username}` : ""}` : user.email}</p>
              <div className="relative mt-6">
                <div className="flex items-baseline justify-between text-[13px] font-bold">
                  <span className="text-white/80">{t("completeness")}</span>
                  <span className="text-[20px] font-extrabold tabular-nums">{pct}%</span>
                </div>
                <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/15">
                  <div className="h-full rounded-full bg-accent-400" style={{ width: `${pct}%` }} />
                </div>
                <p className="mt-3 text-[12px] leading-snug text-white/70">{pct < 100 ? t("completenessHint") : t("completenessDone")}</p>
              </div>
            </div>
            <LoginMethods
              user={user}
              locale={locale}
              linked={typeof sp.linked === "string" ? sp.linked : undefined}
              error={typeof sp.error === "string" ? sp.error : undefined}
            />
          </aside>
          <div className="min-w-0">
            <ProfileForm user={user} countries={countries} locale={locale} />
          </div>
        </div>
      </div>
    </div>
  );
}
