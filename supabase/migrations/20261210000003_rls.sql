-- =============================================================================
-- Chancely: Row Level Security and grants
--
-- Roles (Supabase):
--   anon           visitors without a session
--   authenticated  a Supabase Auth session linked via users.auth_user_id
--   service_role   our server (Next.js API, bot, cron, seed scripts); bypasses RLS
--
-- Rules from the spec:
--   * everyone reads published opportunities;
--   * a user sees and changes only their own data;
--   * writing to opportunities: admins and server scripts only.
-- =============================================================================

alter table public.users                   enable row level security;
alter table public.opportunities           enable row level security;
alter table public.saved_opportunities     enable row level security;
alter table public.dismissed_opportunities enable row level security;
alter table public.achievements            enable row level security;
alter table public.notification_log        enable row level security;
alter table public.submissions             enable row level security;
alter table public.bot_sessions            enable row level security;
alter table public.rate_limits             enable row level security;
alter table public.link_checks             enable row level security;
alter table public.job_state               enable row level security;

-- -----------------------------------------------------------------------------
-- Grants. Supabase grants everything in `public` to anon/authenticated by
-- default; we narrow that so RLS is a second line, not the only one.
-- -----------------------------------------------------------------------------
revoke all on all tables    in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
revoke execute on all functions in schema public from public, anon, authenticated;

-- The server role keeps full access to every function.
grant execute on all functions in schema public to service_role;

-- Pure helpers that are safe for everyone (used inside policies / checks).
grant execute on function public.is_localized(jsonb)            to anon, authenticated;
grant execute on function public.is_http_url(text)              to anon, authenticated;
grant execute on function public.all_http_urls(text[])          to anon, authenticated;
grant execute on function public.all_country_codes(text[])      to anon, authenticated;
grant execute on function public.deadline_state(date, boolean, date) to anon, authenticated;
grant execute on function public.current_app_user_id()          to authenticated;
grant execute on function public.is_admin()                     to anon, authenticated;

-- Server-only functions.
grant execute on function public.check_rate_limit(text, integer, integer)        to service_role;
grant execute on function public.run_daily_maintenance(date)                     to service_role;
grant execute on function public.record_link_check(uuid, boolean, smallint, text) to service_role;
grant execute on function public.due_deadline_reminders(date, integer)           to service_role;

-- Catalogue: public read.
grant select on public.opportunities, public.opportunities_public to anon, authenticated;
-- Admin writes go through the same table, gated by policy.
grant insert, update, delete on public.opportunities to authenticated;

-- Own data.
grant select, delete on public.users to authenticated;
-- Column-level: users can never change role, telegram_id, auth link or service fields.
grant update (
  telegram_username, first_name, email, language, grade, region, interests, goals,
  target_countries, budget_preference, english_level, notifications_enabled,
  digest_frequency, onboarding_completed_at, last_seen_at
) on public.users to authenticated;

grant select, insert, update, delete on public.saved_opportunities     to authenticated;
grant select, insert, delete         on public.dismissed_opportunities to authenticated;
grant select, insert, update, delete on public.achievements            to authenticated;
grant select                         on public.notification_log        to authenticated;
grant select, insert                 on public.submissions             to authenticated;
-- Admin moderation of submissions.
grant update, delete                 on public.submissions             to authenticated;

-- bot_sessions, rate_limits, link_checks, job_state: no grants -> service_role only.

-- Future tables/functions created in `public` must be granted explicitly.
alter default privileges in schema public revoke all on tables    from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;
alter default privileges in schema public grant execute on functions to service_role;

-- -----------------------------------------------------------------------------
-- opportunities
-- -----------------------------------------------------------------------------
create policy "opportunities: read published"
  on public.opportunities for select
  to anon, authenticated
  using (status = 'published' or (select public.is_admin()));

create policy "opportunities: admin insert"
  on public.opportunities for insert
  to authenticated
  with check ((select public.is_admin()));

create policy "opportunities: admin update"
  on public.opportunities for update
  to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

create policy "opportunities: admin delete"
  on public.opportunities for delete
  to authenticated
  using ((select public.is_admin()));

-- -----------------------------------------------------------------------------
-- users
-- -----------------------------------------------------------------------------
create policy "users: read own"
  on public.users for select
  to authenticated
  using (auth_user_id = (select auth.uid()) or (select public.is_admin()));

create policy "users: update own"
  on public.users for update
  to authenticated
  using (auth_user_id = (select auth.uid()))
  with check (auth_user_id = (select auth.uid()));

create policy "users: delete own"
  on public.users for delete
  to authenticated
  using (auth_user_id = (select auth.uid()));

-- -----------------------------------------------------------------------------
-- Per-user tables: one policy per table, owner only.
-- -----------------------------------------------------------------------------
create policy "saved: own"
  on public.saved_opportunities for all
  to authenticated
  using (user_id = (select public.current_app_user_id()))
  with check (user_id = (select public.current_app_user_id()));

create policy "dismissed: own"
  on public.dismissed_opportunities for all
  to authenticated
  using (user_id = (select public.current_app_user_id()))
  with check (user_id = (select public.current_app_user_id()));

create policy "achievements: own"
  on public.achievements for all
  to authenticated
  using (user_id = (select public.current_app_user_id()))
  with check (user_id = (select public.current_app_user_id()));

create policy "notification_log: read own"
  on public.notification_log for select
  to authenticated
  using (user_id = (select public.current_app_user_id()));

-- -----------------------------------------------------------------------------
-- submissions: users create and see their own; admins moderate.
-- -----------------------------------------------------------------------------
create policy "submissions: read own or admin"
  on public.submissions for select
  to authenticated
  using (user_id = (select public.current_app_user_id()) or (select public.is_admin()));

create policy "submissions: create own pending"
  on public.submissions for insert
  to authenticated
  with check (
    user_id = (select public.current_app_user_id())
    and status = 'pending'
    and reviewed_by is null
    and reviewed_at is null
    and opportunity_id is null
  );

create policy "submissions: admin update"
  on public.submissions for update
  to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

create policy "submissions: admin delete"
  on public.submissions for delete
  to authenticated
  using ((select public.is_admin()));
