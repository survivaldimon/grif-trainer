-- RiffGym: схема Supabase для синхронизации настроек (выполнить в SQL Editor проекта).
create table if not exists public.user_settings (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  data       jsonb  not null default '{}'::jsonb,   -- ключи grif.* (без префикса)
  updated_at bigint not null                          -- мс, время последнего изменения на устройстве
);
alter table public.user_settings enable row level security;
create policy "own row: select" on public.user_settings for select using (auth.uid() = user_id);
create policy "own row: insert" on public.user_settings for insert with check (auth.uid() = user_id);
create policy "own row: update" on public.user_settings for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own row: delete" on public.user_settings for delete using (auth.uid() = user_id);

-- ===== Учёт занятий (редизайн, этап 5, 2026-11-22). Пишет только вошедший пользователь, свои строки. =====
-- Одна строка на сегмент плана, сыгранный дольше 15 секунд (время считается, только пока идёт таймер).
create table if not exists public.practice_log (
  id          bigint generated always as identity primary key,
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  client_id   text not null,                 -- ключ записи с устройства: повторная отправка не дублирует
  day         date not null,                 -- дата плана (локальная дата пользователя)
  day_index   int  not null,                 -- dayIndex плана, якорь 2026-11-02
  genre       text not null,
  inst        text not null,
  kind        text not null,                 -- warm, base, focus, maint, combo, music, test
  ex_id       text,                          -- B1, R6…; у музыки и тестов null
  grp         text,                          -- W, B, R, A, L, C
  lvl         smallint,
  variant     smallint,
  planned_sec int  not null,
  played_sec  int  not null check (played_sec >= 0),
  bpm         smallint,
  plan_min    smallint,                      -- время плана дня (T), этап 6
  clean_bpm   smallint check (clean_bpm between 20 and 400), -- чистый темп, записанный на этом сегменте
  created_at  timestamptz not null default now(),
  unique (user_id, client_id)
);
-- этап 6 (2026-11-22): колонки для экрана «Прогресс» в уже созданной таблице
alter table public.practice_log add column if not exists plan_min smallint, add column if not exists clean_bpm smallint check (clean_bpm between 20 and 400);
create index if not exists practice_log_user_day on public.practice_log (user_id, day);
alter table public.practice_log enable row level security;
drop policy if exists "own log: select" on public.practice_log;
drop policy if exists "own log: insert" on public.practice_log;
drop policy if exists "own log: delete" on public.practice_log;
create policy "own log: select" on public.practice_log for select using (auth.uid() = user_id);
create policy "own log: insert" on public.practice_log for insert with check (auth.uid() = user_id);
create policy "own log: delete" on public.practice_log for delete using (auth.uid() = user_id);

-- Итог занятия: самочувствие 1–5 и заметка.
create table if not exists public.practice_sessions (
  id          bigint generated always as identity primary key,
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  client_id   text not null,
  day         date not null,
  day_index   int  not null,
  genre       text not null,
  inst        text not null,
  planned_min int  not null,
  played_sec  int  not null check (played_sec >= 0),
  feel        smallint check (feel between 1 and 5),
  note        text check (char_length(note) <= 2000),
  created_at  timestamptz not null default now(),
  unique (user_id, client_id)
);
create index if not exists practice_sessions_user_day on public.practice_sessions (user_id, day);
alter table public.practice_sessions enable row level security;
drop policy if exists "own sessions: select" on public.practice_sessions;
drop policy if exists "own sessions: insert" on public.practice_sessions;
drop policy if exists "own sessions: delete" on public.practice_sessions;
create policy "own sessions: select" on public.practice_sessions for select using (auth.uid() = user_id);
create policy "own sessions: insert" on public.practice_sessions for insert with check (auth.uid() = user_id);
create policy "own sessions: delete" on public.practice_sessions for delete using (auth.uid() = user_id);

-- ================= Анонимные метрики (2026-11-27) =================
-- Без cookies и персональных данных: did — случайный id устройства из localStorage (grif.did), без IP и User-Agent.
-- Анонимная вставка разрешена, чтение через API — нет. Представления — в схеме metrics, которую PostgREST не отдаёт;
-- смотреть их владельцу в SQL Editor: select * from metrics.daily;
create table if not exists public.events (
  id         bigint generated always as identity primary key,
  did        text not null check (char_length(did) between 8 and 64),
  cid        text not null check (char_length(cid) between 4 and 64),
  day        date not null check (day between date '2026-01-01' and current_date + 2),
  event      text not null check (event in ('visit','start','seg','finish','signin')),
  genre      text check (char_length(genre) <= 16),
  inst       text check (char_length(inst) <= 16),
  plan_min   smallint check (plan_min between 0 and 600),
  lang       text check (char_length(lang) <= 4),
  kind       text check (char_length(kind) <= 16),
  sec        int  check (sec between 0 and 36000),
  created_at timestamptz not null default now(),
  unique (did, cid)
);
create index if not exists events_day on public.events (day, event);
create index if not exists events_did on public.events (did, day);
alter table public.events enable row level security;
revoke all on public.events from anon, authenticated;
grant insert on public.events to anon, authenticated;
drop policy if exists "events: insert" on public.events;
create policy "events: insert" on public.events for insert to anon, authenticated with check (true);

create schema if not exists metrics;
revoke all on schema metrics from anon, authenticated, public;

-- DAU и WAU (WAU — уникальные устройства за 7 дней по этот день)
create or replace view metrics.daily as
with d as (select distinct day, did from public.events)
select x.day,
  (select count(distinct did) from d where d.day = x.day) as dau,
  (select count(distinct did) from d where d.day between x.day - 6 and x.day) as wau
from (select distinct day from d) x order by x.day desc;

-- Удержание по когортам первого дня: вернулся ровно на 1, 7, 30-й день (null — день ещё не наступил)
create or replace view metrics.retention as
with d as (select distinct day, did from public.events),
f as (select did, min(day) as cohort from d group by did)
select f.cohort, count(*) as devices,
  case when f.cohort + 1  <= current_date then round(100.0 * count(*) filter (where exists (select 1 from d where d.did = f.did and d.day = f.cohort + 1))  / count(*), 1) end as d1_pct,
  case when f.cohort + 7  <= current_date then round(100.0 * count(*) filter (where exists (select 1 from d where d.did = f.did and d.day = f.cohort + 7))  / count(*), 1) end as d7_pct,
  case when f.cohort + 30 <= current_date then round(100.0 * count(*) filter (where exists (select 1 from d where d.did = f.did and d.day = f.cohort + 30)) / count(*), 1) end as d30_pct
from f group by f.cohort order by f.cohort desc;

-- Воронка по дням: устройства, которые зашли → нажали «Начать» → дошли до итога
create or replace view metrics.funnel as
select day,
  count(distinct did) filter (where event = 'visit')  as visited,
  count(distinct did) filter (where event = 'start')  as started,
  count(distinct did) filter (where event = 'finish') as finished,
  count(distinct did) filter (where event = 'signin') as signed_in
from public.events group by day order by day desc;

-- Время занятий по дням: сегменты от 15 с; минуты на играющее устройство
create or replace view metrics.practice_time as
select day, count(distinct did) as players, count(*) as segments,
  round(sum(sec) / 60.0, 1) as total_min,
  round(sum(sec) / 60.0 / nullif(count(distinct did), 0), 1) as avg_min_per_player
from public.events where event = 'seg' group by day order by day desc;

-- Жанры и инструменты за 30 дней
create or replace view metrics.mix as
select coalesce(genre, '?') as genre, coalesce(inst, '?') as inst,
  count(distinct did) as devices,
  count(*) filter (where event = 'start') as starts,
  round(coalesce(sum(sec) filter (where event = 'seg'), 0) / 60.0, 1) as minutes
from public.events where day > current_date - 30
group by 1, 2 order by devices desc;

revoke all on all tables in schema metrics from anon, authenticated, public;

-- Повтор батча (ответ потерялся в сети) не должен ронять весь батч: дубликат (did, cid) тихо пропускается.
create or replace function public.events_skip_dup() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from public.events where did = new.did and cid = new.cid) then return null; end if;
  return new;
end $$;
revoke all on function public.events_skip_dup() from public, anon, authenticated;
drop trigger if exists events_skip_dup on public.events;
create trigger events_skip_dup before insert on public.events for each row execute function public.events_skip_dup();
