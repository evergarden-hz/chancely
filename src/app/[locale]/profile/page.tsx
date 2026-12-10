import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { ProfileForm } from "@/components/ProfileForm";
import { requireUser } from "@/lib/auth/guard";
import { countryName } from "@/lib/format";
import { pageLocale } from "@/lib/locale";
import { publicCountries } from "@/lib/opportunities";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "profile" });
  return { title: t("title"), robots: { index: false } };
}

export default async function ProfilePage({ params }: { params: Promise<{ locale: string }> }) {
  const locale = await pageLocale(params);
  const user = await requireUser(`/${locale}/profile`);
  const t = await getTranslations("profile");
  const codes = new Set([...(await publicCountries()), ...user.target_countries]);
  const countries = [...codes].map((c) => [c, countryName(c, locale)] as [string, string]).sort((a, b) => a[1].localeCompare(b[1], locale));

  return (
    <div className="container-page max-w-3xl py-6 sm:py-8">
      <h1 className="h1">{t("title")}</h1>
      <p className="mt-1 text-sm text-stone-600">{t("lead")}</p>
      <p className="mt-3 text-sm text-stone-500">
        {t("telegram")}: <span className="font-medium text-stone-700">{user.first_name}{user.telegram_username ? ` (@${user.telegram_username})` : ""}</span>
      </p>
      <div className="mt-6">
        <ProfileForm user={user} countries={countries} locale={locale} />
      </div>
    </div>
  );
}
