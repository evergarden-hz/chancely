import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";

export default async function NotFound() {
  const t = await getTranslations();
  return (
    <div className="container-page py-20 text-center">
      <p className="text-5xl font-extrabold text-brand-600">404</p>
      <h1 className="h1 mt-4">{t("errors.notFound")}</h1>
      <Link href="/catalog" className="btn-primary mt-6">{t("home.browse")}</Link>
    </div>
  );
}
