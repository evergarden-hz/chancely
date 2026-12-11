-- =============================================================================
-- v2 stage 7: team search for a specific opportunity. A post says who is looked for;
-- a reply is a request the author accepts or declines; Telegram usernames are shown
-- to both sides only after acceptance. No chats inside the platform. Reports go to the admin.
-- =============================================================================

create table public.team_posts (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null references public.users (id) on delete cascade,
  opportunity_id uuid not null references public.opportunities (id) on delete cascade,
  -- need_team: "I'm looking for a team"; need_member: "our team needs someone".
  kind           text not null check (kind in ('need_team', 'need_member')),
  role           text not null check (length(btrim(role)) between 2 and 60),
  grade          int check (grade between 5 and 12),
  city           text check (length(btrim(city)) between 2 and 60),
  online         boolean not null default true,
  description    text not null check (length(btrim(description)) between 10 and 600),
  -- hidden: removed by the admin after a report.
  status         text not null default 'open' check (status in ('open', 'closed', 'hidden')),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

create index team_posts_opp_idx on public.team_posts (opportunity_id, created_at desc) where status = 'open';
create index team_posts_user_idx on public.team_posts (user_id);

create trigger team_posts_set_updated_at
  before update on public.team_posts
  for each row execute function public.set_updated_at();

create table public.team_requests (
  id         uuid primary key default gen_random_uuid(),
  post_id    uuid not null references public.team_posts (id) on delete cascade,
  user_id    uuid not null references public.users (id) on delete cascade,
  message    text check (length(message) <= 300),
  status     text not null default 'pending' check (status in ('pending', 'accepted', 'declined')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (post_id, user_id)
);

create index team_requests_user_idx on public.team_requests (user_id);

create trigger team_requests_set_updated_at
  before update on public.team_requests
  for each row execute function public.set_updated_at();

create table public.reports (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.users (id) on delete cascade,
  target_kind text not null check (target_kind in ('team_post', 'story')),
  target_id   uuid not null,
  reason      text not null check (length(btrim(reason)) between 3 and 500),
  status      text not null default 'open' check (status in ('open', 'resolved')),
  created_at  timestamptz not null default now(),
  unique (user_id, target_kind, target_id)
);

create index reports_open_idx on public.reports (created_at) where status = 'open';

alter table public.team_posts enable row level security;
alter table public.team_requests enable row level security;
alter table public.reports enable row level security;

-- The server reads with service_role and never sends usernames before acceptance; these are the second line.
create policy "team_posts: own" on public.team_posts for all to authenticated
  using (user_id = (select public.current_app_user_id()))
  with check (user_id = (select public.current_app_user_id()) and status <> 'hidden');
create policy "team_requests: own" on public.team_requests for select to authenticated
  using (user_id = (select public.current_app_user_id()));
create policy "reports: own" on public.reports for select to authenticated
  using (user_id = (select public.current_app_user_id()));

grant select, insert, update, delete on public.team_posts to authenticated;
grant select on public.team_requests, public.reports to authenticated;
grant all on public.team_posts, public.team_requests, public.reports to service_role;
