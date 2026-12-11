# Деплой: сайт, бот, Mini App, плановые задачи (Windows и macOS)

Основной вариант — Vercel (шаги 1–6). Если Vercel недоступен — раздел [«Если Vercel недоступен: Netlify»](#если-vercel-недоступен-netlify) в конце.

Понадобятся аккаунты: GitHub (репозиторий уже там), [Supabase](https://supabase.com), [Vercel](https://vercel.com) и Telegram. Всё бесплатно: Supabase Free и Vercel Hobby. Ключи вводятся только в `.env` на вашем компьютере и в настройках Vercel; в репозиторий и в чат их не кладите.

Команды ниже одинаковы для Windows (PowerShell) и macOS (Терминал); выполнять их нужно в папке репозитория. Как установить Node.js, Git и Docker на каждой системе — в [README](../README.md#установка-и-запуск-на-своём-компьютере).

## 1. База данных в Supabase

1. Supabase → **New project**. Регион — ближайший (например, Frankfurt), пароль базы сохраните в менеджер паролей.
2. Привяжите проект и примените миграции (создадут таблицы, функции, политики и приватный бакет `proofs`):

```bash
npx supabase login
```

```bash
npx supabase link --project-ref ВАШ_PROJECT_REF
```

```bash
npx supabase db push
```

`PROJECT_REF` — часть адреса проекта: `https://<ref>.supabase.co`.

3. Загрузите данные. Создайте рядом с `.env` файл `.env.production` (он не попадает в git, как и `.env`) и впишите туда `DATABASE_URL` — строку подключения из Supabase → **Connect** → *Session pooler* (с вашим паролем). Затем:

```bash
npx tsx --env-file=.env.production scripts/import-seed.ts
```

4. Скопируйте из Supabase → **Project Settings → API**: Project URL, `anon` key и `service_role` key — они нужны на шаге 3.

## 2. Telegram-бот

1. В Telegram откройте [@BotFather](https://t.me/BotFather) → `/newbot`, задайте имя и username (например, `GoChanceBot`). BotFather пришлёт токен — это `TELEGRAM_BOT_TOKEN`, username без `@` — `TELEGRAM_BOT_USERNAME`.
2. Свой Telegram id (для админки) покажет, например, [@userinfobot](https://t.me/userinfobot). Это `ADMIN_TELEGRAM_IDS` (несколько — через запятую).
3. Домен для кнопки входа зададим после первого деплоя (шаг 4).

## 3. Проект в Vercel

1. Vercel → **Add New → Project** → импортируйте репозиторий `chancely` с GitHub. Framework определится как Next.js, настройки сборки менять не нужно.
2. В **Environment Variables** добавьте (для Production и Preview):

| Переменная | Значение |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Project URL из Supabase |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | `anon` key |
| `SUPABASE_SERVICE_ROLE_KEY` | `service_role` key (секрет!) |
| `TELEGRAM_BOT_TOKEN` | токен от BotFather (секрет!) |
| `TELEGRAM_BOT_USERNAME` | username бота без `@` |
| `SESSION_SECRET` | случайная строка от 32 символов, см. ниже |
| `ADMIN_TELEGRAM_IDS` | ваш Telegram id |
| `NEXT_PUBLIC_SITE_URL` | адрес сайта, например `https://gochance.vercel.app` |
| `TELEGRAM_WEBHOOK_SECRET` | случайная строка (только буквы, цифры, `_`, `-`), см. ниже |
| `CRON_SECRET` | ещё одна случайная строка |

`ALLOW_DEV_LOGIN` и `DATABASE_URL` на Vercel не нужны.

Каждую случайную строку (`SESSION_SECRET`, `TELEGRAM_WEBHOOK_SECRET`, `CRON_SECRET` — у каждой своя) можно получить так:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

3. **Deploy**. Через минуту-две сайт будет доступен по адресу `https://<имя-проекта>.vercel.app`. Если имя `gochance` свободно, переименуйте проект в Settings → General, чтобы получить `gochance.vercel.app`, и поправьте `NEXT_PUBLIC_SITE_URL` (затем **Redeploy**).

## 4. Вход через Telegram

Telegram пускает кнопку входа только на домене, привязанном к боту:

1. [@BotFather](https://t.me/BotFather) → `/setdomain` → выберите бота → отправьте домен без `https://`, например `gochance.vercel.app`.
2. Откройте сайт → «Войти» → кнопка Telegram → подтвердите вход в Telegram. Первый вход ведёт в профиль; если ваш id есть в `ADMIN_TELEGRAM_IDS`, в меню появится «Админка».

Кнопка входа работает только по HTTPS и только на домене из `/setdomain`. На `localhost` используйте Dev login.

## 5. Бот: webhook, меню, напоминания

Webhook бота, меню команд на трёх языках и кнопку меню Vercel настраивает сам, компьютер для этого не нужен:

1. Vercel → проект → **Settings → Cron Jobs** → **Run** у `/api/cron/bot-setup`.
2. Ответ задачи покажет имя бота и адрес webhook — он должен быть `https://<ваш-сайт>/api/telegram/webhook`. Если в ответе `error`, проверьте в Vercel переменные `TELEGRAM_BOT_TOKEN`, `TELEGRAM_WEBHOOK_SECRET`, `NEXT_PUBLIC_SITE_URL` и сделайте **Redeploy**.
3. Откройте бота в Telegram → `/start`: должен прийти выбор языка, затем вопросы кнопками и подборка. Кнопка меню **GoChance** слева от поля ввода открывает Mini App (`/tma`) — подробнее в [TMA.md](TMA.md).

Та же задача сама запускается каждый день в 07:00 по Ташкенту, так что после смены адреса сайта бот переключится не позже чем через сутки, даже если забыть нажать **Run**. Webhook она меняет, только если адрес отличается.

Если поменяли `TELEGRAM_WEBHOOK_SECRET`, задача сама этого не заметит (Telegram не показывает сохранённый секрет). Тогда один раз запустите её с компьютера:

```bash
npm run bot:setup -- --env .env.production
```

где в `.env.production` те же `TELEGRAM_BOT_TOKEN`, `TELEGRAM_WEBHOOK_SECRET` и `NEXT_PUBLIC_SITE_URL`, что в Vercel. Скрипт напечатает адрес webhook и последнюю ошибку, если она была.

3. Плановые задачи Vercel подхватит сам из `vercel.json` (Settings → Cron Jobs): напоминания и обслуживание базы — каждый день в 08:00 по Ташкенту, дайджест — по понедельникам в 09:00. На тарифе Hobby задача срабатывает в пределах часа от указанного времени.

4. Проверка напоминания (критерий Этапа 4):
   - сохраните в боте любую возможность с дедлайном и отправьте боту `/test_reminder` — напоминание придёт сразу (команда работает только для id из `ADMIN_TELEGRAM_IDS`);
   - или запустите ежедневную задачу вручную: Vercel → Settings → Cron Jobs → **Run** у `/api/cron/daily`. Напоминание уходит, только если до дедлайна ровно 30, 14, 7, 3 или 1 день; ответ задачи покажет, сколько было отправлено.

Если бот молчит: снова **Run** у `/api/cron/bot-setup` — в ответе будет `lastError`, последняя ошибка webhook, если она была.

## 6. Свой домен (необязательно)

1. Купите домен у аккредитованного ICANN регистратора (Cloudflare Registrar, Namecheap, Porkbun и т. п.).
2. Vercel → проект → **Settings → Domains** → добавьте домен и пропишите у регистратора DNS-записи, которые покажет Vercel.
3. Поменяйте `NEXT_PUBLIC_SITE_URL` на новый адрес, сделайте **Redeploy**, повторите `/setdomain` в BotFather с новым доменом и нажмите **Run** у `/api/cron/bot-setup` (Settings → Cron Jobs).

## Переезд с Netlify на Vercel

Если сайт уже работает на Netlify, а база и бот настроены:

1. Код для Vercel должен быть в ветке `main` (Vercel собирает её по умолчанию).
2. Vercel → **Add New → Project** → импортируйте `chancely` (шаг 3). Переменные перенесите из Netlify (**Site configuration → Environment variables**) с теми же значениями, кроме `NEXT_PUBLIC_SITE_URL` — там адрес на `vercel.app`. Секреты `SESSION_SECRET` и `TELEGRAM_WEBHOOK_SECRET` лучше скопировать, а не создавать заново: тогда пользователям не придётся входить снова.
3. **Deploy**, затем по желанию переименуйте проект и поправьте `NEXT_PUBLIC_SITE_URL` (шаг 3, пункт 3).
4. BotFather → `/setdomain` → новый домен (шаг 4). Telegram помнит один домен на бота: вход на Netlify после этого перестанет работать.
5. **Run** у `/api/cron/bot-setup` (шаг 5) — бот и Mini App переключатся на Vercel.
6. Если в GitHub стоит переменная `CRON_VIA_GITHUB`, удалите её (Settings → Secrets and variables → Actions → Variables), иначе плановые задачи будут вызывать Netlify.
7. Netlify-сайт можно оставить на время как запасной или удалить (**Site configuration → Delete project**). Пока он есть, отключите там автосборку, чтобы не тратить кредиты: **Site configuration → Build & deploy → Stop builds**.

## Проверка после деплоя

- `/uz`, `/ru/catalog`, `/en/calendar` открываются, в каталоге 159 записей.
- `/sitemap.xml` и `/robots.txt` отдают ссылки на ваш домен.
- Вход через Telegram работает; в профиле сохраняются данные; в каталоге доступна сортировка «по соответствию».
- Портфолио: загрузка файла и «Скачать PDF».
- Бот отвечает на `/start`, `/picks`, `/saved`, `/settings`; `/test_reminder` присылает напоминание.
- Mini App: кнопка меню бота → каталог в цветах вашей темы Telegram; вкладка «Мои заявки» показывает сохранённое в боте; на странице возможности внизу синяя кнопка «★ Сохранено»; в «Портфолио» кнопка «Прислать PDF в чат» присылает файл от бота.

## Если Vercel недоступен: Netlify

Например, Vercel временно не пускает из-за проверки телефона. Тогда два пути:

1. **Подождать** окончания блокировки и продолжить с шага 3 — код под Vercel готов.
2. **Netlify** — бесплатный тариф, вход через GitHub, Next.js 16 поддерживается официально. Отличия от Vercel:
   - лимиты бесплатного тарифа считаются в кредитах (300 в месяц, хватает примерно на 15 ГБ трафика или около 20 деплоев); когда они кончаются, сайт ставится на паузу до следующего месяца — для старта этого достаточно;
   - встроенного cron в формате `vercel.json` нет — плановые задачи запускает GitHub Actions (файл `.github/workflows/cron.yml` уже в репозитории);
   - на Netlify проект пока не разворачивали: если что-то из списка «Проверка после деплоя» не работает (вероятнее всего — PDF портфолио), текст ошибки ищите в **Logs → Functions**.

Шаги:

1. [app.netlify.com](https://app.netlify.com) → войти через GitHub → **Add new project → Import an existing project → GitHub** → `chancely`. Настройки сборки подтянутся из `netlify.toml` (`npm run build`, Node 22).
2. **Site configuration → Environment variables** — те же переменные, что в таблице шага 3. `NEXT_PUBLIC_SITE_URL` — адрес вида `https://<имя>.netlify.app` (имя можно поменять в **Site configuration → Change site name**, затем **Deploys → Trigger deploy**).
3. Шаги 4 и 5 — как для Vercel, только с адресом `netlify.app` (в `/setdomain`, в `.env.production`).
4. Плановые задачи через GitHub: репозиторий на GitHub → **Settings → Secrets and variables → Actions**:
   - вкладка **Secrets** → **New repository secret**: `CRON_SECRET` — то же значение, что в Netlify;
   - вкладка **Variables** → **New repository variable**: `SITE_URL` = `https://<имя>.netlify.app` и `CRON_VIA_GITHUB` = `true`.
   
   Проверка: вкладка **Actions** → **Cron** → **Run workflow** → `daily`. В логе шага будет ответ задачи, например `{"ok":true,...}`. По расписанию GitHub запускает задачи с опозданием до получаса — для напоминаний «за N дней» это не важно.

Если позже переедете на Vercel, удалите переменную `CRON_VIA_GITHUB` (иначе задачи будут вызываться дважды; повторных сообщений не будет — их отсекает `notification_log`, но это лишняя нагрузка).
