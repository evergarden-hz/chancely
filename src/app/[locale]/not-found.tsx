import { getTranslations } from "next-intl/server";
import { IconArrowRight } from "@/components/icons";
import { Link } from "@/i18n/navigation";

export default async function NotFound() {
  const t = await getTranslations();
  return (
    <div className="container-page grid place-items-center py-16 sm:py-24">
      <div className="flex w-full max-w-xl -rotate-2 overflow-hidden rounded-[28px] bg-surface shadow-[0_1px_2px_rgb(15_31_25/0.04),0_30px_60px_-30px_rgb(15_31_25/0.3)]">
        <div className="relative flex w-28 shrink-0 flex-col items-center justify-center bg-gradient-to-b from-accent-400 to-accent-600 py-8 text-white sm:w-36">
          <span className="text-[44px] leading-none font-extrabold tracking-[-0.06em] sm:text-[56px]">404</span>
          <span aria-hidden className="absolute inset-y-4 right-0 border-r-2 border-dashed border-white/40" />
          <span aria-hidden className="absolute -top-3 -right-3 size-6 rounded-full bg-paper" />
          <span aria-hidden className="absolute -right-3 -bottom-3 size-6 rounded-full bg-paper" />
        </div>
        <div className="p-6 sm:p-8">
          <p className="eyebrow">{t("errors.notFoundEyebrow")}</p>
          <h1 className="mt-2 text-[26px] leading-tight font-extrabold tracking-[-0.03em] text-ink sm:text-[32px]">{t("errors.notFound")}</h1>
          <p className="mt-2 text-[14px] text-muted">{t("errors.notFoundHint")}</p>
        </div>
      </div>
      <Link href="/catalog" className="btn-primary mt-10 h-12 rounded-[14px] px-6">{t("home.browse")} <IconArrowRight className="size-4" /></Link>
    </div>
  );
}
