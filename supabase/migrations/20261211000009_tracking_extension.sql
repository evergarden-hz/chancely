-- =============================================================================
-- v2 stage 1c: after submission (dates + outcome) and Chrome extension tokens.
-- =============================================================================

-- Tracker: when it was sent, interview and results dates, and how it ended.
create type public.application_outcome as enum ('accepted', 'waitlisted', 'rejected');

alter table public.saved_opportunities
  add column submitted_on date,
  add column interview_on date,
  add column results_on   date,
  add column outcome      public.application_outcome;

-- Daily cron looks up tomorrow's interviews and today's results.
create index saved_opportunities_interview_idx on public.saved_opportunities (interview_on) where interview_on is not null;
create index saved_opportunities_results_idx   on public.saved_opportunities (results_on)   where results_on is not null and outcome is null;

-- -----------------------------------------------------------------------------
-- extension_tokens: the Chrome extension reads the applicant profile with a
-- personal token. Only a SHA-256 hash is stored; the token is shown once.
-- Read-only by design: the extension endpoint only ever selects.
-- -----------------------------------------------------------------------------
create table public.extension_tokens (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references public.users (id) on delete cascade,
  token_hash   text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  created_at   timestamptz not null default now(),
  last_used_at timestamptz,
  revoked_at   timestamptz
);

create index extension_tokens_user_idx on public.extension_tokens (user_id);

alter table public.extension_tokens enable row level security;
create policy "extension_tokens: own" on public.extension_tokens for all to authenticated
  using (user_id = (select public.current_app_user_id())) with check (user_id = (select public.current_app_user_id()));

grant select, insert, update, delete on public.extension_tokens to authenticated;
grant all on public.extension_tokens to service_role;
