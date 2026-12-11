# Вход через Google и по почте

Кроме Telegram на сайте можно войти через Google или по почте с паролем. Это работает через
Supabase Auth: Supabase проверяет человека, а дальше сайт ставит свою обычную сессию (`gc_session`).

- Новый пользователь Google/почты получает строку в `users` без `telegram_id` (миграция
  `20261211000001_email_google_login.sql` разрешает это) и с `auth_user_id`.
- В профиле есть карточка «Способы входа»: пользователь Telegram может подключить Google или
  почту, а пользователь Google/почты может подключить Telegram (нужно для напоминаний в боте).
- Напоминания и дайджест уходят только тем, у кого есть Telegram.
- Удаление аккаунта удаляет и вход в Supabase Auth.

## Настройка (один раз)

1. Supabase → **Authentication → URL Configuration**:
   - Site URL: `https://gochance.vercel.app`
   - Redirect URLs: добавить `https://gochance.vercel.app/**` (и `http://localhost:3000/**` для разработки).
2. Supabase → **Authentication → Sign In / Providers → Email**: включён. Если не настроена своя
   почта (SMTP), встроенная почта Supabase отправляет письма только участникам команды проекта,
   поэтому выключите **Confirm email**, иначе обычные пользователи не смогут подтвердить почту.
3. Google Cloud Console (console.cloud.google.com):
   - APIs & Services → OAuth consent screen: тип External, название GoChance, ваша почта.
   - Credentials → Create credentials → OAuth client ID → Web application.
   - Authorized redirect URIs: `https://otcatdvfirmglkonyyyy.supabase.co/auth/v1/callback`.
   - Скопировать Client ID и Client secret.
4. Supabase → **Authentication → Sign In / Providers → Google**: включить, вставить Client ID и
   Client secret, сохранить.
5. В Vercel должна быть переменная `NEXT_PUBLIC_SUPABASE_ANON_KEY` (публичный ключ Supabase).
   Новых переменных не нужно.
6. Применить миграцию `20261211000001_email_google_login.sql` (`npx supabase db push`).
