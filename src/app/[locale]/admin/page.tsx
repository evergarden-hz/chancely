import type { Metadata } from "next";
import { reviewSubmission } from "@/app/actions/admin";
import { Link } from "@/i18n/navigation";
import { adminStats, allOpportunities, needsCheckQueue, pendingSubmissions, type QueueReason } from "@/lib/admin";
import { requireAdmin } from "@/lib/auth/guard";
import { formatDate } from "@/lib/format";
import { pageLocale, type SearchParams } from "@/lib/locale";
import { tr, type Opportunity } from "@/lib/types";

// The admin panel is an internal tool: one language (Russian) keeps it simple.
export const metadata: Metadata = { title: "Админка", robots: { index: false } };

const REASON: Record<QueueReason, string> = {
  needs_check: "Проверить даты",
  outdated: "Устарело",
  broken_link: "Битая ссылка",
  stale: "Не проверялось 90+ дней",
  past_deadline: "Дедлайн прошёл — нужен новый цикл",
};

const STATUS: Record<string, string> = { published: "опубликовано", draft: "черновик", archived: "в архиве" };

export default async function AdminPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: SearchParams }) {
  const locale = await pageLocale(params);
  await requireAdmin();
  const sp = await searchParams;
  const tab = sp.tab === "all" || sp.tab === "submissions" ? sp.tab : "queue";
  const q = typeof sp.q === "string" ? sp.q.slice(0, 100) : "";
  const stats = await adminStats();

  const tabs = [
    ["queue", "Очередь проверки"],
    ["all", "Все записи"],
    ["submissions", `Предложения (${stats.pendingSubmissions})`],
  ] as const;

  return (
    <div className="container-page py-6 sm:py-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="h1">Админка</h1>
        <Link href="/admin/opportunities/new" className="btn-primary">+ Новая запись</Link>
      </div>
      <p className="mt-2 text-sm text-stone-600">
        Опубликовано: {stats.published} · Черновики: {stats.draft} · Архив: {stats.archived} · Пользователи: {stats.users}
      </p>
      {sp.deleted && <p className="mt-3 rounded-xl bg-emerald-50 px-4 py-2 text-sm text-emerald-800">Запись удалена.</p>}

      <nav className="mt-6 flex gap-1 overflow-x-auto border-b border-stone-200">
        {tabs.map(([k, label]) => (
          <Link key={k} href={`/admin?tab=${k}`} className={`shrink-0 border-b-2 px-3 py-2 text-sm font-medium ${tab === k ? "border-brand-600 text-brand-700 dark:text-brand-300" : "border-transparent text-stone-600"}`}>
            {label}
          </Link>
        ))}
      </nav>

      <div className="mt-4">
        {tab === "queue" && <Queue locale={locale} />}
        {tab === "all" && <All locale={locale} q={q} />}
        {tab === "submissions" && <Submissions />}
      </div>
    </div>
  );
}

function Row({ o, locale, extra }: { o: Opportunity; locale: "uz" | "ru" | "en"; extra?: React.ReactNode }) {
  return (
    <li className="card flex flex-col gap-1 p-3 sm:flex-row sm:items-center sm:gap-3">
      <div className="min-w-0 flex-1">
        <Link href={`/admin/opportunities/${o.id}`} className="font-medium hover:text-brand-700 dark:hover:text-brand-300">{tr(o.title, locale)}</Link>
        <p className="text-xs text-stone-500">
          {o.slug} · {o.type} · {STATUS[o.status]} · проверено: {o.last_verified_at ? formatDate(o.last_verified_at, "ru") : "—"}
          {o.application_deadline ? ` · дедлайн ${o.application_deadline}` : ""}
        </p>
      </div>
      {extra}
    </li>
  );
}

async function Queue({ locale }: { locale: "uz" | "ru" | "en" }) {
  const rows = await needsCheckQueue();
  if (!rows.length) return <p className="text-stone-600">Очередь пуста.</p>;
  return (
    <>
      <p className="mb-3 text-sm text-stone-600">{rows.length} записей: сначала давно не обновлявшиеся.</p>
      <ul className="space-y-2">
        {rows.map((o) => (
          <Row key={o.id} o={o} locale={locale} extra={
            <div className="flex flex-wrap gap-1">
              {o.reasons.map((r) => <span key={r} className={`chip ${r === "broken_link" || r === "past_deadline" ? "bg-red-100 text-red-800" : "bg-amber-100 text-amber-900"}`}>{REASON[r]}</span>)}
            </div>
          } />
        ))}
      </ul>
    </>
  );
}

async function All({ locale, q }: { locale: "uz" | "ru" | "en"; q: string }) {
  const rows = await allOpportunities(q);
  return (
    <>
      <form method="get" className="mb-3 flex gap-2">
        <input type="hidden" name="tab" value="all" />
        <input name="q" defaultValue={q} placeholder="slug, название, организатор" className="input" />
        <button className="btn-secondary">Найти</button>
      </form>
      <ul className="space-y-2">
        {rows.map((o) => <Row key={o.id} o={o} locale={locale} />)}
      </ul>
    </>
  );
}

async function Submissions() {
  const rows = await pendingSubmissions();
  if (!rows.length) return <p className="text-stone-600">Новых предложений нет.</p>;
  return (
    <ul className="space-y-3">
      {rows.map((s) => (
        <li key={s.id} className="card p-4">
          <p className="font-medium">{s.title}</p>
          <a href={s.url} target="_blank" rel="noopener noreferrer nofollow" className="text-sm break-all text-brand-700 dark:text-brand-300 hover:underline">{s.url}</a>
          <p className="mt-1 text-xs text-stone-500">
            {s.type ?? "тип не указан"} · {formatDate(s.created_at, "ru")} · {s.user_id ? "от пользователя" : "анонимно"}
          </p>
          {s.comment && <p className="prose-text mt-2 text-sm">{s.comment}</p>}
          <form action={reviewSubmission} className="mt-3 grid gap-2 sm:grid-cols-[1fr_1fr_auto_auto]">
            <input type="hidden" name="id" value={s.id} />
            <input name="note" placeholder="Заметка (необязательно)" className="input" />
            <input name="slug" placeholder="slug созданной записи (если добавили)" className="input" />
            <button name="decision" value="approved" className="btn-primary">Принять</button>
            <button name="decision" value="rejected" className="btn-secondary">Отклонить</button>
          </form>
        </li>
      ))}
    </ul>
  );
}
