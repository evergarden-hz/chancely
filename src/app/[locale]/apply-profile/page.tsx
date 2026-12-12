import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { DocumentsBlock, EssaysBlock, PersonalForm, RecommendersBlock, TestsBlock } from "@/components/ApplicantForms";
import { ExtensionBlock } from "@/components/ExtensionBlock";
import { IconArrowRight, IconMedal } from "@/components/icons";
import { Block } from "@/components/ProfileForm";
import { Link } from "@/i18n/navigation";
import { applicantDataOf, citizenshipOptions } from "@/lib/applicant";
import { requireUser } from "@/lib/auth/guard";
import { extensionTokensOf } from "@/lib/extension";
import { formatDate } from "@/lib/format";
import { pageLocale } from "@/lib/locale";
import { achievementsOf } from "@/lib/portfolio";
import { todayInTashkent } from "@/lib/schemas/common";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "applicant" });
  return { title: t("title"), robots: { index: false } };
}

export default async function ApplyProfilePage({ params }: { params: Promise<{ locale: string }> }) {
  const locale = await pageLocale(params);
  const user = await requireUser(`/${locale}/apply-profile`);
  const t = await getTranslations("applicant");
  const [data, achievements, extKeys] = await Promise.all([applicantDataOf(user.id), achievementsOf(user.id), extensionTokensOf(user.id)]);
  const today = todayInTashkent();
  const p = data.profile;

  const countries = citizenshipOptions(p.citizenship, locale);

  // Dates are formatted here so the client components stay locale-free.
  const isoDates = [...data.tests.flatMap((x) => [x.taken_on, x.valid_until]), ...data.essays.flatMap((e) => e.versions.map((v) => v.created_at))];
  const dates = Object.fromEntries(isoDates.filter((d): d is string => !!d).map((d) => [d, formatDate(d, locale)]));

  const sections = [
    ["personal", t("personal"), !!(p.legal_first_name && p.legal_last_name && p.citizenship && p.contact_email)],
    ["study", t("study"), !!(p.school_name && p.grade_avg)],
    ["tests", t("tests"), data.tests.length > 0],
    ["essays", t("essays"), data.essays.length > 0],
    ["recommenders", t("recommenders"), data.recommenders.length > 0],
    ["documents", t("documents"), data.documents.length > 0],
    ["achievements", t("achievements"), achievements.length > 0],
  ] as const;
  const pct = Math.round((sections.filter((s) => s[2]).length / sections.length) * 100);
  const tx = await getTranslations("extension");
  const nav = [...sections, ["extension", tx("title"), extKeys.length > 0] as const];

  return (
    <div className="relative overflow-x-clip">
      <div aria-hidden className="pointer-events-none absolute inset-x-0 -top-[72px] bottom-0 overflow-hidden [mask-image:linear-gradient(to_bottom,black_50%,transparent)]">
        <div className="absolute -top-40 -right-40 size-[520px] rounded-full bg-accent-300/25 blur-[120px]" />
      </div>
      <div className="container-page relative py-8 sm:py-14">
        <p className="eyebrow">{t("title")}</p>
        <h1 className="display-2 mt-3">{t.rich("titleRich", { em: (c) => <em>{c}</em> })}</h1>
        <p className="mt-4 max-w-xl text-[16px] leading-relaxed text-muted">{t("lead")}</p>

        <div className="mt-10 grid items-start gap-6 lg:grid-cols-[280px_minmax(0,1fr)] lg:gap-10">
          <aside className="space-y-3 lg:sticky lg:top-24">
            <div className="relative overflow-hidden rounded-[28px] bg-gradient-to-br from-brand-600 to-brand-900 p-6 text-white">
              <div aria-hidden className="pointer-events-none absolute -right-10 -bottom-16 size-48 rounded-full bg-accent-400/30 blur-3xl" />
              <div className="relative flex items-baseline justify-between text-[13px] font-bold">
                <span className="text-white/80">{t("filled")}</span>
                <span className="text-[22px] font-extrabold tabular-nums">{pct}%</span>
              </div>
              <div className="relative mt-2 h-2 overflow-hidden rounded-full bg-white/15">
                <div className="h-full rounded-full bg-accent-400" style={{ width: `${pct}%` }} />
              </div>
              <p className="relative mt-4 text-[12px] leading-snug text-white/75">{t("private")}</p>
            </div>
            <nav aria-label={t("sections")} className="hidden rounded-[22px] bg-surface p-2 shadow-[0_1px_2px_rgb(15_31_25/0.04)] lg:block">
              {nav.map(([id, label, done]) => (
                <a key={id} href={`#${id}`} className="flex items-center gap-2 rounded-[12px] px-3 py-2 text-[14px] font-semibold text-stone-600 hover:bg-stone-50 hover:text-ink">
                  <span className={`size-2 rounded-full ${done ? "bg-open" : "bg-stone-300"}`} />
                  {label}
                </a>
              ))}
            </nav>
          </aside>

          <div className="min-w-0 space-y-4">
            <PersonalForm profile={p} countries={countries} />
            <TestsBlock tests={data.tests} today={today} dates={dates} />
            <EssaysBlock essays={data.essays} dates={dates} />
            <RecommendersBlock recommenders={data.recommenders} />
            <DocumentsBlock documents={data.documents} usedBytes={data.usedBytes} />
            <Block n="07" id="achievements" title={t("achievements")}>
              <div className="flex flex-wrap items-center gap-4">
                <span className="grid size-12 place-items-center rounded-[16px] bg-accent-100 text-accent-600"><IconMedal className="size-6" /></span>
                <p className="min-w-[12rem] flex-1 text-[14px] text-muted">{t("achievementsText", { n: achievements.length })}</p>
                <Link href="/portfolio" className="btn-secondary rounded-[14px]">{t("toPortfolio")} <IconArrowRight className="size-4" /></Link>
              </div>
            </Block>
            <ExtensionBlock
              n="08"
              keys={extKeys.map((k) => ({ id: k.id, created: formatDate(k.created_at, locale), used: k.last_used_at && formatDate(k.last_used_at, locale) }))}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
