-- =============================================================================
-- Chancely: core schema
-- Types, tables, indexes, updated_at triggers.
-- Keep enum values in sync with src/lib/constants.ts (checked by `npm run db:check-enums`).
-- =============================================================================

create extension if not exists pgcrypto with schema extensions;

-- -----------------------------------------------------------------------------
-- Enums
-- -----------------------------------------------------------------------------
create type public.app_language        as enum ('uz', 'ru', 'en');
create type public.opportunity_type    as enum ('olympiad', 'contest_grant', 'summer_program', 'scholarship');
create type public.opportunity_format  as enum ('online', 'offline', 'hybrid');
create type public.opportunity_level   as enum ('school', 'regional', 'national', 'international');
create type public.cost_type           as enum ('free', 'paid');
create type public.funding_type        as enum ('full', 'partial', 'none');
create type public.verification_status as enum ('verified', 'needs_check', 'outdated');
create type public.publication_status  as enum ('draft', 'published', 'archived');
create type public.link_status         as enum ('ok', 'broken', 'unknown');

create type public.subject as enum (
  'math', 'physics', 'chemistry', 'biology', 'computer_science', 'astronomy',
  'geography', 'history', 'economics', 'business', 'social_sciences', 'law',
  'languages', 'literature', 'art', 'music', 'engineering', 'robotics',
  'environment', 'medicine', 'general'
);

-- 12 viloyat + Toshkent shahri + Qoraqalpog'iston Respublikasi
create type public.uz_region as enum (
  'andijan', 'bukhara', 'fergana', 'jizzakh', 'kashkadarya', 'khorezm',
  'namangan', 'navoi', 'samarkand', 'surkhandarya', 'syrdarya',
  'tashkent_region', 'tashkent_city', 'karakalpakstan'
);

create type public.user_role          as enum ('user', 'admin');
create type public.user_goal          as enum ('olympiads', 'study_abroad', 'summer_schools', 'grants');
create type public.budget_preference  as enum ('free_only', 'any');
create type public.english_level      as enum ('none', 'a1', 'a2', 'b1', 'b2', 'c1', 'c2');
create type public.digest_frequency   as enum ('weekly', 'off');
create type public.application_status as enum ('interested', 'preparing', 'submitted', 'result_received');
create type public.achievement_type   as enum ('olympiad', 'contest', 'project', 'volunteering', 'course', 'other');
create type public.submission_status  as enum ('pending', 'approved', 'rejected');
create type public.notification_status as enum ('sent', 'failed');

-- -----------------------------------------------------------------------------
-- Helpers
-- -----------------------------------------------------------------------------

-- A localized text object: {"uz": "...", "ru": "...", "en": "..."}, all three non-empty.
create or replace function public.is_localized(j jsonb)
returns boolean
language sql
immutable
parallel safe
set search_path = ''
as $$
  -- coalesce: a missing key yields NULL, and a CHECK constraint treats NULL as "passed".
  select coalesce(
       jsonb_typeof(j) = 'object'
       and jsonb_typeof(j -> 'uz') = 'string' and length(btrim(j ->> 'uz')) > 0
       and jsonb_typeof(j -> 'ru') = 'string' and length(btrim(j ->> 'ru')) > 0
       and jsonb_typeof(j -> 'en') = 'string' and length(btrim(j ->> 'en')) > 0,
       false);
$$;

create or replace function public.is_http_url(u text)
returns boolean
language sql
immutable
parallel safe
set search_path = ''
as $$
  select coalesce(u ~ '^https?://[^\s/$.?#].[^\s]*$', false);
$$;

create or replace function public.all_http_urls(arr text[])
returns boolean
language sql
immutable
parallel safe
set search_path = ''
as $$
  select coalesce(bool_and(public.is_http_url(x)), true) from unnest(arr) as x;
$$;

create or replace function public.all_country_codes(arr text[])
returns boolean
language sql
immutable
parallel safe
set search_path = ''
as $$
  select coalesce(bool_and(x ~ '^[A-Z]{2}$'), true) from unnest(arr) as x;
$$;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- -----------------------------------------------------------------------------
-- users
-- Our own profile table. Identity = Telegram account (telegram_id).
-- auth_user_id optionally links to a Supabase Auth user so that RLS policies
-- based on auth.uid() work if the client ever talks to the DB directly.
-- -----------------------------------------------------------------------------
create table public.users (
  id                      uuid primary key default gen_random_uuid(),
  auth_user_id            uuid unique references auth.users (id) on delete set null,
  telegram_id             bigint not null unique,
  telegram_username       text check (telegram_username ~ '^[A-Za-z0-9_]{3,64}$'),
  first_name              text check (length(first_name) <= 128),
  email                   text check (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  language                public.app_language not null default 'uz',
  -- 9-11 is the target audience; 8 and 12 (gap year / graduate) are allowed for edge cases.
  grade                   smallint check (grade between 8 and 12),
  region                  public.uz_region,
  interests               public.subject[] not null default '{}',
  goals                   public.user_goal[] not null default '{}',
  -- ISO 3166-1 alpha-2 codes; empty array = any country.
  target_countries        text[] not null default '{}'
                          check (public.all_country_codes(target_countries)
                                 and coalesce(array_length(target_countries, 1), 0) <= 50),
  budget_preference       public.budget_preference not null default 'any',
  english_level           public.english_level,
  notifications_enabled   boolean not null default true,
  digest_frequency        public.digest_frequency not null default 'weekly',
  role                    public.user_role not null default 'user',
  onboarding_completed_at timestamptz,
  -- Set when Telegram answers 403 (user blocked the bot): stop sending until they come back.
  bot_blocked_at          timestamptz,
  last_seen_at            timestamptz,
  created_at              timestamptz not null default now(),
  updated_at              timestamptz not null default now()
);

create trigger users_set_updated_at
  before update on public.users
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- opportunities
-- -----------------------------------------------------------------------------
create table public.opportunities (
  id                     uuid primary key default gen_random_uuid(),
  slug                   text not null unique
                         check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug) <= 120),
  type                   public.opportunity_type not null,

  title                  jsonb not null check (public.is_localized(title)),
  short_description      jsonb not null check (public.is_localized(short_description)),
  description            jsonb not null check (public.is_localized(description)),

  organizer              text not null check (length(btrim(organizer)) between 2 and 200),
  -- ISO 3166-1 alpha-2 of the host country; 'UZ' for local. Null = online / many countries.
  country                text check (country ~ '^[A-Z]{2}$'),
  city                   text check (length(city) <= 100),
  format                 public.opportunity_format not null,
  level                  public.opportunity_level not null,
  subjects               public.subject[] not null default '{}',

  grade_min              smallint check (grade_min between 1 and 12),
  grade_max              smallint check (grade_max between 1 and 12),
  age_min                smallint check (age_min between 5 and 30),
  age_max                smallint check (age_max between 5 and 30),
  open_to_uzbekistan     boolean not null default true,

  cost_type              public.cost_type not null,
  fee_amount             numeric(12, 2) check (fee_amount >= 0),
  fee_currency           text check (fee_currency ~ '^[A-Z]{3}$'),
  funding                public.funding_type,

  -- Localized free text, e.g. {"uz": "IELTS 6.5+", "ru": "IELTS 6.5+", "en": "IELTS 6.5+"}.
  language_requirements  jsonb check (language_requirements is null or public.is_localized(language_requirements)),
  -- Minimal English level (CEFR) for matching; null = not required / unknown.
  min_english_level      public.english_level,
  -- Conditions that do not fit the structured fields (citizenship quirks, nomination by school, ...).
  eligibility_notes      jsonb check (eligibility_notes is null or public.is_localized(eligibility_notes)),

  application_deadline   date,
  -- e.g. "Deadline differs by country" / "23:59 GMT".
  deadline_note          jsonb check (deadline_note is null or public.is_localized(deadline_note)),
  event_start            date,
  event_end              date,
  is_recurring           boolean not null default false,
  typical_deadline_month smallint check (typical_deadline_month between 1 and 12),

  official_url           text not null check (public.is_http_url(official_url)),
  application_url        text check (application_url is null or public.is_http_url(application_url)),
  sources                text[] not null default '{}' check (public.all_http_urls(sources)),

  last_verified_at       date,
  verification_status    public.verification_status not null default 'needs_check',

  -- Link health is tracked separately from data freshness.
  link_status            public.link_status not null default 'unknown',
  link_checked_at        timestamptz,
  link_http_status       smallint,
  link_fail_count        smallint not null default 0,

  tags                   text[] not null default '{}',
  status                 public.publication_status not null default 'draft',

  -- Generated full-text index over all three languages + organizer.
  search                 tsvector generated always as (
                           to_tsvector('simple'::regconfig,
                             coalesce(title ->> 'uz', '') || ' ' || coalesce(title ->> 'ru', '') || ' ' ||
                             coalesce(title ->> 'en', '') || ' ' || organizer || ' ' ||
                             coalesce(short_description ->> 'uz', '') || ' ' ||
                             coalesce(short_description ->> 'ru', '') || ' ' ||
                             coalesce(short_description ->> 'en', ''))
                         ) stored,

  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now(),

  constraint opportunities_grade_range check (grade_min is null or grade_max is null or grade_min <= grade_max),
  constraint opportunities_age_range   check (age_min is null or age_max is null or age_min <= age_max),
  constraint opportunities_event_range check (event_start is null or event_end is null or event_start <= event_end),
  constraint opportunities_fee check (
    (cost_type = 'free' and coalesce(fee_amount, 0) = 0)
    or (cost_type = 'paid' and (fee_amount is null or fee_currency is not null))
  ),
  -- Rule from the spec: no exact date for a recurring programme -> remember the usual month.
  constraint opportunities_recurring_month check (
    application_deadline is not null or not is_recurring or typical_deadline_month is not null
  ),
  -- Nothing gets published without a source and a verification date.
  constraint opportunities_published_has_sources check (
    status <> 'published'
    or (coalesce(array_length(sources, 1), 0) >= 1 and last_verified_at is not null)
  )
);

create index opportunities_type_idx      on public.opportunities (type) where status = 'published';
create index opportunities_deadline_idx  on public.opportunities (application_deadline) where status = 'published';
create index opportunities_status_idx    on public.opportunities (status, verification_status);
create index opportunities_subjects_idx  on public.opportunities using gin (subjects);
create index opportunities_tags_idx      on public.opportunities using gin (tags);
create index opportunities_search_idx    on public.opportunities using gin (search);
create index opportunities_link_idx      on public.opportunities (link_checked_at nulls first) where status <> 'archived';

create trigger opportunities_set_updated_at
  before update on public.opportunities
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- saved_opportunities: application tracker
-- -----------------------------------------------------------------------------
create table public.saved_opportunities (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null references public.users (id) on delete cascade,
  opportunity_id uuid not null references public.opportunities (id) on delete cascade,
  status         public.application_status not null default 'interested',
  -- "Remind me" button: deadline reminders for this item.
  remind         boolean not null default true,
  result         text check (length(result) <= 500),
  notes          text check (length(notes) <= 5000),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  unique (user_id, opportunity_id)
);

create index saved_opportunities_opportunity_idx on public.saved_opportunities (opportunity_id);

create trigger saved_opportunities_set_updated_at
  before update on public.saved_opportunities
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- dismissed_opportunities: "Not interested" (bot / recommendations)
-- -----------------------------------------------------------------------------
create table public.dismissed_opportunities (
  user_id        uuid not null references public.users (id) on delete cascade,
  opportunity_id uuid not null references public.opportunities (id) on delete cascade,
  created_at     timestamptz not null default now(),
  primary key (user_id, opportunity_id)
);

-- -----------------------------------------------------------------------------
-- achievements: portfolio
-- -----------------------------------------------------------------------------
create table public.achievements (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null references public.users (id) on delete cascade,
  title            text not null check (length(btrim(title)) between 1 and 200),
  type             public.achievement_type not null,
  level            public.opportunity_level,
  date             date,
  result           text check (length(result) <= 200),
  description      text check (length(description) <= 2000),
  -- Path inside the private "proofs" storage bucket: <user_id>/<uuid>.<ext>
  proof_file_path  text check (proof_file_path ~ '^[0-9a-f-]{36}/[A-Za-z0-9._-]+$'),
  proof_file_name  text check (length(proof_file_name) <= 200),
  opportunity_id   uuid references public.opportunities (id) on delete set null,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create index achievements_user_idx on public.achievements (user_id, date desc nulls last);

create trigger achievements_set_updated_at
  before update on public.achievements
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- notification_log: what was sent to whom, so nothing is sent twice.
-- dedupe_key examples:
--   deadline:30:<opportunity_id>:<deadline date>
--   digest:<ISO week, e.g. 2026-W50>
-- The deadline date is part of the key, so a new cycle (new date) gets fresh reminders.
-- -----------------------------------------------------------------------------
create table public.notification_log (
  id             bigint generated always as identity primary key,
  user_id        uuid not null references public.users (id) on delete cascade,
  opportunity_id uuid references public.opportunities (id) on delete set null,
  kind           text not null check (kind ~ '^[a-z0-9_]+$'),
  dedupe_key     text not null,
  channel        text not null default 'telegram',
  status         public.notification_status not null default 'sent',
  error          text,
  sent_at        timestamptz not null default now(),
  unique (user_id, dedupe_key)
);

create index notification_log_sent_idx on public.notification_log (sent_at);

-- -----------------------------------------------------------------------------
-- submissions: user-suggested opportunities -> admin moderation queue
-- -----------------------------------------------------------------------------
create table public.submissions (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid references public.users (id) on delete set null,
  title          text not null check (length(btrim(title)) between 3 and 300),
  url            text not null check (public.is_http_url(url)),
  type           public.opportunity_type,
  comment        text check (length(comment) <= 2000),
  status         public.submission_status not null default 'pending',
  reviewed_by    uuid references public.users (id) on delete set null,
  reviewed_at    timestamptz,
  review_note    text check (length(review_note) <= 2000),
  opportunity_id uuid references public.opportunities (id) on delete set null,
  created_at     timestamptz not null default now()
);

create index submissions_status_idx on public.submissions (status, created_at);

-- -----------------------------------------------------------------------------
-- Service tables (server only, no client access)
-- -----------------------------------------------------------------------------

-- grammY session storage (onboarding state etc.)
create table public.bot_sessions (
  key        text primary key,
  value      jsonb not null,
  updated_at timestamptz not null default now()
);

-- Fixed-window rate limiting for API routes and the bot.
create table public.rate_limits (
  key          text not null,
  window_start timestamptz not null,
  count        integer not null default 0,
  primary key (key, window_start)
);

-- History of link checks (official_url availability).
create table public.link_checks (
  id             bigint generated always as identity primary key,
  opportunity_id uuid not null references public.opportunities (id) on delete cascade,
  url            text not null,
  ok             boolean not null,
  http_status    smallint,
  error          text,
  checked_at     timestamptz not null default now()
);

create index link_checks_opportunity_idx on public.link_checks (opportunity_id, checked_at desc);

-- Cursor/state for batched cron jobs (Vercel functions are limited to ~300 s).
create table public.job_state (
  name       text primary key,
  state      jsonb not null default '{}',
  updated_at timestamptz not null default now()
);
