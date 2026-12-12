-- =============================================================================
-- GoChance Pro, paid with Telegram Stars (XTR) inside the bot. A test before Payme/Click.
-- users.pro_until: Pro is active while it is in the future. star_payments: one row per
-- successful payment (Telegram's charge id is unique, so a repeated update is a no-op),
-- kept for refunds and accounting.
-- =============================================================================

alter table public.users add column pro_until timestamptz;

create table public.star_payments (
  id                 bigint generated always as identity primary key,
  user_id            uuid references public.users (id) on delete set null,
  telegram_id        bigint not null,
  plan               text not null check (plan in ('month', 'season')),
  stars              int not null check (stars > 0),
  charge_id          text not null unique,
  pro_until          timestamptz not null,
  refunded_at        timestamptz,
  created_at         timestamptz not null default now()
);

create index star_payments_user_idx on public.star_payments (user_id);

-- Server-only (service role); no policies.
alter table public.star_payments enable row level security;
