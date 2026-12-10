-- =============================================================================
-- Chancely: functions and views
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Identity helpers for RLS.
-- The app normally talks to the DB from the server with the service role
-- (which bypasses RLS) and scopes every query by the session's user id.
-- These helpers make the same rules hold for any direct client access.
-- SECURITY DEFINER so policies on `users` don't recurse into themselves.
-- -----------------------------------------------------------------------------
create or replace function public.current_app_user_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select u.id from public.users u where u.auth_user_id = auth.uid() limit 1;
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.users u
    where u.auth_user_id = auth.uid() and u.role = 'admin'
  );
$$;

-- -----------------------------------------------------------------------------
-- Deadline state (computed on read, never stored):
--   open                 deadline in the future
--   closing_soon         deadline within 14 days
--   awaiting_next_cycle  deadline passed (or unknown) but the programme repeats yearly
--   closed               deadline passed, one-off
--   no_deadline          no date and not recurring (rolling admission / always open)
-- `today` is a parameter so tests and the Tashkent timezone are explicit.
-- -----------------------------------------------------------------------------
create type public.deadline_state as enum ('open', 'closing_soon', 'awaiting_next_cycle', 'closed', 'no_deadline');

create or replace function public.deadline_state(
  p_deadline date,
  p_is_recurring boolean,
  p_today date default (now() at time zone 'Asia/Tashkent')::date
)
returns public.deadline_state
language sql
immutable
parallel safe
set search_path = ''
as $$
  select case
    when p_deadline is null and p_is_recurring then 'awaiting_next_cycle'::public.deadline_state
    when p_deadline is null then 'no_deadline'
    when p_deadline < p_today and p_is_recurring then 'awaiting_next_cycle'
    when p_deadline < p_today then 'closed'
    when p_deadline <= p_today + 14 then 'closing_soon'
    else 'open'
  end;
$$;

-- Public read model: published opportunities + computed deadline state.
-- security_invoker = true -> RLS of the base table applies to the caller.
create or replace view public.opportunities_public
with (security_invoker = true)
as
select
  o.*,
  public.deadline_state(o.application_deadline, o.is_recurring,
                        (now() at time zone 'Asia/Tashkent')::date) as deadline_state,
  case when o.application_deadline is null then null
       else o.application_deadline - (now() at time zone 'Asia/Tashkent')::date
  end as days_left
from public.opportunities o
where o.status = 'published';

-- -----------------------------------------------------------------------------
-- Rate limiting: atomic fixed-window counter.
-- Returns true if the call is allowed. Server-only (service_role).
-- -----------------------------------------------------------------------------
create or replace function public.check_rate_limit(
  p_key text,
  p_limit integer,
  p_window_seconds integer
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_window timestamptz;
  v_count  integer;
begin
  if p_limit <= 0 or p_window_seconds <= 0 then
    raise exception 'invalid rate limit arguments';
  end if;

  v_window := to_timestamp(floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds);

  insert into public.rate_limits as rl (key, window_start, count)
  values (p_key, v_window, 1)
  on conflict (key, window_start) do update set count = rl.count + 1
  returning rl.count into v_count;

  return v_count <= p_limit;
end;
$$;

-- -----------------------------------------------------------------------------
-- Daily maintenance (called by the daily cron job).
--  1. verified records not re-checked for 90 days -> needs_check
--  2. recurring records whose deadline passed -> needs_check
--     (the new cycle's dates have to be looked up; the record itself stays
--      published and shows "awaiting next cycle")
--  3. one-off records whose event is over -> archived
--  4. housekeeping of service tables
-- Returns counts per step.
-- -----------------------------------------------------------------------------
create or replace function public.run_daily_maintenance(
  p_today date default (now() at time zone 'Asia/Tashkent')::date
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_stale     integer;
  v_passed    integer;
  v_archived  integer;
  v_rl        integer;
  v_notif     integer;
  v_links     integer;
begin
  update public.opportunities
     set verification_status = 'needs_check'
   where verification_status = 'verified'
     and status <> 'archived'
     and (last_verified_at is null or last_verified_at < p_today - 90);
  get diagnostics v_stale = row_count;

  update public.opportunities
     set verification_status = 'needs_check'
   where verification_status = 'verified'
     and status = 'published'
     and is_recurring
     and application_deadline < p_today;
  get diagnostics v_passed = row_count;

  update public.opportunities
     set status = 'archived'
   where status = 'published'
     and not is_recurring
     and coalesce(event_end, application_deadline) < p_today - 30;
  get diagnostics v_archived = row_count;

  delete from public.rate_limits where window_start < now() - interval '1 day';
  get diagnostics v_rl = row_count;

  delete from public.notification_log where sent_at < now() - interval '400 days';
  get diagnostics v_notif = row_count;

  delete from public.link_checks where checked_at < now() - interval '180 days';
  get diagnostics v_links = row_count;

  return jsonb_build_object(
    'marked_stale', v_stale,
    'marked_deadline_passed', v_passed,
    'archived', v_archived,
    'deleted_rate_limits', v_rl,
    'deleted_notifications', v_notif,
    'deleted_link_checks', v_links
  );
end;
$$;

-- -----------------------------------------------------------------------------
-- Record a link check result and update the opportunity's link health.
-- Two consecutive failures -> broken + needs_check (one failure can be a blip).
-- -----------------------------------------------------------------------------
create or replace function public.record_link_check(
  p_opportunity_id uuid,
  p_ok boolean,
  p_http_status smallint default null,
  p_error text default null
)
returns public.link_status
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_url    text;
  v_fails  smallint;
  v_status public.link_status;
begin
  select official_url into v_url from public.opportunities where id = p_opportunity_id;
  if v_url is null then
    raise exception 'opportunity % not found', p_opportunity_id;
  end if;

  insert into public.link_checks (opportunity_id, url, ok, http_status, error)
  values (p_opportunity_id, v_url, p_ok, p_http_status, left(p_error, 500));

  update public.opportunities
     set link_fail_count  = case when p_ok then 0 else link_fail_count + 1 end,
         link_checked_at  = now(),
         link_http_status = p_http_status,
         link_status      = case
                              when p_ok then 'ok'
                              when link_fail_count + 1 >= 2 then 'broken'
                              else link_status
                            end,
         verification_status = case
                              when not p_ok and link_fail_count + 1 >= 2 and verification_status = 'verified'
                                then 'needs_check'
                              else verification_status
                            end
   where id = p_opportunity_id
  returning link_fail_count, link_status into v_fails, v_status;

  return v_status;
end;
$$;

-- -----------------------------------------------------------------------------
-- Deadline reminders due today: saved items with remind = true whose deadline
-- is exactly 30/14/7/3/1 days away, for users who allow notifications and have
-- not blocked the bot, and that were not sent yet (checked via notification_log).
-- -----------------------------------------------------------------------------
create or replace function public.due_deadline_reminders(
  p_today date default (now() at time zone 'Asia/Tashkent')::date,
  p_limit integer default 500
)
returns table (
  user_id        uuid,
  telegram_id    bigint,
  language       public.app_language,
  opportunity_id uuid,
  slug           text,
  title          jsonb,
  deadline       date,
  days_left      integer,
  dedupe_key     text
)
language sql
stable
security definer
set search_path = ''
as $$
  select u.id, u.telegram_id, u.language, o.id, o.slug, o.title,
         o.application_deadline,
         (o.application_deadline - p_today)::integer,
         'deadline:' || (o.application_deadline - p_today) || ':' || o.id || ':' || o.application_deadline
    from public.saved_opportunities s
    join public.users u          on u.id = s.user_id
    join public.opportunities o  on o.id = s.opportunity_id
   where s.remind
     and s.status in ('interested', 'preparing')
     and u.notifications_enabled
     and u.bot_blocked_at is null
     and o.status = 'published'
     and o.application_deadline - p_today in (30, 14, 7, 3, 1)
     and not exists (
       select 1 from public.notification_log n
        where n.user_id = u.id
          and n.dedupe_key = 'deadline:' || (o.application_deadline - p_today) || ':' || o.id || ':' || o.application_deadline
     )
   order by o.application_deadline, u.id
   limit p_limit;
$$;
