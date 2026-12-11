import type { Metadata } from "next";
import { reviewSubmission } from "@/app/actions/admin";
import { examAdmin } from "@/app/actions/exams";
import { allSessions, examsToCheck } from "@/lib/exams-view";
import { allTrajectories } from "@/lib/trajectories-view";
import { moderationQueue } from "@/lib/stories";
import { moderateAction } from "@/app/actions/stories";
import { resolveReportAction } from "@/app/actions/teams";
import { openReports } from "@/lib/teams";
import { TrajectoryEditor } from "@/components/admin/TrajectoryEditor";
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
  const tab = sp.tab === "all" || sp.tab === "submissions" || sp.tab === "exams" || sp.tab === "trajectories" || sp.tab === "stories" || sp.tab === "reports" ? sp.tab : "queue";
  const q = typeof sp.q === "string" ? sp.q.slice(0, 100) : "";
  const [stats, toCheck] = await Promise.all([adminStats(), examsToCheck()]);

  const tabs = [
    ["queue", "Очередь проверки"],
    ["all", "Все записи"],
    ["submissions", `Предложения (${stats.pendingSubmissions})`],
    ["exams", `Экзамены${toCheck.length ? ` (${toCheck.length})` : ""}`],
    ["trajectories", "Траектории"],
    ["stories", "Истории"],
    ["reports", "Жалобы"],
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
        {tab === "exams" && <Exams toCheck={toCheck} />}
        {tab === "trajectories" && <Trajectories />}
        {tab === "stories" && <StoriesQueue />}
        {tab === "reports" && <Reports />}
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

const TESTS_WITH_CALENDAR = ["sat", "ielts", "duolingo", "dtm"] as const;

/** Exam calendar: official pages that changed (weekly check), sessions ahead, add a session. */
async function Exams({ toCheck }: { toCheck: Awaited<ReturnType<typeof examsToCheck>> }) {
  const sessions = await allSessions();
  return (
    <div className="space-y-6">
      <section>
        <h2 className="mb-2 font-bold">Страница с датами изменилась — проверить</h2>
        {toCheck.length === 0 ? (
          <p className="text-sm text-stone-600">Изменений нет. Страницы проверяются автоматически раз в неделю.</p>
        ) : (
          <ul className="space-y-2">
            {toCheck.map((e) => (
              <li key={e.test} className="card flex flex-wrap items-center justify-between gap-2 p-3 text-sm">
                <span><b className="uppercase">{e.test}</b> · изменилось {e.changed} · <a href={e.source} target="_blank" rel="noreferrer" className="text-brand-700 underline dark:text-brand-300">открыть источник</a></span>
                <form action={examAdmin}>
                  <input type="hidden" name="action" value="verified" />
                  <input type="hidden" name="test" value={e.test} />
                  <button className="btn-secondary h-9 text-sm">Проверено, даты верные</button>
                </form>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <h2 className="mb-2 font-bold">Добавить или обновить сессию</h2>
        <form action={examAdmin} className="card flex flex-wrap items-end gap-2 p-3 text-sm">
          <input type="hidden" name="action" value="add_session" />
          <label>Экзамен<select name="test" className="input mt-1">{TESTS_WITH_CALENDAR.map((t) => <option key={t} value={t}>{t.toUpperCase()}</option>)}</select></label>
          <label>Дата экзамена<input type="date" name="exam_date" required className="input mt-1" /></label>
          <label>Регистрация до<input type="date" name="registration_deadline" className="input mt-1" /></label>
          <label>Поздняя регистрация до<input type="date" name="late_deadline" className="input mt-1" /></label>
          <button className="btn-primary h-11">Сохранить</button>
        </form>
        <p className="mt-1 text-xs text-stone-500">Только даты с официальной страницы. Без даты регистрации сессия считается «ожидаемой».</p>
      </section>

      <section>
        <h2 className="mb-2 font-bold">Сессии впереди</h2>
        <ul className="divide-y divide-stone-200 text-sm">
          {sessions.map((s) => (
            <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <span><b className="uppercase">{s.test}</b> {s.exam_date} · регистрация {s.registration_deadline ?? "—"}{s.late_deadline ? `, поздняя ${s.late_deadline}` : ""}{s.anticipated ? " · ожидаемая" : ""}</span>
              <form action={examAdmin}>
                <input type="hidden" name="action" value="delete_session" />
                <input type="hidden" name="id" value={s.id} />
                <button className="text-red-700 hover:underline dark:text-red-400">Удалить</button>
              </form>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

/** Trajectories as JSON: steps link opportunities by slug and exams by test; notes are advice without facts. */
async function Trajectories() {
  const rows = await allTrajectories();
  const blank = { slug: "new-path", sort: 100, title: { uz: "", ru: "", en: "" }, summary: { uz: "", ru: "", en: "" }, steps: [{ term: "10_1", opp: "slug" }], varies_by_year: false, status: "draft" };
  return (
    <div className="space-y-2">
      <p className="text-sm text-stone-600">Шаги: <code>{"{term, opp: slug}"}</code>, <code>{"{term, exam: test}"}</code> или <code>{"{term, note: {uz, ru, en}}"}</code>; term — 10_1, 10_2, 11_1, 11_2. В заметках только советы, без дат и цифр: факты берутся из записей.</p>
      {rows.map(({ id: _, ...r }) => <TrajectoryEditor key={r.slug} title={`${r.sort}. ${r.title.ru} (${r.status})`} json={JSON.stringify(r, null, 2)} />)}
      <TrajectoryEditor title="+ Новая траектория" json={JSON.stringify(blank, null, 2)} />
    </div>
  );
}

/** Stories and questions/answers waiting for moderation. Check there is no personal data before approving. */
async function StoriesQueue() {
  const q = await moderationQueue();
  const btns = (kind: string, id: string, withNote = false) => (
    <div className="mt-2 flex flex-wrap items-center gap-2">
      {[["1", "Одобрить", "btn-primary"], ["0", "Отклонить", "btn-secondary"]].map(([v, label, cls]) => (
        <form key={v} action={moderateAction} className="flex gap-2">
          <input type="hidden" name="kind" value={kind} /><input type="hidden" name="id" value={id} /><input type="hidden" name="approve" value={v} />
          {withNote && v === "0" && <input name="note" placeholder="Причина (увидит автор)" className="input h-9" />}
          <button className={`${cls} h-9 text-sm`}>{label}</button>
        </form>
      ))}
    </div>
  );
  return (
    <div className="space-y-6 text-sm">
      <section>
        <h2 className="mb-2 font-bold">Истории ({q.stories.length})</h2>
        {q.stories.length === 0 && <p className="text-stone-600">Нет новых историй.</p>}
        {q.stories.map((s) => (
          <div key={String(s.id)} className="card mb-2 space-y-1 p-3">
            <p><b>{String(s.outcome)} · {String(s.year)}</b> · {s.show_name ? `имя: ${String(s.display_name)}` : "без имени"}</p>
            {(["scores", "essay", "mistakes", "advice"] as const).map((k) => s[k] && <p key={k} className="whitespace-pre-line"><b>{k}:</b> {String(s[k])}</p>)}
            {btns("story", String(s.id), true)}
          </div>
        ))}
      </section>
      <section>
        <h2 className="mb-2 font-bold">Вопросы и ответы ({q.questions.length})</h2>
        {q.questions.map((x) => (
          <div key={x.id} className="card mb-2 p-3">
            <p><b>{x.status === "pending" ? "Вопрос" : "Ответ автора"}:</b> {x.question}</p>
            {x.answer && <p className="mt-1 whitespace-pre-line">{x.answer}</p>}
            {btns("question", x.id)}
          </div>
        ))}
      </section>
    </div>
  );
}

/** Reports on team posts and stories: hide the target, or dismiss. */
async function Reports() {
  const rows = await openReports();
  if (!rows.length) return <p className="text-sm text-stone-600">Жалоб нет.</p>;
  return (
    <ul className="space-y-2 text-sm">
      {rows.map((r) => (
        <li key={r.id} className="card space-y-1 p-3">
          <p><b>{r.target_kind === "team_post" ? "Объявление о команде" : "История"}</b>: {r.reason}</p>
          {r.post && <p className="text-stone-600">{r.post.role} — {r.post.description} ({r.post.status})</p>}
          <div className="flex gap-2">
            {[["1", r.target_kind === "story" ? "Вернуть на модерацию" : "Скрыть", "btn-primary"], ["0", "Отклонить жалобу", "btn-secondary"]].map(([v, label, cls]) => (
              <form key={v} action={resolveReportAction}><input type="hidden" name="id" value={r.id} /><input type="hidden" name="hide" value={v} /><button className={`${cls} h-9 text-sm`}>{label}</button></form>
            ))}
          </div>
        </li>
      ))}
    </ul>
  );
}
