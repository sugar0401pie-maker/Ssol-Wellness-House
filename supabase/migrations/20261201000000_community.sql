-- 쏠마을(익명 커뮤니티 게시판) — 2026-11-30 대표님 지시로 개발(패키지 v1.1.2의 03 초안을 기존 코드에 맞춰 고침).
-- 원칙(고민 타파 board_posts와 같은 방식):
--  · 이름은 모두 community_ 로 시작 — 고민 타파의 board_* 와 섞이지 않게
--  · RLS 켜고 anon·authenticated는 막음. 서버(service_role)만 읽고 씀 → 작성자 id·IP가 브라우저로 새지 않음
--  · 새 표는 service_role 권한이 자동으로 안 붙으므로 GRANT를 직접 씀(CLAUDE.md 5장). 권한은 이 파일이 만든 것에만(ssol_* 등 남의 것은 건드리지 않음)
--  · 지우지 않고 status로 숨김(검색엔진·복구용). 탈퇴해도 글·사진은 남음(대표님 11-30)
-- 20개 캐릭터와 고민 주제 14개는 코드(lib/community/characters.ts, topics.ts)에 둔다 — 여기서는 키 문자열만 저장.
-- 두 번 실행해도 안전(if not exists / on conflict do nothing).

begin;

-- 글 -----------------------------------------------------------------------
create table if not exists public.community_posts (
  id            uuid primary key default gen_random_uuid(),
  n             bigint generated always as identity unique,          -- 연번(주소 /community/<n>)
  head          text not null check (head in ('today','saju','astro','tarot','dopamine','challenge','godsaeng')), -- 말머리(today=#오늘의쏠톡, 운영진만)
  topic         text not null check (char_length(topic) between 1 and 20), -- 고민 주제 키(topics.ts)
  worry_code    text,                                               -- 세부 고민 코드(AI가 채움, 관리자만)
  title         text not null check (char_length(title) between 1 and 50),
  body          text not null check (char_length(body) between 1 and 5000),
  tags          text[] not null default '{}' check (cardinality(tags) <= 10),
  author_id     uuid,                                               -- 비공개(관리자만). 운영진 글도 운영자 id
  author_kind   text not null default 'member' check (author_kind in ('member','staff')),
  author_ip     text,                                               -- 비공개(관리자만), 6개월 뒤 비움(방침)
  status        text not null default 'public' check (status in ('public','held','hidden','deleted')), -- held=검토 중(게재 보류)
  safety_flag   text check (safety_flag in ('crisis')),             -- 위기 표현(쓴 사람에게만 /help 안내 · 검색 제외)
  pinned_until  timestamptz,                                        -- 공지·오늘의 쏠톡 고정(이 시각까지 맨 위)
  report_count  integer not null default 0,
  like_count    integer not null default 0,                         -- 실제 회원 따봉 수(캐시)
  like_adjust   integer not null default 0,                         -- 운영자 조절 합계(캐시, 기록은 community_like_adjusts)
  comment_count integer not null default 0,
  image_count   integer not null default 0 check (image_count between 0 and 5),
  ai_checked_at timestamptz,                                        -- AI 검사(탐지) 끝난 시각
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index if not exists community_posts_list_idx  on public.community_posts (status, n desc);
create index if not exists community_posts_head_idx  on public.community_posts (head, n desc) where status = 'public';
create index if not exists community_posts_topic_idx on public.community_posts (topic, n desc) where status = 'public';
create index if not exists community_posts_tags_idx  on public.community_posts using gin (tags);
create index if not exists community_posts_author_idx on public.community_posts (author_id, created_at desc);

-- 글마다 캐릭터 배정 ------------------------------------------------------------
-- 한 글 안에서 한 회원은 끝까지 같은 캐릭터. 운영진·AI는 한 글에서 여러 캐릭터 가능.
create table if not exists public.community_aliases (
  id            uuid primary key default gen_random_uuid(),
  post_id       uuid not null references public.community_posts(id) on delete cascade,
  user_id       uuid,                                               -- AI는 null
  actor_kind    text not null check (actor_kind in ('member','staff','ai')),
  character_key text not null,                                      -- characters.ts의 key(예: otter)
  dup_no        integer not null default 1 check (dup_no >= 1),     -- 20명 넘으면 2,3…
  star          text not null default '' check (star in ('', 'staff', 'pro', 'paid')), -- 🌟/✨/💫, 배정 당시 기준
  is_author     boolean not null default false,
  created_at    timestamptz not null default now(),
  unique (post_id, character_key, dup_no)
);
create unique index if not exists community_aliases_member_uidx on public.community_aliases (post_id, user_id) where actor_kind = 'member';

-- 댓글(사진 없음) -----------------------------------------------------------------
create table if not exists public.community_comments (
  id           uuid primary key default gen_random_uuid(),
  post_id      uuid not null references public.community_posts(id) on delete cascade,
  alias_id     uuid not null references public.community_aliases(id),
  author_id    uuid,                                                -- AI 댓글은 null
  author_kind  text not null default 'member' check (author_kind in ('member','staff','ai')),
  author_ip    text,
  body         text not null check (char_length(body) between 1 and 1000),
  status       text not null default 'public' check (status in ('public','held','hidden','deleted')),
  safety_flag  text check (safety_flag in ('crisis')),
  report_count integer not null default 0,
  like_count   integer not null default 0,
  like_adjust  integer not null default 0,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index if not exists community_comments_post_idx on public.community_comments (post_id, created_at);
create index if not exists community_comments_author_idx on public.community_comments (author_id, created_at desc);

-- 사진(글만, 최대 5장) ----------------------------------------------------------
-- bucket: public = 공개 보관함(community-images), private = 비공개 보관함(community-images-private — 보류·숨김·삭제된 글, 올리는 중인 사진)
create table if not exists public.community_images (
  id           uuid primary key default gen_random_uuid(),
  post_id      uuid not null references public.community_posts(id) on delete cascade,
  ord          smallint not null check (ord between 1 and 5),
  bucket       text not null default 'private' check (bucket in ('public','private')),
  path         text not null,
  width        integer,
  height       integer,
  bytes        integer,
  check_result jsonb,                                               -- AI 사진 검사 결과
  created_at   timestamptz not null default now(),
  unique (post_id, ord)
);

-- 따봉(1인 1회, 자기 글도 가능) ----------------------------------------------------
create table if not exists public.community_likes (
  target_kind text not null check (target_kind in ('post','comment')),
  target_id   uuid not null,
  user_id     uuid not null,
  created_at  timestamptz not null default now(),
  primary key (target_kind, target_id, user_id)
);

-- 운영자 따봉 조절 기록(화면 = 회원 따봉 + 조절 합계, 광고 캡처 모드 = 회원 따봉만) ----------
create table if not exists public.community_like_adjusts (
  id          uuid primary key default gen_random_uuid(),
  target_kind text not null check (target_kind in ('post','comment')),
  target_id   uuid not null,
  delta       integer not null check (delta <> 0),
  admin_id    uuid not null,
  reason      text,
  created_at  timestamptz not null default now()
);

-- 신고(같은 회원은 같은 대상에 1번) — 처리 끝나고 1년 뒤 지움(방침) -----------------------------
create table if not exists public.community_reports (
  id          uuid primary key default gen_random_uuid(),
  target_kind text not null check (target_kind in ('post','comment')),
  target_id   uuid not null,
  reporter_id uuid not null,
  reason      text not null check (reason in ('slander','abuse','privacy','illegal_media','spam','other')),
  detail      text check (char_length(detail) <= 300),
  status      text not null default 'open' check (status in ('open','kept','hidden','deleted')),
  handled_by  uuid,
  handled_at  timestamptz,
  created_at  timestamptz not null default now(),
  unique (target_kind, target_id, reporter_id)
);

-- 탐지 기록(금지어·연락처·위기 표현·신고·AI 검사) — 관리자 알림함 ---------------------------------
create table if not exists public.community_flags (
  id          uuid primary key default gen_random_uuid(),
  target_kind text not null check (target_kind in ('post','comment','image')),
  target_id   uuid not null,
  post_id     uuid,                                                -- 바로가기용
  source      text not null check (source in ('wordlist','contact','crisis_keyword','report','ai')),
  category    text not null,                                       -- 비방·욕설·개인정보·불법촬영물·광고·전문조언·위기 등
  level       text not null check (level in ('low','mid','high','crisis')),
  status      text not null default 'open' check (status in ('open','kept','hidden','deleted')),
  notified_at timestamptz,                                         -- 슬랙·메일 보낸 시각(낮음은 하루 요약 때)
  handled_by  uuid,
  handled_at  timestamptz,
  created_at  timestamptz not null default now()
);
create index if not exists community_flags_open_idx on public.community_flags (status, level, created_at desc);

-- 쏘웰라AI 댓글 초안(운영진 승인 뒤 게재) -----------------------------------------------------
create table if not exists public.community_ai_comments (
  id            uuid primary key default gen_random_uuid(),
  post_id       uuid not null references public.community_posts(id) on delete cascade,
  role          text not null check (role in ('empathy','root','perspective','reading','suggestion')), -- 공감·기저 생각·관점 전환·해석 보충·웰니스 제안/질문
  branch_code   text,                                              -- 기저 생각일 때 갈래 코드(화면에 안 보임)
  draft_body    text not null check (char_length(draft_body) between 1 and 300),
  final_body    text check (char_length(final_body) between 1 and 300),
  status        text not null default 'pending' check (status in ('pending','approved','edited','deleted')),
  comment_id    uuid references public.community_comments(id) on delete set null, -- 게재된 댓글
  reviewed_by   uuid,
  reviewed_at   timestamptz,
  model         text,
  created_at    timestamptz not null default now()
);
create index if not exists community_ai_comments_status_idx on public.community_ai_comments (status, created_at desc);

-- 예시 댓글(AI가 참고하는 좋은 예·피할 예) -------------------------------------------------------
create table if not exists public.community_comment_examples (
  id          uuid primary key default gen_random_uuid(),
  kind        text not null check (kind in ('good','bad')),
  head        text,
  topic       text,
  post_summary text,
  role        text,
  body        text not null check (char_length(body) between 1 and 300),
  note        text,                                                -- 왜 좋은지/피해야 하는지
  source      text not null default 'staff' check (source in ('staff','approved','seed')),
  created_at  timestamptz not null default now()
);

-- 글쓰기 제한 -------------------------------------------------------------------
create table if not exists public.community_bans (
  user_id     uuid primary key,
  until_at    timestamptz,                                         -- null = 무기한
  reason      text,
  admin_id    uuid not null,
  created_at  timestamptz not null default now()
);

-- 관리자 설정(광고 캡처 모드, 금지어, 톤 가이드, AI 자동 게재 등) ---------------------------------------
create table if not exists public.community_settings (
  key        text primary key,
  value      jsonb not null,
  updated_at timestamptz not null default now()
);
insert into public.community_settings (key, value) values
  ('capture_mode', 'false'::jsonb),
  ('wordlist', '[]'::jsonb),
  ('ai_auto_publish', 'false'::jsonb)
on conflict do nothing;

-- 권한: 서버만 ----------------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['community_posts','community_aliases','community_comments','community_images','community_likes',
                           'community_like_adjusts','community_reports','community_flags','community_ai_comments',
                           'community_comment_examples','community_bans','community_settings']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to service_role', t);
  end loop;
end $$;
-- 연번(n) 번호 생성기 하나에만 권한을 준다(패키지 초안의 "공개 영역 번호 생성기 전체"는 ssol_* 것까지 포함돼 쓰지 않음).
grant usage, select on sequence public.community_posts_n_seq to service_role;

-- 사진 보관함 두 개(공개·비공개). 올리기·옮기기는 서버(service_role)만 한다 — 브라우저 직접 업로드 권한 없음.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('community-images', 'community-images', true, 10485760, array['image/jpeg','image/png','image/webp']),
  ('community-images-private', 'community-images-private', false, 10485760, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;

notify pgrst, 'reload schema';

commit;
