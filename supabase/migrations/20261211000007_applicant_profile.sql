-- =============================================================================
-- v2 Stage 1a: "one profile, many applications".
-- Everything here is private to its owner. The audience is mostly minors, so
-- there is deliberately no passport number, birth date or home address, and
-- never a portal password.
-- =============================================================================

create type public.test_kind          as enum ('ielts', 'toefl', 'duolingo', 'sat', 'act', 'topik', 'jlpt', 'hsk', 'yos', 'dtm', 'other');
create type public.essay_tag          as enum ('about_me', 'why_major', 'challenge', 'goals', 'community', 'other');
create type public.recommender_status as enum ('planned', 'asked', 'received');
create type public.document_kind      as enum ('transcript', 'certificate', 'diploma', 'recommendation', 'translation', 'passport', 'other');

-- -----------------------------------------------------------------------------
-- applicant_profiles: one row per user, what application forms usually ask.
-- -----------------------------------------------------------------------------
create table public.applicant_profiles (
  user_id          uuid primary key references public.users (id) on delete cascade,
  -- As in the passport, Latin letters.
  legal_first_name text check (legal_first_name ~ '^[A-Za-z][A-Za-z'' -]{0,99}$'),
  legal_last_name  text check (legal_last_name  ~ '^[A-Za-z][A-Za-z'' -]{0,99}$'),
  citizenship      text check (citizenship ~ '^[A-Z]{2}$'),
  city             text check (length(city) <= 100),
  contact_email    text check (contact_email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' and length(contact_email) <= 254),
  contact_phone    text check (contact_phone ~ '^\+?[0-9 ()-]{5,20}$'),
  school_name      text check (length(school_name) <= 200),
  -- Uzbek schools grade 1..5.
  grade_avg        numeric(3, 2) check (grade_avg between 1 and 5),
  -- {"9": {"math": 5, "physics": 4}, "10": {...}, "11": {...}}; shape checked by the app (zod).
  grades           jsonb not null default '{}' check (jsonb_typeof(grades) = 'object'),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create trigger applicant_profiles_set_updated_at
  before update on public.applicant_profiles
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- documents: scans in the private "applicant-docs" bucket, <user_id>/<uuid>.<ext>
-- -----------------------------------------------------------------------------
create table public.documents (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.users (id) on delete cascade,
  kind       public.document_kind not null,
  title      text not null check (length(btrim(title)) between 1 and 200),
  file_path  text not null unique check (file_path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.(pdf|jpg|png|webp)$'),
  file_name  text check (length(file_name) <= 200),
  size_bytes integer not null check (size_bytes > 0),
  created_at timestamptz not null default now()
);

create index documents_user_idx on public.documents (user_id, created_at desc);

-- 50 MB per student (Supabase Free has 1 GB for everyone). The server checks first;
-- this trigger closes the race between two uploads at once.
create or replace function public.documents_quota()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  perform pg_advisory_xact_lock(hashtext('documents_quota:' || new.user_id::text));
  if (select coalesce(sum(size_bytes), 0) from public.documents where user_id = new.user_id) + new.size_bytes > 52428800 then
    raise exception 'documents quota exceeded' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

create trigger documents_quota
  before insert on public.documents
  for each row execute function public.documents_quota();

-- -----------------------------------------------------------------------------
-- test_scores: IELTS, SAT, ...
-- -----------------------------------------------------------------------------
create table public.test_scores (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.users (id) on delete cascade,
  test        public.test_kind not null,
  test_name   text check (length(test_name) <= 100),        -- for 'other'
  score       numeric(6, 2) not null check (score >= 0),
  sub_scores  text check (length(sub_scores) <= 200),       -- free text: "L 7, R 6.5, W 6, S 6.5"
  taken_on    date,
  valid_until date,
  document_id uuid references public.documents (id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint test_scores_other_named check (test <> 'other' or test_name is not null),
  constraint test_scores_dates check (taken_on is null or valid_until is null or taken_on <= valid_until)
);

create index test_scores_user_idx on public.test_scores (user_id);

create trigger test_scores_set_updated_at
  before update on public.test_scores
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- essays + essay_versions: a library of drafts with tags and history.
-- The current text is the newest version.
-- -----------------------------------------------------------------------------
create table public.essays (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.users (id) on delete cascade,
  title      text not null check (length(btrim(title)) between 1 and 200),
  tags       public.essay_tag[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index essays_user_idx on public.essays (user_id, updated_at desc);

create trigger essays_set_updated_at
  before update on public.essays
  for each row execute function public.set_updated_at();

create table public.essay_versions (
  id         uuid primary key default gen_random_uuid(),
  essay_id   uuid not null references public.essays (id) on delete cascade,
  -- Denormalised owner so the RLS policy is the same one-liner as everywhere else.
  user_id    uuid not null references public.users (id) on delete cascade,
  body       text not null check (length(body) <= 20000),
  words      integer not null check (words >= 0),
  created_at timestamptz not null default now()
);

create index essay_versions_essay_idx on public.essay_versions (essay_id, created_at desc);

-- -----------------------------------------------------------------------------
-- recommenders
-- -----------------------------------------------------------------------------
create table public.recommenders (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.users (id) on delete cascade,
  name        text not null check (length(btrim(name)) between 1 and 200),
  position    text check (length(position) <= 200),
  contact     text check (length(contact) <= 200),
  status      public.recommender_status not null default 'planned',
  note        text check (length(note) <= 1000),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index recommenders_user_idx on public.recommenders (user_id);

create trigger recommenders_set_updated_at
  before update on public.recommenders
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- RLS + grants: owner only (the server uses service_role and scopes by user_id).
-- -----------------------------------------------------------------------------
alter table public.applicant_profiles enable row level security;
alter table public.documents          enable row level security;
alter table public.test_scores        enable row level security;
alter table public.essays             enable row level security;
alter table public.essay_versions     enable row level security;
alter table public.recommenders       enable row level security;

create policy "applicant_profiles: own" on public.applicant_profiles for all to authenticated
  using (user_id = (select public.current_app_user_id())) with check (user_id = (select public.current_app_user_id()));
create policy "documents: own" on public.documents for all to authenticated
  using (user_id = (select public.current_app_user_id())) with check (user_id = (select public.current_app_user_id()));
create policy "test_scores: own" on public.test_scores for all to authenticated
  using (user_id = (select public.current_app_user_id())) with check (user_id = (select public.current_app_user_id()));
create policy "essays: own" on public.essays for all to authenticated
  using (user_id = (select public.current_app_user_id())) with check (user_id = (select public.current_app_user_id()));
create policy "essay_versions: own" on public.essay_versions for all to authenticated
  using (user_id = (select public.current_app_user_id()))
  with check (
    user_id = (select public.current_app_user_id())
    and exists (select 1 from public.essays e where e.id = essay_id and e.user_id = (select public.current_app_user_id()))
  );
create policy "recommenders: own" on public.recommenders for all to authenticated
  using (user_id = (select public.current_app_user_id())) with check (user_id = (select public.current_app_user_id()));

grant select, insert, update, delete on
  public.applicant_profiles, public.documents, public.test_scores,
  public.essays, public.essay_versions, public.recommenders
  to authenticated;
grant all on
  public.applicant_profiles, public.documents, public.test_scores,
  public.essays, public.essay_versions, public.recommenders
  to service_role;

revoke execute on function public.documents_quota() from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- Storage: private bucket for application documents, owner-only like "proofs".
-- -----------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('applicant-docs', 'applicant-docs', false, 10485760, array['application/pdf', 'image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public             = excluded.public,
      file_size_limit    = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

create policy "applicant-docs: owner read" on storage.objects for select to authenticated
  using (bucket_id = 'applicant-docs' and (storage.foldername(name))[1] = (select public.current_app_user_id())::text);
create policy "applicant-docs: owner insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'applicant-docs' and (storage.foldername(name))[1] = (select public.current_app_user_id())::text);
create policy "applicant-docs: owner delete" on storage.objects for delete to authenticated
  using (bucket_id = 'applicant-docs' and (storage.foldername(name))[1] = (select public.current_app_user_id())::text);
