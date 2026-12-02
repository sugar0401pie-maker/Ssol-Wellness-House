-- 쏠마을 #오늘의쏠톡 운영진 직접 조정(대표님 2026-12-02): 관리자 화면에서 올리거나 내린 글은 자동 등극 판단이 다시 바꾸지 않는다.
alter table public.community_posts add column if not exists crown_locked boolean not null default false;
