-- IndexNow 알림 기록(요청문 v1.1, 2026-12-03): 주소마다 마지막으로 Bing 등에 알린 lastmod를 기억해,
-- 다음에는 lastmod가 바뀐 주소·새 주소·사라진 주소만 보낸다. 서버(service_role)만 읽고 쓴다.
create table if not exists public.seo_indexnow_urls (
  url      text primary key,
  host     text not null,
  lastmod  text,
  gone     boolean not null default false,
  sent_at  timestamptz not null default now()
);
create table if not exists public.seo_indexnow_runs (
  id       bigserial primary key,
  ran_at   timestamptz not null default now(),
  host     text,
  sent     integer not null default 0,
  status   integer,
  note     text
);
create index if not exists seo_indexnow_runs_ran_idx on public.seo_indexnow_runs (ran_at desc);
alter table public.seo_indexnow_urls enable row level security;
alter table public.seo_indexnow_runs enable row level security;
grant select, insert, update, delete on public.seo_indexnow_urls to service_role;
grant select, insert, update, delete on public.seo_indexnow_runs to service_role;
grant usage, select on sequence public.seo_indexnow_runs_id_seq to service_role;
