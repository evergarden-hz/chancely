# GoChance

Платформа для старшеклассников Узбекистана (9–11 класс): олимпиады, конкурсы и гранты, летние школы, стипендии за рубежом. Подбор под профиль, напоминания о дедлайнах, трекер заявок и портфолио. Работает как сайт, Telegram-бот и Telegram Mini App.

> Название продукта — **GoChance**; `chancely` — техническое имя репозитория.

## Статус

| Этап | Статус |
|---|---|
| 0. План | ✅ [docs/STAGE0_PLAN.md](docs/STAGE0_PLAN.md) |
| 1. База данных | ✅ [docs/DATABASE.md](docs/DATABASE.md) |
| 2. Сбор данных | ✅ 159 записей: олимпиады (36), конкурсы/гранты (30), летние программы (41), стипендии (52) ([data/REPORT.md](data/REPORT.md)) |
| 3. Сайт | ✅ каталог, календарь, карточки, профиль и подбор, трекер, портфолио с PDF, админка ([docs/SITE.md](docs/SITE.md), деплой — [docs/DEPLOY_VERCEL.md](docs/DEPLOY_VERCEL.md)) |
| 4. Бот | — |
| 5. Mini App | — |
| 6. Актуализация и запуск | — |

## Быстрый старт (локально, Windows)

Нужны: Node.js 20.9+ и Docker Desktop (для локального Supabase).

```bash
npm install
```

```bash
npm run db:start
```

```bash
npm run seed:import
```

Создайте `.env` из примера (в PowerShell или cmd):

```bash
copy .env.example .env
```

Заполните в `.env`:

- `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` — значения `API URL`, `anon key` и `service_role key` из вывода `npx supabase status`;
- `SESSION_SECRET` — любая случайная строка от 32 символов;
- `ALLOW_DEV_LOGIN=true` — тогда на странице входа появится форма «Dev login» и можно войти без Telegram (работает только в `npm run dev`).

```bash
npm run dev
```

Сайт откроется на http://localhost:3000. Чтобы получить админку локально, впишите в `ADMIN_TELEGRAM_IDS` тот же id, что вводите в Dev login (по умолчанию `1000001`), и войдите заново.

Проверки:

```bash
npm run typecheck
```

```bash
npm test
```

```bash
npm run db:test
```

```bash
npm run build
```

Деплой на Vercel и настройка Telegram-входа — [docs/DEPLOY_VERCEL.md](docs/DEPLOY_VERCEL.md).

## Данные

Записи лежат в `data/seed/*.json`, по файлу на категорию: `olympiads.json`, `contests_grants.json`, `summer_programs.json`, `scholarships.json`. Схема записи — `OpportunityInputSchema` в `src/lib/schemas/opportunity.ts`.

| Команда | Что делает |
|---|---|
| `npm run seed:validate` | схема, даты, дубли, кириллица в узбекском тексте, длина описаний |
| `npm run seed:validate -- --check-urls` | плюс открывает все ссылки, результат пишет в `data/url-check.json` |
| `npm run seed:import` | upsert по `slug` в базу из `DATABASE_URL` (по умолчанию локальная). Повторный запуск обновляет записи, а не создаёт дубли |
| `npm run seed:report` | собирает `data/REPORT.md` из seed-файлов, `url-check.json` и `data/research-notes.json` |

Правила сбора, по ТЗ:

- ничего не выдумывать: если факта нет на официальной странице, поле остаётся `null`;
- у каждой записи есть `official_url`, `sources` и `last_verified_at`;
- ежегодная программа без опубликованной даты получает `is_recurring: true`, `typical_deadline_month` и `needs_check`;
- если приём идёт «пока есть места» или единой даты закрытия нет (каждый вуз назначает свою), вместо месяца ставится тег `rolling` (статус всё равно `needs_check`);
- программа должна быть открыта гражданам Узбекистана и подходить по классу или возрасту. Если нет, она попадает в `excluded` в `data/research-notes.json` вместе с причиной;
- описание — 2–4 предложения своими словами на трёх языках (узбекский — латиница).

### Как перезапустить сбор через Claude Code

1. Откройте репозиторий в Claude Code. Сеть сессии должна пускать на внешние сайты.
2. Дайте задание, например: «Обнови `data/seed/olympiads.json`: проверь даты следующих туров на официальных сайтах из `sources`, найди новые олимпиады для 9–11 классов, открытые для Узбекистана. Правила — в README, раздел „Данные“. Обнови `last_verified_at` и `data/research-notes.json`». Для другой категории замените имя файла.
3. Затем проверьте результат командами:

```bash
npm run seed:validate -- --check-urls
```

```bash
npm run seed:report
```

4. Посмотрите diff и `data/REPORT.md`. Импорт в продакшен-базу: `npm run seed:import` с `DATABASE_URL` в `.env`.

