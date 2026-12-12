-- =============================================================================
-- GoChance Pro, paid with Telegram Stars (XTR) inside the bot. A test before Payme/Click.
-- users.pro_until: Pro is active while it is in the future.
-- star_payments: one row per successful payment (Telegram's charge id is unique, so a
-- repeated update is a no-op): Pro plans and one-off purchases (mentor essay review,
-- mock interview), kept for refunds, accounting and tracking what was delivered.
-- winner_essays: essays of students who were admitted, with an analysis; full text is Pro.
-- Added by the admin (real essays, with the author's permission), never generated.
-- =============================================================================

alter table public.users add column pro_until timestamptz;

create table public.star_payments (
  id           bigint generated always as identity primary key,
  user_id      uuid references public.users (id) on delete set null,
  telegram_id  bigint not null,
  product      text not null check (product in ('month', 'season', 'essay_review', 'mock_interview')),
  stars        int not null check (stars > 0),
  charge_id    text not null unique,
  -- Pro plans: the new pro_until. One-offs: null.
  pro_until    timestamptz,
  -- One-offs: set by the admin once the review / interview took place.
  fulfilled_at timestamptz,
  refunded_at  timestamptz,
  created_at   timestamptz not null default now()
);

create index star_payments_user_idx on public.star_payments (user_id);

create table public.winner_essays (
  id             uuid primary key default gen_random_uuid(),
  opportunity_id uuid references public.opportunities (id) on delete set null,
  -- Shown when the programme is not in our base (or as a short label).
  program        text not null check (length(btrim(program)) between 2 and 120),
  year           int check (year between 2000 and 2100),
  -- Who wrote it, without names: "11th grade, Samarkand".
  author_note    text check (length(author_note) <= 200),
  prompt         text check (length(prompt) <= 1000),
  body           text not null check (length(btrim(body)) between 100 and 20000),
  -- Why it worked: what the student did well.
  analysis       text check (length(analysis) <= 5000),
  language       public.app_language not null default 'en',
  published      boolean not null default false,
  created_at     timestamptz not null default now()
);

create index winner_essays_pub_idx on public.winner_essays (created_at desc) where published;

-- Server-only (service role); no policies.
alter table public.star_payments enable row level security;
alter table public.winner_essays enable row level security;
