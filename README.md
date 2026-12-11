# GoChance

Платформа для старшеклассников Узбекистана (9–11 класс): олимпиады, конкурсы и гранты, летние школы, стипендии за рубежом. Подбор под профиль, напоминания о дедлайнах, трекер заявок и портфолио. Работает как сайт, Telegram-бот и Telegram Mini App.

> Название продукта — **GoChance**; `chancely` — техническое имя репозитория.

## Статус

| Этап | Статус |
|---|---|
| 0. План | ✅ [docs/STAGE0_PLAN.md](docs/STAGE0_PLAN.md) |
| 1. База данных | ✅ [docs/DATABASE.md](docs/DATABASE.md) |
| 2. Сбор данных | ✅ 159 записей: олимпиады (36), конкурсы/гранты (30), летние программы (41), стипендии (52) ([data/REPORT.md](data/REPORT.md)) |
| 3. Сайт | ✅ каталог, календарь, карточки, профиль и подбор, трекер, портфолио с PDF, админка ([docs/SITE.md](docs/SITE.md), деплой — [docs/DEPLOY.md](docs/DEPLOY.md)) |
| 4. Бот | ✅ онбординг кнопками, подборка топ-5, поиск, сохранённые, настройки, напоминания за 30/14/7/3/1 день, дайджест по понедельникам ([docs/BOT.md](docs/BOT.md)) |
| 5. Mini App | ✅ каталог с фильтрами, карточка, «Мои заявки», портфолио с PDF в чат; вход по подписи `initData`, тема и кнопки Telegram ([docs/TMA.md](docs/TMA.md)) |
| 6. Актуализация и запуск | — |

## Установка и запуск на своём компьютере

Нужны **Node.js 20.9+** (лучше LTS) и **Docker Desktop** — в нём работает локальная копия Supabase. Git нужен, чтобы скачать репозиторий.

### Windows

1. Установите [Node.js LTS](https://nodejs.org/) (установщик .msi), [Docker Desktop](https://www.docker.com/products/docker-desktop/) и [Git](https://git-scm.com/download/win). Запустите Docker Desktop и дождитесь статуса «Engine running».
2. Откройте **PowerShell** и скачайте репозиторий:

```bash
git clone https://github.com/evergarden-hz/chancely.git
```

```bash
cd chancely
```

3. Создайте файл настроек:

```bash
copy .env.example .env
```

### macOS

1. Установите [Homebrew](https://brew.sh/), если его ещё нет, затем Node.js и Docker Desktop:

```bash
brew install node git
```

```bash
brew install --cask docker
```

Откройте **Docker** из «Программ» и дождитесь, пока значок кита в строке меню перестанет мигать. Подходит и Apple Silicon (M1–M4), и Intel.

2. В **Терминале** скачайте репозиторий:

```bash
git clone https://github.com/evergarden-hz/chancely.git
```

```bash
cd chancely
```

3. Создайте файл настроек:

```bash
cp .env.example .env
```

### Дальше — одинаково на Windows и macOS

```bash
npm install
```

```bash
npm run db:start
```

```bash
npm run seed:import
```

Первый `db:start` скачивает образы Supabase и идёт несколько минут. Адреса и ключи локальной базы покажет команда:

```bash
npx supabase status -o env
```

Откройте `.env` в любом редакторе (Блокнот, TextEdit, VS Code) и заполните:

- `NEXT_PUBLIC_SUPABASE_URL` — значение `API_URL` (обычно `http://127.0.0.1:54321`);
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` — значение `ANON_KEY`;
- `SUPABASE_SERVICE_ROLE_KEY` — значение `SERVICE_ROLE_KEY`;
- `SESSION_SECRET` — случайная строка, получить её можно командой ниже;
- `ALLOW_DEV_LOGIN=true` — на странице входа появится «Dev login», можно войти без Telegram (работает только в `npm run dev`);
- `ADMIN_TELEGRAM_IDS=1000001` — тот же id, что в форме Dev login: так вы получите админку.

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Запуск сайта:

```bash
npm run dev
```

Сайт откроется на http://localhost:3000.

### Бот на своём компьютере

Нужен бот от [@BotFather](https://t.me/BotFather) (лучше отдельный тестовый, не тот, что на Vercel). Впишите в `.env` `TELEGRAM_BOT_TOKEN` и `TELEGRAM_BOT_USERNAME`, затем во втором окне терминала:

```bash
npm run bot:dev
```

Бот работает через long polling, публичный адрес не нужен. Напишите ему `/start` в Telegram. Подробнее — [docs/BOT.md](docs/BOT.md).

Mini App (`/tma`) Telegram открывает только по `https://`; как проверить его локально через туннель — [docs/TMA.md](docs/TMA.md#проверка-на-своём-компьютере).

### Проверки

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

Остановить локальную базу: `npm run db:stop`.

Деплой на Vercel, подключение бота и плановых задач — [docs/DEPLOY.md](docs/DEPLOY.md). Если Vercel недоступен — там же раздел про Netlify.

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

4. Посмотрите diff и `data/REPORT.md`. Импорт в продакшен-базу: `npx tsx --env-file=.env.production scripts/import-seed.ts` (`DATABASE_URL` продакшен-базы — в `.env.production`, см. [docs/DEPLOY.md](docs/DEPLOY.md)).

