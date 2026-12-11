-- =============================================================================
-- v2 stage 1b: what a programme asks for (documents, tests, essays, recommendations).
-- Same rule as the rest of the record: only from the official site, with the source
-- and the date it was checked. Null = not researched / not published by the organiser.
-- The shape of `requirements` is checked by zod (src/lib/schemas/requirements.ts);
-- here only that it is an object and that it never comes without a source and date.
-- =============================================================================

alter table public.opportunities
  add column requirements jsonb,
  add column requirements_sources text[] not null default '{}',
  add column requirements_verified_at date;

alter table public.opportunities add constraint opportunities_requirements_shape check (
  requirements is null or jsonb_typeof(requirements) = 'object'
);
alter table public.opportunities add constraint opportunities_requirements_sourced check (
  requirements is null
  or (cardinality(requirements_sources) > 0 and requirements_verified_at is not null)
);

-- Views select o.* at creation time: recreate so the new columns are exposed.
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
