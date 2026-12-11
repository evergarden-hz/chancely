-- Log in with Google or with email + password (Supabase Auth), next to Telegram.
-- A user now has a Telegram account (telegram_id), a Supabase Auth account (auth_user_id), or both.
-- Users without telegram_id get no bot messages: the reminder and digest code skips them.
-- Safe to apply before the code that uses it: existing rows and code are unaffected.

alter table public.users alter column telegram_id drop not null;

comment on column public.users.telegram_id is 'Telegram account; null for users who signed up with Google or email only.';
comment on column public.users.auth_user_id is 'Supabase Auth account (Google or email + password); null for Telegram-only users.';
