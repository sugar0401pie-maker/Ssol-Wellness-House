-- =====================================================================
-- 쏠 사주 — 이벤트 기록(엔진 v1.21.0 개발 요청서 ②, 대표님 2026-12-03).
-- Supabase SQL Editor에 전체를 붙여넣고 Run. 여러 번 실행해도 안전하다.
--
-- 한 줄 = 이벤트 하나(첫 화면 봄 · 결과 쪽 봄 · 결제 상자 봄 · 공유 누름 …).
-- 남기지 않는 것: 생년월일 · 태어난 시각 · 여덟 글자 · 고민 글 원문(글자 수 구간만) · 닉네임 · 이메일 · 전화번호.
-- session_id = 브라우저 탭이 열려 있는 동안의 임의 번호, user_id = 로그인한 계정 번호(없으면 비어 있음).
-- 이 SQL을 실행하기 전에는 기록만 안 쌓이고(경고 로그) 테스트·결제는 그대로 동작한다. 서버(service_role)만 읽고 쓴다.
-- =====================================================================

create table if not exists public.saju_events (
  id bigint generated always as identity primary key,
  ts timestamptz not null default now(),
  name text not null,
  session_id text not null,
  test text check (test is null or test in ('total', 'love', 'career', 'money')),
  user_id uuid,
  login_method text not null default 'none',
  paid boolean,
  result_id uuid,
  props jsonb not null default '{}'::jsonb,
  utm jsonb
);
create index if not exists saju_events_ts_idx on public.saju_events (ts);
create index if not exists saju_events_session_idx on public.saju_events (session_id);

alter table public.saju_events enable row level security;
revoke all on public.saju_events from anon, authenticated;
grant select, insert on public.saju_events to service_role;
grant usage, select on sequence public.saju_events_id_seq to service_role;
