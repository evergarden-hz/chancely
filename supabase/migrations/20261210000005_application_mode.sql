-- =============================================================================
-- How a student gets in. Needed for olympiads like IMO/IPhO: nobody "applies";
-- the national team is selected through the national olympiad.
--   direct              the student registers / applies personally
--   national_selection  through the national olympiad / national team selection
--   school_nomination   the school or an organisation nominates the student
-- =============================================================================

create type public.application_mode as enum ('direct', 'national_selection', 'school_nomination');

alter table public.opportunities
  add column application_mode public.application_mode not null default 'direct';

-- The "typical deadline month" rule only makes sense for direct applications.
alter table public.opportunities drop constraint opportunities_recurring_month;
alter table public.opportunities add constraint opportunities_recurring_month check (
  application_deadline is not null
  or not is_recurring
  or application_mode <> 'direct'
  or typical_deadline_month is not null
);

-- Cost is often not published for national-team olympiads: allow "unknown" (null)
-- instead of guessing. The "free" filter simply does not match unknown records.
alter table public.opportunities alter column cost_type drop not null;
-- Same for format (online/offline) when the organiser does not state it.
alter table public.opportunities alter column format drop not null;

-- Views select o.* at creation time: recreate so the new column is exposed.
drop view public.opportunities_public;
create view public.opportunities_public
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

grant select on public.opportunities_public to anon, authenticated;
