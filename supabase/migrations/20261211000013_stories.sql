-- =============================================================================
-- v2 stage 6: graduate stories. A student who got in (or won) tells how, tied to an
-- opportunity; it is published only after the admin approves it, with the author's consent,
-- and the author decides whether their name is shown. Others can ask the author a question:
-- the question and the answer are each moderated before anyone sees them (no open threads).
-- =============================================================================

create type public.story_outcome as enum ('admitted', 'won', 'participated');

create table public.stories (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null references public.users (id) on delete cascade,
  opportunity_id uuid not null references public.opportunities (id) on delete cascade,
  outcome        public.story_outcome not null,
  year           int not null check (year between 2000 and 2100),
  scores         text check (length(scores) <= 300),
  essay          text check (length(essay) <= 1500),
  mistakes       text check (length(mistakes) <= 1500),
  advice         text not null check (length(btrim(advice)) between 20 and 2000),
  show_name      boolean not null default false,
  -- Name as it should be shown, kept apart from the profile so the author controls it.
  display_name   text check (length(btrim(display_name)) between 1 and 60),
  consent_at     timestamptz not null,
  status         public.submission_status not null default 'pending',
  review_note    text check (length(review_note) <= 500),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  constraint stories_name_when_shown check (not show_name or display_name is not null)
);

create index stories_opportunity_idx on public.stories (opportunity_id) where status = 'approved';
create index stories_user_idx on public.stories (user_id);

create trigger stories_set_updated_at
  before update on public.stories
  for each row execute function public.set_updated_at();

create table public.story_questions (
  id            uuid primary key default gen_random_uuid(),
  story_id      uuid not null references public.stories (id) on delete cascade,
  user_id       uuid not null references public.users (id) on delete cascade,
  question      text not null check (length(btrim(question)) between 10 and 500),
  answer        text check (length(btrim(answer)) between 1 and 1500),
  -- pending: question waits for the admin; approved: the author can answer;
  -- answered: the answer waits for the admin; published: shown under the story.
  status        text not null default 'pending' check (status in ('pending', 'approved', 'answered', 'published', 'rejected')),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint story_questions_answer check ((status in ('answered', 'published')) = (answer is not null))
);

create index story_questions_story_idx on public.story_questions (story_id, status);

create trigger story_questions_set_updated_at
  before update on public.story_questions
  for each row execute function public.set_updated_at();

alter table public.stories enable row level security;
alter table public.story_questions enable row level security;

-- The server reads with service_role and picks the public fields; these policies are the second line.
create policy "stories: own" on public.stories for all to authenticated
  using (user_id = (select public.current_app_user_id()))
  with check (user_id = (select public.current_app_user_id()) and status = 'pending');
create policy "story_questions: own" on public.story_questions for select to authenticated
  using (user_id = (select public.current_app_user_id()));

grant select, insert, update, delete on public.stories to authenticated;
grant select on public.story_questions to authenticated;
grant all on public.stories, public.story_questions to service_role;
