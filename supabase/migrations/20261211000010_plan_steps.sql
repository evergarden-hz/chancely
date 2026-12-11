-- =============================================================================
-- v2 stage 3: application checklist with a backward plan from the deadline.
-- Auto steps are generated from what the programme requires and the student does not
-- have yet (src/lib/plan.ts); the student can move dates, tick steps and add own steps.
-- =============================================================================

create type public.plan_step_kind as enum (
  'book_test', 'take_test', 'ask_recommendation', 'follow_recommendation',
  'write_essay', 'documents', 'final_check', 'submit', 'custom'
);

create table public.plan_steps (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.users (id) on delete cascade,
  saved_id    uuid not null references public.saved_opportunities (id) on delete cascade,
  kind        public.plan_step_kind not null,
  -- Auto steps: a stable key of the requirement ("take:ielts", "essay:0"), so regeneration updates
  -- the same row. Own steps: no ref, a title instead.
  ref         text check (ref ~ '^[a-z_]+(:[a-z0-9_]+)?$'),
  title       text check (length(btrim(title)) between 1 and 200),
  -- What the title needs ({"test": "ielts", "min": 6.5}, {"i": 0}, {"docs": [...]}).
  params      jsonb not null default '{}' check (jsonb_typeof(params) = 'object'),
  due_on      date not null,
  -- The student moved the date: regeneration leaves it alone.
  due_edited  boolean not null default false,
  done_at     timestamptz,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (saved_id, ref),
  constraint plan_steps_custom_titled check ((kind = 'custom') = (title is not null) and (kind = 'custom') = (ref is null))
);

create index plan_steps_user_due_idx on public.plan_steps (user_id, due_on) where done_at is null;
create index plan_steps_due_idx on public.plan_steps (due_on) where done_at is null;

create trigger plan_steps_set_updated_at
  before update on public.plan_steps
  for each row execute function public.set_updated_at();

alter table public.plan_steps enable row level security;
create policy "plan_steps: own" on public.plan_steps for all to authenticated
  using (user_id = (select public.current_app_user_id()))
  with check (
    user_id = (select public.current_app_user_id())
    and exists (select 1 from public.saved_opportunities s where s.id = saved_id and s.user_id = (select public.current_app_user_id()))
  );

grant select, insert, update, delete on public.plan_steps to authenticated;
grant all on public.plan_steps to service_role;
