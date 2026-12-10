# Деплой сайта на Vercel (Windows)

Понадобятся аккаунты: GitHub (репозиторий уже там), [Supabase](https://supabase.com), [Vercel](https://vercel.com) и Telegram. Всё бесплатно: Supabase Free и Vercel Hobby. Ключи вводятся только в `.env` на вашем компьютере и в настройках Vercel; в репозиторий и в чат их не кладите.

Команды ниже — для PowerShell или cmd в папке репозитория.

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

3. Загрузите данные. В `.env` впишите `DATABASE_URL` — строку подключения из Supabase → **Connect** → *Session pooler* (с вашим паролем), затем:

```bash
npm run seed:import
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

`ALLOW_DEV_LOGIN` и `DATABASE_URL` на Vercel не нужны. `TELEGRAM_WEBHOOK_SECRET` и `CRON_SECRET` понадобятся на Этапе 4 (бот).

Случайную строку для `SESSION_SECRET` можно получить так:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

3. **Deploy**. Через минуту-две сайт будет доступен по адресу `https://<имя-проекта>.vercel.app`. Если имя `gochance` свободно, переименуйте проект в Settings → General, чтобы получить `gochance.vercel.app`, и поправьте `NEXT_PUBLIC_SITE_URL` (затем **Redeploy**).

## 4. Вход через Telegram

Telegram пускает кнопку входа только на домене, привязанном к боту:

1. [@BotFather](https://t.me/BotFather) → `/setdomain` → выберите бота → отправьте домен без `https://`, например `gochance.vercel.app`.
2. Откройте сайт → «Войти» → кнопка Telegram → подтвердите вход в Telegram. Первый вход ведёт в профиль; если ваш id есть в `ADMIN_TELEGRAM_IDS`, в меню появится «Админка».

Кнопка входа работает только по HTTPS и только на домене из `/setdomain`. На `localhost` используйте Dev login.

## 5. Свой домен (необязательно)

1. Купите домен у аккредитованного ICANN регистратора (Cloudflare Registrar, Namecheap, Porkbun и т. п.).
2. Vercel → проект → **Settings → Domains** → добавьте домен и пропишите у регистратора DNS-записи, которые покажет Vercel.
3. Поменяйте `NEXT_PUBLIC_SITE_URL` на новый адрес, сделайте **Redeploy** и повторите `/setdomain` в BotFather с новым доменом.

## Проверка после деплоя

- `/uz`, `/ru/catalog`, `/en/calendar` открываются, в каталоге 159 записей.
- `/sitemap.xml` и `/robots.txt` отдают ссылки на ваш домен.
- Вход через Telegram работает; в профиле сохраняются данные; в каталоге доступна сортировка «по соответствию».
- Портфолио: загрузка файла и «Скачать PDF».
