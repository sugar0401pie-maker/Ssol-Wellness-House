import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import CommunityShell from "@/components/community/CommunityShell";
import PostInteractive from "@/components/community/PostInteractive";
import PostImages from "@/components/community/PostImages";
import LinkedText from "@/components/community/LinkedText";
import SajuBanner from "@/components/community/SajuBanner";
import SlimBanners from "@/components/community/SlimBanners";
import AdminEditLink from "@/components/community/AdminEditLink";
import PostofficeCards from "@/components/community/PostofficeCards";
import { getPost } from "@/lib/community/read";
import { HEADS, displayTopicLabel, displayTopicOf } from "@/lib/community/topics";
import { kstDate } from "@/lib/community/rules";
import { shareMetadata } from "@/lib/seo/share";
import { ldString, postJsonLd } from "@/lib/community/jsonLd";

// 쏠마을 글 상세(로그인 없이 공개). 공개 글만 검색 노출, 보류·숨김 글과 위기 표현이 있던 글은 noindex(대표님 11-30). 삭제 글은 없는 주소.
type Params = Promise<{ n: string }>;
const parseN = (s: string) => (/^\d{1,12}$/.test(s) ? Number(s) : null);

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const n = parseN((await params).n);
  const post = n ? await getPost(n) : null;
  if (!post) return { title: "쏠마을 - 쏘웰라 AI", robots: { index: false } };
  if (post.status !== "public") return { title: "쏠마을 - 쏘웰라 AI", robots: { index: false, follow: false } };
  const title = `${post.title} | 쏠마을 - 쏘웰라 AI`;
  const description = post.body.replace(/\s+/g, " ").slice(0, 80);
  return {
    title,
    description,
    alternates: { canonical: `/community/${post.n}` },
    robots: post.crisis ? { index: false, follow: true } : undefined,
    ...shareMetadata("friends", { title, description }),
  };
}

export default async function CommunityPostPage({ params }: { params: Params }) {
  const n = parseN((await params).n);
  const post = n ? await getPost(n) : null;
  if (!post) notFound();
  const head = HEADS.find((h) => h.key === post.head);
  const isPublic = post.status === "public";

  return (
    <CommunityShell>
      {/* 공개 글만(위기 표현 글은 검색 제외라 넣지 않음) — 글·댓글을 쏘웰라 AI 커뮤니티의 토론 글로 알림(대표님 12-02) */}
      {isPublic && !post.crisis && (
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ldString(postJsonLd({ n: post.n, title: post.title, body: post.body, createdAt: post.createdAt, authorLabel: post.authorLabel, likes: post.likes, images: post.images.map((i) => i.url), comments: post.comments.map((c) => ({ label: c.label, body: c.body, createdAt: c.createdAt })) })) }} />
      )}
      <div className="flex flex-wrap items-center gap-x-1 px-5 pt-4 text-[12.5px]">
        {post.notice && <span className="font-bold text-night-amber">공지</span>}
        {post.crowned && <span className="text-night-amber">🔥 #오늘의쏠톡</span>}
        {post.topic && (
          <Link href={`/community?topic=${displayTopicOf(post.topic)}`} className="text-night-sub underline">{displayTopicLabel(post.topic)}</Link>
        )}
        {post.topic && head && <span className="text-night-dim">·</span>}
        {head && <Link href={`/community?head=${head.key}`} className="text-night-sub underline">{head.label}</Link>}
      </div>
      <PostInteractive postId={post.id} n={post.n} isPublic={isPublic} likes={post.likes} comments={post.comments}>
        <article className="px-5 pt-2">
          <h1 className="text-[20px] font-bold leading-7">{post.title}</h1>
          <p className="mt-1 text-[12.5px] text-night-sub">
            <span className="font-bold text-night-text">{post.authorLabel}</span> <span className="rounded bg-night-panel px-1.5 py-0.5 text-[11px]">글쓴이</span>
            <span className="ml-2">{kstDate(post.createdAt)}</span>
            {post.edited && <span className="ml-1">(수정됨)</span>}
          </p>
          <p className="mt-4 whitespace-pre-wrap text-[15px] leading-7 text-night-text"><LinkedText text={post.body} /></p>
          <PostImages urls={post.images.map((i) => i.url)} />
          {post.tags.length > 0 && (
            <p className="mt-4 flex flex-wrap gap-2 text-[12.5px]">
              {post.tags.map((t) => (
                <Link key={t} href={`/community?tag=${encodeURIComponent(t)}`} className="rounded-full border border-night-border px-2.5 py-0.5 text-night-sub">
                  #{t}
                </Link>
              ))}
            </p>
          )}
        </article>
        {/* 대표님 12-02: #작심삼일챌린지 글(공지 포함)에서는 갓생러모임 챌린지 화면으로 바로 갈 수 있게. 로그인 전이면 로그인 뒤 챌린지로 이어진다. */}
        {post.head === "challenge" && (
          <div className="px-5 pt-4">
            <Link href="/challenge" className="block rounded-xl bg-night-amber py-3 text-center text-[14px] font-bold text-night-on-amber">
              작심삼일 챌린지 하러 가기 →
            </Link>
          </div>
        )}
        {/* 대표님 12-02: 글 바로 아래에 사주 배너(네 장이 돌아감) */}
        <SajuBanner topic={post.topic} />
      </PostInteractive>
      <AdminEditLink n={post.n} />
      {/* 2026-12-03(요청문 v1.1 4-2): 댓글 아래·이전글 위에 닮은 고민우체국 편지(공개 글만) */}
      {isPublic && <PostofficeCards tags={post.tags} topic={post.topic} head={post.head} />}

      <nav aria-label="이전글 다음글" className="mt-6 border-t border-night-line px-5 py-3 text-[13px]">
        {post.next && (
          <Link href={`/community/${post.next.n}`} className="block truncate py-1 text-night-sub">
            다음글 · <span className="text-night-text">{post.next.title}</span>
          </Link>
        )}
        {post.prev && (
          <Link href={`/community/${post.prev.n}`} className="block truncate py-1 text-night-sub">
            이전글 · <span className="text-night-text">{post.prev.title}</span>
          </Link>
        )}
        {/* 대표님 12-02: 목록 줄 오른쪽에 글쓰기 */}
        <div className="mt-2 flex items-center justify-between">
          <Link href="/community" className="inline-block rounded-lg border border-night-border px-3 py-1.5 text-night-text">
            목록
          </Link>
          <Link href="/community/write" className="inline-block rounded-lg bg-night-amber px-3 py-1.5 font-bold text-night-on-amber">
            글쓰기
          </Link>
        </div>
      </nav>

      <div className="mx-5 mt-4 rounded-2xl border border-night-line p-4 text-center">
        <p className="text-[14px] font-bold text-night-text">나도 고민 남기기</p>
        <p className="mt-1 text-[12.5px] text-night-sub">로그인/가입하면 3일 무료</p>
        <Link href="/community/write" className="mt-3 inline-block rounded-xl bg-night-amber px-4 py-2 text-[14px] font-bold text-night-on-amber">
          글쓰기
        </Link>
      </div>
      <SlimBanners />
    </CommunityShell>
  );
}
