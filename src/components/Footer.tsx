import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { BRAND } from "@/lib/brand";

export async function Footer() {
  const t = await getTranslations();
  return (
    <footer className="mt-16 border-t border-slate-200 bg-white">
      <div className="container-page flex flex-col gap-4 py-8 text-sm text-slate-600 sm:flex-row sm:items-start sm:justify-between">
        <p className="max-w-xl">{t("footer.about", { brand: BRAND })}</p>
        <nav className="flex flex-wrap gap-x-4 gap-y-2" aria-label="footer">
          <Link href="/suggest" className="hover:text-slate-900">{t("nav.suggest")}</Link>
          <Link href="/privacy" className="hover:text-slate-900">{t("nav.privacy")}</Link>
        </nav>
      </div>
    </footer>
  );
}
