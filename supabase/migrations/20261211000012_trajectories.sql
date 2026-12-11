-- =============================================================================
-- v2 stage 4: ready-made trajectories from grade 10 to grade 11 towards one goal.
-- Steps point at verified opportunities (by slug) and at exams from the calendar, so every
-- date and requirement comes from a record that has its own official source; notes are advice
-- without facts. Choosing a trajectory saves its remaining opportunities to the tracker
-- (the plan and reminders then work as for any saved item) and its exams to the exam plan.
-- Source of the data: data/trajectories.json (validated by src/lib/trajectories.ts).
-- =============================================================================

create table public.trajectories (
  id             uuid primary key default gen_random_uuid(),
  slug           text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  sort           int not null default 100,
  title          jsonb not null check (public.is_localized(title)),
  summary        jsonb not null check (public.is_localized(summary)),
  -- [{term: "10_1" | "10_2" | "11_1" | "11_2", opp?: slug, exam?: test, note?: {uz, ru, en}}]
  steps          jsonb not null check (jsonb_typeof(steps) = 'array' and jsonb_array_length(steps) between 1 and 40),
  -- Programme requirements change from year to year: the page says so.
  varies_by_year boolean not null default false,
  status         public.publication_status not null default 'published',
  updated_at     timestamptz not null default now()
);

create trigger trajectories_set_updated_at
  before update on public.trajectories
  for each row execute function public.set_updated_at();

create table public.trajectory_enrollments (
  user_id       uuid not null references public.users (id) on delete cascade,
  trajectory_id uuid not null references public.trajectories (id) on delete cascade,
  created_at    timestamptz not null default now(),
  primary key (user_id, trajectory_id)
);

alter table public.trajectories enable row level security;
alter table public.trajectory_enrollments enable row level security;

create policy "trajectories: published" on public.trajectories for select to anon, authenticated using (status = 'published');
create policy "trajectory_enrollments: own" on public.trajectory_enrollments for all to authenticated
  using (user_id = (select public.current_app_user_id()))
  with check (user_id = (select public.current_app_user_id()));

grant select on public.trajectories to anon, authenticated;
grant select, insert, delete on public.trajectory_enrollments to authenticated;
grant all on public.trajectories, public.trajectory_enrollments to service_role;

insert into public.trajectories (slug, sort, title, summary, steps, varies_by_year) values
('usa-full-aid', 1, '{"uz": "AQSh: toʻliq grant bilan bakalavriat", "ru": "США: бакалавриат с полной финансовой помощью", "en": "USA: a bachelor''s degree with full financial aid"}', '{"uz": "SAT, ingliz tili testi, kuchli yozgi dastur va 11-sinfda universitetlarga ariza.", "ru": "SAT, тест по английскому, сильная летняя программа и подача в вузы в 11 классе.", "en": "SAT, an English test, a strong summer programme and applications in grade 11."}', '[{"term": "10_1", "note": {"uz": "Ingliz tilini oʻrganing va bitta fan boʻyicha olimpiada yoki loyiha tanlang.", "ru": "Подтяни английский и выбери один предмет для олимпиады или проекта.", "en": "Build your English and pick one subject for an olympiad or project."}}, {"term": "10_2", "opp": "yale-young-global-scholars"}, {"term": "10_2", "opp": "stanford-sumac"}, {"term": "10_2", "exam": "ielts"}, {"term": "11_1", "exam": "sat"}, {"term": "11_1", "opp": "harvard-financial-aid"}, {"term": "11_1", "opp": "mit-financial-aid"}, {"term": "11_1", "opp": "amherst-financial-aid"}, {"term": "11_1", "opp": "nyu-abu-dhabi-financial-aid"}]', true),
('math-olympiads', 2, '{"uz": "Matematika olimpiadalari", "ru": "Олимпиады по математике", "en": "Maths olympiads"}', '{"uz": "Ochiq xalqaro olimpiadalar va kuchli yozgi matematik lagerlar: 10-sinfdan boshlab.", "ru": "Открытые международные олимпиады и сильные летние математические лагеря, начиная с 10 класса.", "en": "Open international olympiads and strong summer maths camps, starting in grade 10."}', '[{"term": "10_1", "opp": "iranian-geometry-olympiad"}, {"term": "10_1", "opp": "european-mathematical-cup"}, {"term": "10_2", "opp": "kangaroo-uzbekistan"}, {"term": "10_2", "opp": "naboj-math-uzbekistan"}, {"term": "10_2", "opp": "cemc-pascal-cayley-fermat"}, {"term": "10_2", "opp": "canada-usa-mathcamp"}, {"term": "11_1", "opp": "uz-main-national-olympiad"}, {"term": "11_2", "opp": "euclid-math-contest"}, {"term": "11_2", "opp": "sharygin-geometry-olympiad"}, {"term": "11_2", "opp": "ross-program"}, {"term": "11_2", "opp": "promys"}]', false),
('cs-informatics', 3, '{"uz": "Informatika va dasturlash", "ru": "Информатика и программирование", "en": "Computer science"}', '{"uz": "Olimpiadalar, maʼlumotlar tahlili tanlovlari va dasturlash yozgi maktablari.", "ru": "Олимпиады, конкурсы по анализу данных и летние школы по программированию.", "en": "Olympiads, data science contests and summer coding schools."}', '[{"term": "10_1", "note": {"uz": "Bitta dasturlash tilini tanlang va har hafta masalalar yeching.", "ru": "Выбери один язык программирования и решай задачи каждую неделю.", "en": "Pick one programming language and solve problems every week."}}, {"term": "10_2", "opp": "hse-international-olympiad-foreign"}, {"term": "10_2", "opp": "wolfram-high-school-summer-research"}, {"term": "11_1", "opp": "uz-main-national-olympiad"}, {"term": "11_1", "opp": "hse-international-youth-olympiad"}, {"term": "11_2", "opp": "wharton-data-science-competition"}, {"term": "11_2", "opp": "cmu-pre-college"}]', false),
('economics-portfolio', 4, '{"uz": "Iqtisodiyot uchun kuchli portfolio", "ru": "Сильное портфолио для экономики", "en": "A strong portfolio for economics"}', '{"uz": "Moliyaviy savodxonlik olimpiadasi, esse tanlovi, investitsiya tanlovi va biznes yozgi maktablari.", "ru": "Олимпиада по финграмотности, конкурс эссе, инвестиционный конкурс и летние бизнес-школы.", "en": "A financial literacy olympiad, an essay prize, an investment contest and summer business schools."}', '[{"term": "10_1", "opp": "wharton-investment-competition"}, {"term": "10_2", "opp": "uz-financial-literacy-olympiad"}, {"term": "10_2", "opp": "john-locke-essay-prize"}, {"term": "10_2", "opp": "launchx"}, {"term": "11_1", "opp": "wharton-investment-competition"}, {"term": "11_2", "opp": "bocconi-summer-school-high-school"}, {"term": "11_2", "opp": "bocconi-isu-scholarship"}, {"term": "11_2", "opp": "sciences-po-emile-boutmy-scholarship"}]', false),
('korea-gks', 5, '{"uz": "Koreyada bepul taʼlim (GKS)", "ru": "Бесплатная учёба в Корее (GKS)", "en": "Free study in Korea (GKS)"}', '{"uz": "Davlat stipendiyasi GKS: yaxshi baholar, ingliz yoki koreys tili sertifikati va 11-sinfda ariza.", "ru": "Государственная стипендия GKS: хорошие оценки, сертификат по английскому или корейскому и подача в 11 классе.", "en": "The GKS government scholarship: good grades, an English or Korean certificate and an application in grade 11."}', '[{"term": "10_1", "note": {"uz": "Attestat baholarini yuqori ushlang: stipendiyada ular hisobga olinadi.", "ru": "Держи оценки высокими: в стипендии смотрят на аттестат.", "en": "Keep your grades high: the scholarship looks at your school record."}}, {"term": "10_2", "exam": "ielts"}, {"term": "11_1", "opp": "gks-undergraduate"}]', true),
('japan-mext', 6, '{"uz": "Yaponiyada bepul taʼlim (MEXT)", "ru": "Бесплатная учёба в Японии (MEXT)", "en": "Free study in Japan (MEXT)"}', '{"uz": "Yaponiya hukumati stipendiyasi: matematika va ingliz tili boʻyicha imtihonlar, 11-sinf bahorida ariza.", "ru": "Стипендия правительства Японии: экзамены по математике и английскому, подача весной 11 класса.", "en": "The Japanese government scholarship: maths and English exams, applying in the spring of grade 11."}', '[{"term": "10_2", "exam": "ielts"}, {"term": "11_1", "note": {"uz": "Matematika va ingliz tilidan oʻtgan yillar imtihon savollarini yeching.", "ru": "Решай прошлые экзаменационные задания по математике и английскому.", "en": "Practise past exam papers in maths and English."}}, {"term": "11_2", "opp": "mext-undergraduate"}]', true),
('turkey-europe', 7, '{"uz": "Turkiya va Yevropada grant", "ru": "Гранты в Турции и Европе", "en": "Scholarships in Türkiye and Europe"}', '{"uz": "Türkiye Bursları, Stipendium Hungaricum va Yevropa universitetlari stipendiyalari: barchasi 11-sinfda.", "ru": "Türkiye Bursları, Stipendium Hungaricum и стипендии европейских вузов: всё подаётся в 11 классе.", "en": "Türkiye Bursları, Stipendium Hungaricum and European university scholarships, all applied for in grade 11."}', '[{"term": "10_2", "exam": "ielts"}, {"term": "11_1", "opp": "stipendium-hungaricum"}, {"term": "11_2", "opp": "turkiye-burslari-bachelor"}, {"term": "11_2", "opp": "koc-university-international-scholarships"}, {"term": "11_2", "opp": "padua-international-excellence-scholarship"}, {"term": "11_2", "opp": "bilkent-international-scholarships"}]', true),
('science-summer-usa', 8, '{"uz": "AQShda ilmiy yozgi maktab", "ru": "Научная летняя школа в США", "en": "A science summer school in the USA"}', '{"uz": "10-sinfda tayyorgarlik, 11-sinf boshida tanlov asosidagi yozgi dasturlarga ariza.", "ru": "Подготовка в 10 классе и подача в конкурсные летние программы в начале 11 класса.", "en": "Prepare in grade 10, then apply to selective summer programmes early in grade 11."}', '[{"term": "10_2", "opp": "breakthrough-junior-challenge"}, {"term": "10_2", "exam": "duolingo"}, {"term": "11_1", "opp": "summer-science-program"}, {"term": "11_1", "opp": "michigan-math-science-scholars"}, {"term": "11_2", "opp": "penn-summer-academies"}, {"term": "11_2", "opp": "jhu-pre-college"}]', false);
