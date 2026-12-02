-- 쏠마을: 공지 · #오늘의쏠톡 자동 등극 · 대댓글 · 첫 게시글 묶음 넣기(대표님 2026-12-02)
-- 1) 공지(is_notice): 목록 맨 위에 늘 고정. 공지는 말머리·소주제가 없어도 된다.
--    운영진 첫 게시글 중 소주제가 없는 글도 있어 head·topic을 비워 둘 수 있게 한다(회원 글은 앱이 둘 다 요구).
-- 2) #오늘의쏠톡(crowned_at): 따봉 5개 이상 또는 댓글 10개 이상이 된 시각. 글쓴이가 고르는 값이 아니다.
--    목록에서 공지 아래에 가장 최근에 등극한 3개를 먼저 보여 준다.
-- 3) 대댓글(parent_id): 댓글에 한 단계 답글.
-- 4) seed_ref: 엑셀 묶음으로 넣은 글·댓글의 내부 번호 — 같은 묶음을 다시 돌려도 두 번 들어가지 않게.

alter table public.community_posts alter column head drop not null;
alter table public.community_posts alter column topic drop not null;
alter table public.community_posts add column if not exists is_notice boolean not null default false;
alter table public.community_posts add column if not exists crowned_at timestamptz;
alter table public.community_posts add column if not exists seed_ref text;
create unique index if not exists community_posts_seed_ref_uidx on public.community_posts (seed_ref) where seed_ref is not null;
create index if not exists community_posts_crowned_idx on public.community_posts (crowned_at desc) where status = 'public' and crowned_at is not null;
create index if not exists community_posts_created_idx on public.community_posts (created_at desc) where status = 'public';

alter table public.community_comments add column if not exists parent_id uuid references public.community_comments(id) on delete cascade;
alter table public.community_comments add column if not exists seed_ref text;
create unique index if not exists community_comments_seed_ref_uidx on public.community_comments (seed_ref) where seed_ref is not null;
create index if not exists community_comments_parent_idx on public.community_comments (parent_id) where parent_id is not null;

-- 따봉 조절 기록의 시각까지 화면에 반영(예약 글의 조절 수는 그 시각부터 보임)
create index if not exists community_like_adjusts_target_idx on public.community_like_adjusts (target_kind, target_id, created_at);
