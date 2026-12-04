-- 방문·유입 집계(2026-12-04 대표님: 전체 방문자 수, 로그인한 사람, 어디로 들어왔는지를 관리자 화면에서).
-- site_visits: 페이지를 볼 때마다 한 줄. 누가 봤는지(계정·IP)는 남기지 않고, 이 기기에서 만든 무작위 번호(vid)로 하루 방문자만 센다.
-- user_first_touch: 계정마다 "처음 들어온 페이지와 경로"를 한 번만(가입 경로). 탈퇴 때 지운다.
create table if not exists public.site_visits (
  id bigserial primary key,
  at timestamptz not null default now(),
  day date not null,
  vid text not null,
  path text not null,
  page_group text not null,
  entry boolean not null default false,
  src_kind text,
  src_label text,
  src_host text,
  utm_campaign text,
  logged_in boolean not null default false
);
create index if not exists site_visits_day_idx on public.site_visits (day);

create table if not exists public.user_first_touch (
  user_id uuid primary key references auth.users (id) on delete cascade,
  first_seen_at timestamptz,
  landing_path text,
  page_group text,
  src_kind text,
  src_label text,
  src_host text,
  utm_campaign text,
  created_at timestamptz not null default now()
);

alter table public.site_visits enable row level security;
alter table public.user_first_touch enable row level security;
grant select, insert, update, delete on public.site_visits to service_role;
grant select, insert, update, delete on public.user_first_touch to service_role;
grant usage, select on sequence public.site_visits_id_seq to service_role;
