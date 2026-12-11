import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { deleteOpportunity, markCheckedNeedsCheck, markVerified, setPublication } from "@/app/actions/admin";
import { JsonEditor } from "@/components/admin/JsonEditor";
import { Link } from "@/i18n/navigation";
import { editable, newTemplate } from "@/lib/admin";
import { requireAdmin } from "@/lib/auth/guard";
import { pageLocale, type SearchParams } from "@/lib/locale";
import { getById } from "@/lib/opportunities";
import { tr } from "@/lib/types";

export const metadata: Metadata = { title: "Админка: запись", robots: { index: false } };

export default async function AdminOpportunity({ params, searchParams }: { params: Promise<{ locale: string; id: string }>; searchParams: SearchParams }) {
  const locale = await pageLocale(params);
  await requireAdmin();
  const { id } = await params;
  const sp = await searchParams;
  const isNew = id === "new";
  const o = isNew ? null : /^[0-9a-f-]{36}$/.test(id) ? await getById(id) : null;
  if (!isNew && !o) notFound();

  const idField = o && <input type="hidden" name="id" value={o.id} />;

  return (
    <div className="container-page max-w-4xl py-6 sm:py-8">
      <Link href="/admin" className="text-sm font-medium text-brand-700 dark:text-brand-300 hover:underline">← Админка</Link>
      <h1 className="h1 mt-3">{o ? tr(o.title, locale) : "Новая запись"}</h1>

      {sp.saved && <p className="mt-3 rounded-xl bg-emerald-50 px-4 py-2 text-sm text-emerald-800">Сохранено.</p>}
      {typeof sp.error === "string" && <p role="alert" className="mt-3 rounded-xl bg-red-50 px-4 py-2 font-mono text-xs text-red-800">{sp.error}</p>}

      {o && (
        <div className="card mt-4 space-y-3 p-4 text-sm">
          <p className="text-stone-600">
            Статус: <b>{o.status}</b> · проверка: <b>{o.verification_status}</b> ({o.last_verified_at ?? "—"}) · ссылка: <b>{o.link_status}</b>
            {o.status === "published" && (
              <> · <Link href={`/opportunities/${o.slug}`} className="text-brand-700 dark:text-brand-300 underline">открыть на сайте</Link></>
            )}
          </p>
          <div className="flex flex-wrap gap-2">
            <form action={markVerified}>{idField}<button className="btn-primary">✓ Проверено сегодня, данные верны</button></form>
            <form action={markCheckedNeedsCheck}>{idField}<button className="btn-secondary">Проверено: новых дат ещё нет</button></form>
            {o.status !== "published" && (
              <form action={setPublication}>{idField}<input type="hidden" name="status" value="published" /><button className="btn-secondary">Опубликовать</button></form>
            )}
            {o.status !== "archived" && (
              <form action={setPublication}>{idField}<input type="hidden" name="status" value="archived" /><button className="btn-secondary">В архив</button></form>
            )}
            {o.status !== "draft" && (
              <form action={setPublication}>{idField}<input type="hidden" name="status" value="draft" /><button className="btn-secondary">В черновики</button></form>
            )}
          </div>
          <p className="text-xs text-stone-500">
            <a href={o.official_url} target="_blank" rel="noopener noreferrer" className="text-brand-700 dark:text-brand-300 underline">Официальный сайт ↗</a>
            {o.sources.filter((s) => s !== o.official_url).map((s) => (
              <span key={s}> · <a href={s} target="_blank" rel="noopener noreferrer" className="break-all text-brand-700 dark:text-brand-300 underline">{new URL(s).hostname}</a></span>
            ))}
          </p>
        </div>
      )}

      <section className="mt-6">
        <h2 className="h2">Данные (JSON)</h2>
        <p className="mt-1 mb-3 text-xs text-stone-500">
          Те же поля и правила, что у seed-файлов (docs/DATABASE.md). Тексты — на трёх языках (uz, ru, en). Ошибки проверки показываются под полем.
        </p>
        <JsonEditor id={o?.id} initial={o ? editable(o) : newTemplate()} />
      </section>

      {o && (
        <section className="card mt-10 border-red-200 p-4">
          <h2 className="h2 text-red-800">Удалить запись</h2>
          <p className="mt-1 text-sm text-stone-600">Обычно лучше «В архив». Удаление убирает запись и из трекеров пользователей. Введите slug для подтверждения.</p>
          <form action={deleteOpportunity} className="mt-3 flex gap-2">
            {idField}
            <input name="confirm" placeholder={o.slug} className="input max-w-xs" autoComplete="off" />
            <button className="btn-danger">Удалить</button>
          </form>
        </section>
      )}
    </div>
  );
}
