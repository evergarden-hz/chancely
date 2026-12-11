-- Run: npm run db:test   (supabase test db, pgTAP)
begin;
create extension if not exists pgtap with schema extensions;

select plan(85);

-- -----------------------------------------------------------------------------
-- Fixtures (as postgres)
-- -----------------------------------------------------------------------------
insert into auth.users (id, aud, role, email) values
  ('00000000-0000-0000-0000-0000000000a1', 'authenticated', 'authenticated', 'a@test.local'),
  ('00000000-0000-0000-0000-0000000000b1', 'authenticated', 'authenticated', 'b@test.local'),
  ('00000000-0000-0000-0000-0000000000c1', 'authenticated', 'authenticated', 'admin@test.local');

insert into public.users (id, auth_user_id, telegram_id, grade, role) values
  ('10000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000000a1', 1001, 10, 'user'),
  ('10000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-0000000000b1', 1002, 11, 'user'),
  ('10000000-0000-0000-0000-00000000000c', '00000000-0000-0000-0000-0000000000c1', 1003, null, 'admin');

-- Helper: minimal valid opportunity JSON pieces
create temp table t_loc as select '{"uz":"Test","ru":"Тест","en":"Test"}'::jsonb as j;
grant select on t_loc to anon, authenticated;

-- L = localized text used for every required jsonb field
insert into public.opportunities
  (id, slug, type, title, short_description, description, organizer, format, level, cost_type,
   official_url, sources, last_verified_at, verification_status, status, application_deadline, is_recurring)
values
  ('20000000-0000-0000-0000-000000000001', 'published-one', 'olympiad',
   (select j from t_loc), (select j from t_loc), (select j from t_loc), 'Org', 'online', 'national', 'free',
   'https://example.org', array['https://example.org'], current_date, 'verified', 'published', current_date + 7, false),
  ('20000000-0000-0000-0000-000000000002', 'draft-one', 'scholarship',
   (select j from t_loc), (select j from t_loc), (select j from t_loc), 'Org', 'offline', 'international', 'free',
   'https://example.org/2', '{}', null, 'needs_check', 'draft', null, false),
  ('20000000-0000-0000-0000-000000000003', 'stale-one', 'summer_program',
   (select j from t_loc), (select j from t_loc), (select j from t_loc), 'Org', 'offline', 'international', 'free',
   'https://example.org/3', array['https://example.org/3'], current_date - 120, 'verified', 'published', current_date + 30, true);

insert into public.saved_opportunities (user_id, opportunity_id) values
  ('10000000-0000-0000-0000-00000000000a', '20000000-0000-0000-0000-000000000001'),
  ('10000000-0000-0000-0000-00000000000b', '20000000-0000-0000-0000-000000000001'),
  ('10000000-0000-0000-0000-00000000000a', '20000000-0000-0000-0000-000000000003');

insert into public.achievements (user_id, title, type) values
  ('10000000-0000-0000-0000-00000000000a', 'A prize', 'olympiad'),
  ('10000000-0000-0000-0000-00000000000b', 'B prize', 'contest');

-- -----------------------------------------------------------------------------
-- 1. Schema basics
-- -----------------------------------------------------------------------------
select has_table('public', 'opportunities', 'opportunities exists');
select has_table('public', 'users', 'users exists');
select has_table('public', 'saved_opportunities', 'saved_opportunities exists');
select has_table('public', 'achievements', 'achievements exists');
select has_table('public', 'notification_log', 'notification_log exists');
select has_table('public', 'submissions', 'submissions exists');
select ok(
  (select bool_and(c.relrowsecurity) from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind = 'r'),
  'RLS is enabled on every public table');
select ok(exists (select 1 from storage.buckets where id = 'proofs' and not public), 'private proofs bucket exists');

-- -----------------------------------------------------------------------------
-- 2. Constraints
-- -----------------------------------------------------------------------------
select throws_ok(
  $$insert into public.opportunities (slug, type, title, short_description, description, organizer, format, level, cost_type, official_url, status)
    values ('bad-loc', 'olympiad', '{"uz":"x","ru":"y"}', '{"uz":"x","ru":"y","en":"z"}', '{"uz":"x","ru":"y","en":"z"}', 'Org', 'online', 'national', 'free', 'https://e.org', 'draft')$$,
  '23514', null, 'title without "en" is rejected');

select throws_ok(
  $$insert into public.opportunities (slug, type, title, short_description, description, organizer, format, level, cost_type, official_url, status)
    select 'no-sources', 'olympiad', j, j, j, 'Org', 'online', 'national', 'free', 'https://e.org', 'published' from t_loc$$,
  '23514', null, 'published record without sources is rejected');

select throws_ok(
  $$insert into public.opportunities (slug, type, title, short_description, description, organizer, format, level, cost_type, official_url, is_recurring, status)
    select 'recurring-no-month', 'olympiad', j, j, j, 'Org', 'online', 'national', 'free', 'https://e.org', true, 'draft' from t_loc$$,
  '23514', null, 'recurring without deadline requires typical_deadline_month');

select lives_ok(
  $$insert into public.opportunities (slug, type, title, short_description, description, organizer, format, level, cost_type, official_url, is_recurring, application_mode, status)
    select 'team-olympiad', 'olympiad', j, j, j, 'Org', 'offline', 'international', 'free', 'https://e.org', true, 'national_selection', 'draft' from t_loc$$,
  'national-team olympiad needs no typical_deadline_month');
delete from public.opportunities where slug = 'team-olympiad';

select lives_ok(
  $$insert into public.opportunities (slug, type, title, short_description, description, organizer, level, official_url, status)
    select 'unknown-cost-format', 'olympiad', j, j, j, 'Org', 'international', 'https://e.org', 'draft' from t_loc$$,
  'cost_type and format may be unknown (null)');
delete from public.opportunities where slug = 'unknown-cost-format';

select throws_ok(
  $$insert into public.opportunities (slug, type, title, short_description, description, organizer, format, level, cost_type, official_url, status)
    select 'Bad Slug', 'olympiad', j, j, j, 'Org', 'online', 'national', 'free', 'https://e.org', 'draft' from t_loc$$,
  '23514', null, 'invalid slug is rejected');

select throws_ok(
  $$insert into public.opportunities (slug, type, title, short_description, description, organizer, format, level, cost_type, official_url, status)
    select 'ftp-url', 'olympiad', j, j, j, 'Org', 'online', 'national', 'free', 'ftp://e.org', 'draft' from t_loc$$,
  '23514', null, 'non-http official_url is rejected');

select throws_ok(
  $$insert into public.opportunities (slug, type, title, short_description, description, organizer, format, level, cost_type, fee_amount, official_url, status)
    select 'free-with-fee', 'olympiad', j, j, j, 'Org', 'online', 'national', 'free', 10, 'https://e.org', 'draft' from t_loc$$,
  '23514', null, 'free opportunity with a fee is rejected');

select throws_ok(
  $$insert into public.opportunities (slug, type, title, short_description, description, organizer, format, level, cost_type, grade_min, grade_max, official_url, status)
    select 'grades', 'olympiad', j, j, j, 'Org', 'online', 'national', 'free', 11, 9, 'https://e.org', 'draft' from t_loc$$,
  '23514', null, 'grade_min > grade_max is rejected');

select throws_ok(
  $$insert into public.saved_opportunities (user_id, opportunity_id)
    values ('10000000-0000-0000-0000-00000000000a', '20000000-0000-0000-0000-000000000001')$$,
  '23505', null, 'an opportunity can be saved only once per user');

select ok(not public.is_localized('{"uz":"a","ru":"b"}'), 'is_localized: missing key -> false (not null)');
select ok(not public.is_localized('{"uz":"a","ru":"b","en":"  "}'), 'is_localized: blank value -> false');
select ok(not public.is_http_url(null), 'is_http_url(null) -> false (not null)');

-- -----------------------------------------------------------------------------
-- 3. Functions
-- -----------------------------------------------------------------------------
select is(public.deadline_state('2026-01-30', false, '2026-01-01'), 'open'::public.deadline_state, 'deadline_state: open');
select is(public.deadline_state('2026-01-10', false, '2026-01-01'), 'closing_soon'::public.deadline_state, 'deadline_state: closing_soon');
select is(public.deadline_state('2025-12-01', true,  '2026-01-01'), 'awaiting_next_cycle'::public.deadline_state, 'deadline_state: passed + recurring');
select is(public.deadline_state('2025-12-01', false, '2026-01-01'), 'closed'::public.deadline_state, 'deadline_state: passed one-off');
select is(public.deadline_state(null, false, '2026-01-01'), 'no_deadline'::public.deadline_state, 'deadline_state: no date');

select is(
  (select count(*)::int from public.due_deadline_reminders(current_date)
    where opportunity_id = '20000000-0000-0000-0000-000000000001'),
  2, 'reminder due for both users at 7 days');

insert into public.notification_log (user_id, opportunity_id, kind, dedupe_key)
select user_id, opportunity_id, 'deadline_reminder', dedupe_key
  from public.due_deadline_reminders(current_date)
 where user_id = '10000000-0000-0000-0000-00000000000a'
   and opportunity_id = '20000000-0000-0000-0000-000000000001';

select is(
  (select count(*)::int from public.due_deadline_reminders(current_date)
    where opportunity_id = '20000000-0000-0000-0000-000000000001'),
  1, 'already-sent reminder is not returned again');

select ok(public.check_rate_limit('test:key', 2, 60), 'rate limit: 1st call allowed');
select ok(public.check_rate_limit('test:key', 2, 60), 'rate limit: 2nd call allowed');
select ok(not public.check_rate_limit('test:key', 2, 60), 'rate limit: 3rd call blocked');

select is(public.record_link_check('20000000-0000-0000-0000-000000000001', false, 404::smallint), 'unknown'::public.link_status,
          'one failed link check is not yet "broken"');
select is(public.record_link_check('20000000-0000-0000-0000-000000000001', false, 404::smallint), 'broken'::public.link_status,
          'two failed link checks -> broken');
select is((select verification_status from public.opportunities where id = '20000000-0000-0000-0000-000000000001'),
          'needs_check'::public.verification_status, 'broken link -> needs_check');

select is((public.run_daily_maintenance(current_date) ->> 'marked_stale')::int, 1, 'maintenance marks 120-day-old record stale');
select is((select verification_status from public.opportunities where id = '20000000-0000-0000-0000-000000000003'),
          'needs_check'::public.verification_status, 'stale record is needs_check');

-- -----------------------------------------------------------------------------
-- 4. RLS: anonymous visitor
-- -----------------------------------------------------------------------------
set local role anon;
set local request.jwt.claims = '{"role":"anon"}';

select is((select count(*)::int from public.opportunities), 2, 'anon sees only published opportunities');
select is((select count(*)::int from public.opportunities_public), 2, 'anon reads the public view');
select throws_ok($$select * from public.users$$, '42501', null, 'anon cannot read users');
select throws_ok(
  $$insert into public.opportunities (slug, type, title, short_description, description, organizer, format, level, cost_type, official_url)
    select 'anon-insert', 'olympiad', j, j, j, 'Org', 'online', 'national', 'free', 'https://e.org' from t_loc$$,
  '42501', null, 'anon cannot insert opportunities');
reset role;

-- -----------------------------------------------------------------------------
-- 5. RLS: user A
-- -----------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}';

select is((select count(*)::int from public.users), 1, 'user sees only own profile');
select is((select count(*)::int from public.saved_opportunities), 2, 'user sees only own saved items');
select is((select count(*)::int from public.achievements), 1, 'user sees only own achievements');
select throws_ok($$update public.users set role = 'admin'$$, '42501', null, 'user cannot change own role');

-- Writing someone else's row is filtered out / rejected
select throws_ok(
  $$insert into public.achievements (user_id, title, type) values ('10000000-0000-0000-0000-00000000000b', 'fake', 'other')$$,
  '42501', null, 'user cannot create achievements for others');

select is_empty($$update public.opportunities set organizer = 'hacked' returning id$$, 'non-admin update of opportunities affects nothing');
select throws_ok($$select * from public.rate_limits$$, '42501', null, 'user cannot read service tables');
reset role;

-- -----------------------------------------------------------------------------
-- 6. RLS: admin
-- -----------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000c1","role":"authenticated"}';

select is((select count(*)::int from public.opportunities), 3, 'admin sees drafts too');
select lives_ok(
  $$insert into public.opportunities (slug, type, title, short_description, description, organizer, format, level, cost_type, official_url)
    select 'admin-insert', 'olympiad', j, j, j, 'Org', 'online', 'national', 'free', 'https://e.org' from t_loc$$,
  'admin can insert opportunities');
reset role;

-- -----------------------------------------------------------------------------
-- 7. v2 applicant profile: private to the owner, admins included
-- -----------------------------------------------------------------------------
insert into public.applicant_profiles (user_id, legal_first_name, citizenship) values
  ('10000000-0000-0000-0000-00000000000a', 'Aziz', 'UZ'),
  ('10000000-0000-0000-0000-00000000000b', 'Bobur', 'UZ');
insert into public.essays (id, user_id, title) values
  ('30000000-0000-0000-0000-00000000000b', '10000000-0000-0000-0000-00000000000b', 'B essay');
insert into public.documents (user_id, kind, title, file_path, size_bytes) values
  ('10000000-0000-0000-0000-00000000000b', 'transcript', 'B doc',
   '10000000-0000-0000-0000-00000000000b/40000000-0000-0000-0000-000000000001.pdf', 40000000);

select throws_ok($$insert into public.applicant_profiles (user_id, legal_first_name) values ('10000000-0000-0000-0000-00000000000c', 'Азиз')$$,
  '23514', null, 'legal name must be Latin');
select throws_ok(
  $$insert into public.documents (user_id, kind, title, file_path, size_bytes) values ('10000000-0000-0000-0000-00000000000b', 'other', 'big',
    '10000000-0000-0000-0000-00000000000b/40000000-0000-0000-0000-000000000002.pdf', 20000000)$$,
  '23514', 'documents quota exceeded', 'documents are capped at 50 MB per user');

set local role anon;
set local request.jwt.claims = '{"role":"anon"}';
select throws_ok($$select * from public.applicant_profiles$$, '42501', null, 'anon cannot read applicant profiles');
reset role;

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}';
select is((select count(*)::int from public.applicant_profiles), 1, 'user sees only own applicant profile');
select is((select count(*)::int from public.documents), 0, 'user does not see other users documents');
select is((select count(*)::int from public.essays), 0, 'user does not see other users essays');
select throws_ok(
  $$insert into public.essay_versions (essay_id, user_id, body, words) values ('30000000-0000-0000-0000-00000000000b', '10000000-0000-0000-0000-00000000000a', 'x', 1)$$,
  '42501', null, 'user cannot add versions to someone else''s essay');
select is_empty($$update public.applicant_profiles set city = 'x' where user_id = '10000000-0000-0000-0000-00000000000b' returning user_id$$,
  'user cannot change someone else''s applicant profile');
reset role;

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000c1","role":"authenticated"}';
select is((select count(*)::int from public.applicant_profiles), 0, 'admin does not see applicant profiles');
reset role;

-- 8. Programme requirements (v2 stage 1b): never without a source and a check date
select throws_ok(
  $$update public.opportunities set requirements = '{"documents":["transcript"]}' where slug = 'draft-one'$$,
  '23514', null, 'requirements need a source and a check date');
select lives_ok(
  $$update public.opportunities set requirements = '{"documents":["transcript"]}', requirements_sources = array['https://example.org/req'],
     requirements_verified_at = current_date where slug = 'published-one'$$,
  'requirements with a source and a date are accepted');
select is((select requirements->'documents'->>0 from public.opportunities_public where slug = 'published-one'), 'transcript',
  'the public view exposes requirements');

-- 9. Tracker outcome + Chrome extension keys (v2 stage 1c)
select lives_ok(
  $$update public.saved_opportunities set interview_on = current_date + 1, outcome = 'waitlisted'
     where user_id = '10000000-0000-0000-0000-00000000000a' and opportunity_id = '20000000-0000-0000-0000-000000000001'$$,
  'tracker takes interview date and outcome');
select throws_ok(
  $$insert into public.extension_tokens (user_id, token_hash) values ('10000000-0000-0000-0000-00000000000a', 'plain-token')$$,
  '23514', null, 'only a sha-256 hex hash is stored, never the key itself');
insert into public.extension_tokens (user_id, token_hash) values
  ('10000000-0000-0000-0000-00000000000a', repeat('a', 64)),
  ('10000000-0000-0000-0000-00000000000b', repeat('b', 64));
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}';
select is((select count(*)::int from public.extension_tokens), 1, 'user sees only own extension keys');
select is((select token_hash from public.extension_tokens), repeat('a', 64), 'and it is their key');
select is((select outcome::text from public.saved_opportunities where opportunity_id = '20000000-0000-0000-0000-000000000001'), 'waitlisted',
  'user reads own outcome');
reset role;

-- 10. Plan steps (v2 stage 3)
select throws_ok(
  $$insert into public.plan_steps (user_id, saved_id, kind, due_on)
    select user_id, id, 'custom', current_date from public.saved_opportunities where user_id = '10000000-0000-0000-0000-00000000000a' limit 1$$,
  '23514', null, 'an own step needs a title');
select lives_ok(
  $$insert into public.plan_steps (user_id, saved_id, kind, ref, due_on)
    select user_id, id, 'final_check', 'final', current_date from public.saved_opportunities where user_id = '10000000-0000-0000-0000-00000000000a'$$,
  'auto steps are keyed by ref');
create temp table t_other_saved as select id from public.saved_opportunities where user_id = '10000000-0000-0000-0000-00000000000b';
grant select on t_other_saved to authenticated;
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}';
select is((select count(*)::int from public.plan_steps), 2, 'user sees own plan steps');
select throws_ok(
  $$insert into public.plan_steps (user_id, saved_id, kind, title, due_on)
    select '10000000-0000-0000-0000-00000000000a', id, 'custom', 'x', current_date from t_other_saved$$,
  '42501', null, 'cannot attach a step to someone else''s application');
reset role;

-- 11. Exam calendar (v2 stage 5)
select lives_ok(
  $$insert into public.exam_plans (user_id, test, session_id)
    select '10000000-0000-0000-0000-00000000000a', 'sat', id from public.exam_sessions where test = 'sat' order by exam_date limit 1$$,
  'a student plans a SAT session');
select throws_ok(
  $$insert into public.exam_plans (user_id, test, session_id)
    select '10000000-0000-0000-0000-00000000000b', 'ielts', id from public.exam_sessions where test = 'sat' limit 1$$,
  '23514', null, 'a session must belong to the planned test');
select throws_ok(
  $$insert into public.exam_sessions (test, exam_date, registration_deadline) values ('sat', '2030-01-10', '2030-01-20')$$,
  '23514', null, 'registration closes before the exam');
insert into public.exam_plans (user_id, test, own_date) values ('10000000-0000-0000-0000-00000000000b', 'ielts', current_date + 30);
set local role anon;
select ok((select count(*) from public.exam_sessions) > 0, 'visitors see exam dates');
select throws_ok($$select count(*) from public.exam_plans$$, '42501', null, 'visitors cannot read exam plans');
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}';
select is((select count(*)::int from public.exam_plans), 1, 'user sees only own exam plans');
select throws_ok($$update public.exams set verified_at = current_date$$, '42501', null, 'users cannot edit the calendar');
reset role;

-- 12. Trajectories (v2 stage 4)
insert into public.trajectory_enrollments (user_id, trajectory_id) select '10000000-0000-0000-0000-00000000000b', id from public.trajectories limit 1;
update public.trajectories set status = 'draft' where slug = (select slug from public.trajectories order by sort desc limit 1);
set local role anon;
select is((select count(*)::int from public.trajectories where status <> 'published'), 0, 'visitors see only published trajectories');
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}';
select is((select count(*)::int from public.trajectory_enrollments), 0, 'users do not see others'' trajectory choices');
select throws_ok($$update public.trajectories set sort = 1$$, '42501', null, 'users cannot edit trajectories');
reset role;

-- 13. Graduate stories (v2 stage 6)
insert into public.stories (user_id, opportunity_id, outcome, year, advice, consent_at, status)
  select '10000000-0000-0000-0000-00000000000b', id, 'admitted', 2026, 'Start early, ask for recommendations in September.', now(), 'approved' from public.opportunities limit 1;
select throws_ok(
  $$insert into public.stories (user_id, opportunity_id, outcome, year, advice, consent_at, show_name)
    select '10000000-0000-0000-0000-00000000000a', id, 'won', 2026, 'Long enough advice text here.', now(), true from public.opportunities limit 1$$,
  '23514', null, 'a shown name must be given');
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}';
select is((select count(*)::int from public.stories), 0, 'users do not read others'' stories directly');
select throws_ok(
  $$insert into public.stories (user_id, opportunity_id, outcome, year, advice, consent_at, status)
    select '10000000-0000-0000-0000-00000000000a', id, 'won', 2026, 'Long enough advice text here.', now(), 'approved' from public.opportunities limit 1$$,
  '42501', null, 'authors cannot publish their own story');
reset role;

-- 14. Team search (v2 stage 7)
insert into public.team_posts (user_id, opportunity_id, kind, role, description)
  select '10000000-0000-0000-0000-00000000000b', id, 'need_member', 'coder', 'We need someone who codes.' from public.opportunities limit 1;
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}';
select is((select count(*)::int from public.team_posts), 0, 'others'' team posts are not readable directly');
select throws_ok($$insert into public.team_requests (post_id, user_id) select id, '10000000-0000-0000-0000-00000000000a' from public.team_posts$$, '42501', null, 'requests go only through the server');
reset role;

select * from finish();
rollback;
