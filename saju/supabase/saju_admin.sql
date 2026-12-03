-- =====================================================================
-- 쏠 사주 — 관리자 화면 숫자(대표님 2026-12-03 "타로 테스트 애드민처럼").
-- Supabase SQL Editor에 전체를 붙여넣고 Run. 여러 번 실행해도 안전하다.
--
-- ① saju_daily_counts: 날짜(한국 시간) × 테스트 × 단계별 숫자. 사람·고민·생년월일 정보는 없고 숫자만.
--    visit = 테스트 첫 화면을 연 횟수(같은 탭에서는 테스트마다 한 번) · started = 닉네임 화면까지 옴(테스트 시작)
--    · safety = 위험 신호로 안전 안내 화면에서 멈춤(결과를 만들지 않으므로 결과 표에는 남지 않음)
--    '결과까지 봄'·'결제'는 saju_results에서 바로 센다(처음부터 남아 있어서 따로 쌓지 않는다).
-- ② saju_results.utm: 그 결과를 만든 사람이 처음 들어온 광고 주소의 utm_source·medium·campaign·content·term(최근 30일 안).
-- ③ saju_utm_counts: 날짜 × 테스트 × utm_source × utm_campaign × utm_content × (visit 방문 · started 시작) 숫자.
-- 이 SQL을 실행하기 전에는 이 숫자만 안 쌓이고(경고 로그) 테스트·결제는 그대로 동작한다. 서버(service_role)만 읽고 쓴다.
-- =====================================================================

create table if not exists public.saju_daily_counts (
  day date not null,
  test text not null check (test in ('total', 'love', 'career', 'money')),
  metric text not null check (metric in ('visit', 'started', 'safety')),
  value bigint not null default 0,
  primary key (day, test, metric)
);
alter table public.saju_daily_counts enable row level security;
revoke all on public.saju_daily_counts from anon, authenticated;
grant select, insert, update on public.saju_daily_counts to service_role;

-- 한 번에 1 올리기(동시에 여러 명이 와도 빠지지 않게 DB 안에서 더한다)
create or replace function public.saju_count_inc(p_test text, p_metric text)
returns void
language sql
as $$
  insert into public.saju_daily_counts (day, test, metric, value)
  values ((now() at time zone 'Asia/Seoul')::date, p_test, p_metric, 1)
  on conflict (day, test, metric) do update set value = public.saju_daily_counts.value + 1;
$$;
revoke all on function public.saju_count_inc(text, text) from public, anon, authenticated;
grant execute on function public.saju_count_inc(text, text) to service_role;

alter table public.saju_results add column if not exists utm jsonb;

create table if not exists public.saju_utm_counts (
  day date not null,
  test text not null check (test in ('total', 'love', 'career', 'money')),
  source text not null default '',
  campaign text not null default '',
  content text not null default '',
  metric text not null check (metric in ('visit', 'started')),
  value bigint not null default 0,
  primary key (day, test, source, campaign, content, metric)
);
alter table public.saju_utm_counts enable row level security;
revoke all on public.saju_utm_counts from anon, authenticated;
grant select, insert, update on public.saju_utm_counts to service_role;

create or replace function public.saju_utm_inc(p_test text, p_source text, p_campaign text, p_content text, p_metric text)
returns void
language sql
as $$
  insert into public.saju_utm_counts (day, test, source, campaign, content, metric, value)
  values ((now() at time zone 'Asia/Seoul')::date, p_test, left(coalesce(p_source, ''), 100), left(coalesce(p_campaign, ''), 100), left(coalesce(p_content, ''), 100), p_metric, 1)
  on conflict (day, test, source, campaign, content, metric) do update set value = public.saju_utm_counts.value + 1;
$$;
revoke all on function public.saju_utm_inc(text, text, text, text, text) from public, anon, authenticated;
grant execute on function public.saju_utm_inc(text, text, text, text, text) to service_role;

-- 2026-12-02 개발 확인용으로 만든 가짜 결과 한 건 정리(계정은 이미 지움, 다른 결과는 건드리지 않음)
delete from public.saju_results
where id = 'a44a956c-1044-4d50-91e2-b9f414b7ca74' and nickname = '해달' and user_id is null and not (report ? 'page');
