# Деплой на Vercel: сайт, бот, плановые задачи (Windows и macOS)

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

1. Допишите в `.env.production` три строки — те же значения, что в Vercel:

```
TELEGRAM_BOT_TOKEN=токен от BotFather
TELEGRAM_WEBHOOK_SECRET=тот же секрет, что в Vercel
NEXT_PUBLIC_SITE_URL=https://gochance.vercel.app
```

2. Зарегистрируйте webhook, меню команд на трёх языках и кнопку меню:

```bash
npm run bot:setup -- --env .env.production
```

Скрипт напечатает адрес webhook. Откройте бота в Telegram → `/start`: должен прийти выбор языка, затем вопросы кнопками и подборка.

3. Плановые задачи Vercel подхватит сам из `vercel.json` (Settings → Cron Jobs): напоминания и обслуживание базы — каждый день в 08:00 по Ташкенту, дайджест — по понедельникам в 09:00. На тарифе Hobby задача срабатывает в пределах часа от указанного времени.

4. Проверка напоминания (критерий Этапа 4):
   - сохраните в боте любую возможность с дедлайном и отправьте боту `/test_reminder` — напоминание придёт сразу (команда работает только для id из `ADMIN_TELEGRAM_IDS`);
   - или запустите ежедневную задачу вручную: Vercel → Settings → Cron Jobs → **Run** у `/api/cron/daily`. Напоминание уходит, только если до дедлайна ровно 30, 14, 7, 3 или 1 день; ответ задачи покажет, сколько было отправлено.

Если бот молчит: проверьте, что `TELEGRAM_BOT_TOKEN` и `TELEGRAM_WEBHOOK_SECRET` в Vercel совпадают с `.env.production`, сделайте **Redeploy** и снова `npm run bot:setup -- --env .env.production` — он напечатает последнюю ошибку webhook, если она была.

## 6. Свой домен (необязательно)

1. Купите домен у аккредитованного ICANN регистратора (Cloudflare Registrar, Namecheap, Porkbun и т. п.).
2. Vercel → проект → **Settings → Domains** → добавьте домен и пропишите у регистратора DNS-записи, которые покажет Vercel.
3. Поменяйте `NEXT_PUBLIC_SITE_URL` на новый адрес (в Vercel и в `.env.production`), сделайте **Redeploy**, повторите `/setdomain` в BotFather с новым доменом и `npm run bot:setup -- --env .env.production`.

## Проверка после деплоя

- `/uz`, `/ru/catalog`, `/en/calendar` открываются, в каталоге 159 записей.
- `/sitemap.xml` и `/robots.txt` отдают ссылки на ваш домен.
- Вход через Telegram работает; в профиле сохраняются данные; в каталоге доступна сортировка «по соответствию».
- Портфолио: загрузка файла и «Скачать PDF».
- Бот отвечает на `/start`, `/picks`, `/saved`, `/settings`; `/test_reminder` присылает напоминание.
