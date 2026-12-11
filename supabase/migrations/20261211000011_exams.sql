-- =============================================================================
-- v2 stage 5: exam calendar. Official dates of the big tests (exams + exam_sessions,
-- public read, edited by the admin), and the student's own exam plan (exam_plans,
-- private) that drives "registration closes" / "exam tomorrow" reminders in the bot.
-- Every exam carries its official source and the date it was last checked; a weekly
-- job hashes the source page and flags the exam for the admin when the dates on it change.
-- =============================================================================

create type public.exam_schedule as enum ('sessions', 'on_demand', 'annual');

create table public.exams (
  test              public.test_kind primary key check (test <> 'other'),
  schedule          public.exam_schedule not null,
  booking_url       text not null check (public.is_http_url(booking_url)),
  -- Short localized note: where it is held, who registers, what it costs to know.
  note              jsonb not null check (public.is_localized(note)),
  sources           text[] not null check (cardinality(sources) between 1 and 5 and public.all_http_urls(sources)),
  verified_at       date not null,
  -- Fingerprint of the dates on sources[1]; a change sets source_changed_at for the admin.
  source_hash       text,
  source_changed_at timestamptz,
  updated_at        timestamptz not null default now()
);

create trigger exams_set_updated_at
  before update on public.exams
  for each row execute function public.set_updated_at();

create table public.exam_sessions (
  id                    uuid primary key default gen_random_uuid(),
  test                  public.test_kind not null references public.exams (test) on delete cascade,
  exam_date             date not null,
  registration_deadline date,
  late_deadline         date,
  -- "Anticipated" dates the organiser published ahead; registration not open yet.
  anticipated           boolean not null default false,
  unique (test, exam_date),
  constraint exam_sessions_dates check (
    (registration_deadline is null or registration_deadline <= exam_date)
    and (late_deadline is null or (registration_deadline is not null and late_deadline between registration_deadline and exam_date))
  )
);

create index exam_sessions_date_idx on public.exam_sessions (exam_date);

create table public.exam_plans (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.users (id) on delete cascade,
  test        public.test_kind not null references public.exams (test) on delete cascade,
  -- A published session, or the student's own date (on-demand tests), or neither yet.
  session_id  uuid references public.exam_sessions (id) on delete set null,
  own_date    date,
  registered  boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (user_id, test),
  constraint exam_plans_one_date check (session_id is null or own_date is null)
);

create index exam_plans_session_idx on public.exam_plans (session_id) where session_id is not null;
create index exam_plans_own_date_idx on public.exam_plans (own_date) where own_date is not null;

create trigger exam_plans_set_updated_at
  before update on public.exam_plans
  for each row execute function public.set_updated_at();

-- A session must belong to the planned test.
create function public.exam_plans_session_test() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.session_id is not null and not exists (
    select 1 from public.exam_sessions s where s.id = new.session_id and s.test = new.test
  ) then
    raise exception 'exam session % is not a % session', new.session_id, new.test using errcode = '23514';
  end if;
  return new;
end $$;

revoke execute on function public.exam_plans_session_test() from public, anon, authenticated;

create trigger exam_plans_session_test
  before insert or update on public.exam_plans
  for each row execute function public.exam_plans_session_test();

alter table public.exams enable row level security;
alter table public.exam_sessions enable row level security;
alter table public.exam_plans enable row level security;

create policy "exams: public read" on public.exams for select to anon, authenticated using (true);
create policy "exam_sessions: public read" on public.exam_sessions for select to anon, authenticated using (true);
create policy "exam_plans: own" on public.exam_plans for all to authenticated
  using (user_id = (select public.current_app_user_id()))
  with check (user_id = (select public.current_app_user_id()));

grant select on public.exams, public.exam_sessions to anon, authenticated;
grant select, insert, update, delete on public.exam_plans to authenticated;
grant all on public.exams, public.exam_sessions, public.exam_plans to service_role;

-- -----------------------------------------------------------------------------
-- Data, checked on the official pages on 2026-12-11.
-- -----------------------------------------------------------------------------
insert into public.exams (test, schedule, booking_url, note, sources, verified_at) values
('sat', 'sessions', 'https://satsuite.collegeboard.org/sat/registration',
 '{"uz": "SAT Uzbekistonda ham shu kunlarda topshiriladi. Ro''yxatdan o''tish College Board saytida, test markazi joylari tez tugaydi.",
   "ru": "SAT в Узбекистане сдают в те же дни. Регистрация на сайте College Board, места в центрах быстро заканчиваются.",
   "en": "SAT is taken in Uzbekistan on the same dates. Register on the College Board site; test centre seats fill up fast."}',
 array['https://satsuite.collegeboard.org/sat/dates-deadlines'], '2026-12-11'),
('ielts', 'on_demand', 'https://ieltsregistration.britishcouncil.org/?country=uz',
 '{"uz": "Sanani o''zingiz tanlaysiz: 14 ta shaharda (Toshkent, Samarqand, Buxoro, Farg''ona, Namangan, Andijon, Nukus va boshqalar). 18 yoshgacha ro''yxatdan ota-ona o''tkazadi.",
   "ru": "Дату выбираете сами: 14 городов (Ташкент, Самарканд, Бухара, Фергана, Наманган, Андижан, Нукус и другие). До 18 лет регистрирует родитель.",
   "en": "You pick the date: 14 cities (Tashkent, Samarkand, Bukhara, Fergana, Namangan, Andijan, Nukus and more). Under 18, a parent registers you."}',
 array['https://www.britishcouncil.uz/en/exam/ielts/test-dates-fees-location'], '2026-12-11'),
('duolingo', 'on_demand', 'https://englishtest.duolingo.com/applicants',
 '{"uz": "Onlayn, istalgan vaqtda, uyda topshiriladi. Natija taxminan 2 kunda.",
   "ru": "Онлайн, в любое время, из дома. Результат примерно через 2 дня.",
   "en": "Online, any time, from home. Results in about 2 days."}',
 array['https://englishtest.duolingo.com/applicants'], '2026-12-11'),
('dtm', 'annual', 'https://my.uzbmb.uz',
 '{"uz": "Oliy ta''limga kirish testlari yiliga bir marta. 2027 yil sanalari hali e''lon qilinmagan.",
   "ru": "Вступительные тесты в вузы Узбекистана раз в год. Даты на 2027 год ещё не объявлены.",
   "en": "Uzbekistan university entrance tests, once a year. 2027 dates are not announced yet."}',
 array['https://uzbmb.uz'], '2026-12-11');

insert into public.exam_sessions (test, exam_date, registration_deadline, late_deadline, anticipated) values
('sat', '2027-03-06', '2027-02-19', '2027-02-23', false),
('sat', '2027-05-01', '2027-04-16', '2027-04-20', false),
('sat', '2027-06-05', '2027-05-21', '2027-05-25', false),
('sat', '2027-08-28', null, null, true),
('sat', '2027-09-18', null, null, true),
('sat', '2027-10-09', null, null, true),
('sat', '2027-11-06', null, null, true),
('sat', '2027-12-04', null, null, true),
('sat', '2028-03-04', null, null, true),
('sat', '2028-05-06', null, null, true),
('sat', '2028-06-03', null, null, true);
