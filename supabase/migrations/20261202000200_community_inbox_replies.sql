-- 쏠마을: 답 안 한 글·댓글 + 회원 댓글에 다는 쏘웰라 AI 답글 초안(대표님 2026-12-02)
-- 1) reply_skipped_at: 관리자 "답 안 해도 됨" — 답 안 한 목록에서만 뺀다(글·댓글은 그대로).
-- 2) reply_to_comment_id: 회원 댓글에 답할 AI 초안이면 그 댓글. 승인하면 그 댓글 줄 아래 답글로 올라간다.
alter table public.community_posts add column if not exists reply_skipped_at timestamptz;
alter table public.community_comments add column if not exists reply_skipped_at timestamptz;
alter table public.community_ai_comments add column if not exists reply_to_comment_id uuid references public.community_comments(id) on delete cascade;
create index if not exists community_ai_comments_reply_idx on public.community_ai_comments (reply_to_comment_id) where reply_to_comment_id is not null;
create index if not exists community_comments_member_idx on public.community_comments (created_at desc) where author_kind = 'member';
