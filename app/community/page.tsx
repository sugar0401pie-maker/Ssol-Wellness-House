import type { Metadata } from "next";
import Link from "next/link";
import CommunityShell from "@/components/community/CommunityShell";
import PostList from "@/components/community/PostList";
import { FilterBar, SearchBar, WriteButton } from "@/components/community/ListToolbar";
import { hasKey, listHref, toggleKey, type ListParams } from "@/components/community/links";
import { listPosts } from "@/lib/community/read";
import { DISPLAY_TOPICS, HEADS, isDisplayTopicKey, isHeadKey, splitKeys } from "@/lib/community/topics";
import { pageNo, pageSize } from "@/lib/community/rules";
import { COMMUNITY_DESC, COMMUNITY_META_DESC, COMMUNITY_META_TITLE, COMMUNITY_TITLE, STATUS_TEXT, USAGE_NOTICE } from "@/lib/community/copy";
import { shareMetadata } from "@/lib/seo/share";

// 쏠마을 목록(로그인 없이 공개, 검색 노출). 서버가 글자로 그린다 — 검색엔진·AI가 읽을 수 있게.
// 분류·필터가 붙은 주소도 대표 주소(canonical)는 /community.
export const metadata: Metadata = {
  title: COMMUNITY_META_TITLE,
  description: COMMUNITY_META_DESC,
  alternates: { canonical: "/community" },
  ...shareMetadata("friends", { title: COMMUNITY_META_TITLE, description: COMMUNITY_META_DESC }),
};

type SP = Promise<Record<string, string | string[] | undefined>>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? null;

export default async function CommunityPage({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  // 말머리(topic)·소주제(head)는 여러 개 고를 수 있다(겹치는 것 모두, 대표님 12-01)
  const heads = splitKeys(one(sp.head), isHeadKey);
  const topics = splitKeys(one(sp.topic), isDisplayTopicKey);
  const params: ListParams = {
    head: heads.join(",") || null,
    topic: topics.join(",") || null,
    tag: one(sp.tag)?.slice(0, 20) || null,
    range: one(sp.range),
    from: one(sp.from),
    to: one(sp.to),
    page: pageNo(one(sp.page)),
    size: pageSize(one(sp.size)),
  };
  const { pinned, items, total } = await listPosts({ heads, topics, tag: params.tag, range: params.range, from: params.from, to: params.to, page: params.page!, size: params.size! });
  const pages = Math.max(1, Math.ceil(total / params.size!));
  const pageList = Array.from({ length: Math.min(5, pages) }, (_, i) => Math.max(1, Math.min(pages - 4, params.page! - 2)) + i).filter((n) => n >= 1 && n <= pages);
  const chip = (active: boolean) => `rounded-full border px-2.5 py-1 text-[12px] ${active ? "border-night-amber bg-night-amber font-bold text-night-on-amber" : "border-night-border text-night-sub"}`;

  return (
    <CommunityShell>
      <div className="px-5 pt-5">
        <h1 className="text-[22px] font-bold">{COMMUNITY_TITLE}</h1>
        <p className="mt-1 text-[13.5px] leading-6 text-night-soft">
          {COMMUNITY_DESC[0]}
          <br />
          {COMMUNITY_DESC[1]}
        </p>
      </div>

      {/* 대표님 12-01: 화면에 다 보이게 줄바꿈(가로 스크롤 대신), 여러 개 골라 겹치는 글 모두 보기. #전체는 고른 것을 모두 풀기 */}
      <nav aria-label="말머리" className="mt-4 px-5">
        <p className="mb-1.5 text-[11.5px] text-night-dim">말머리 · 여러 개 고를 수 있어요</p>
        <div className="flex flex-wrap gap-1.5">
          <Link href={listHref(params, { topic: null })} className={chip(!params.topic)}>#전체</Link>
          {DISPLAY_TOPICS.map((t) => (
            <Link key={t.key} href={listHref(params, { topic: toggleKey(params.topic, t.key) })} aria-pressed={hasKey(params.topic, t.key)} className={chip(hasKey(params.topic, t.key))}>
              {t.label}
            </Link>
          ))}
        </div>
      </nav>
      <nav aria-label="소주제" className="mt-3 px-5">
        <p className="mb-1.5 text-[11.5px] text-night-dim">소주제</p>
        <div className="flex flex-wrap gap-1.5">
          <Link href={listHref(params, { head: null })} className={chip(!params.head)}>#전체</Link>
          {HEADS.map((h) => (
            <Link key={h.key} href={listHref(params, { head: toggleKey(params.head, h.key) })} aria-pressed={hasKey(params.head, h.key)} className={chip(hasKey(params.head, h.key))}>
              {h.label}
            </Link>
          ))}
        </div>
      </nav>
      {params.tag && (
        <p className="mt-2 px-5 text-[13px] text-night-sub">
          태그 <span className="text-night-yellow">#{params.tag}</span> 글만 보는 중 · <Link href={listHref(params, { tag: null })} className="underline">전체 보기</Link>
        </p>
      )}

      <div className="mt-3">
        <FilterBar params={params} />
      </div>
      <div className="mt-2">
        <PostList items={items} pinned={pinned} empty={STATUS_TEXT.empty} />
      </div>

      {pages > 1 && (
        <nav aria-label="쪽" className="mt-4 flex items-center justify-center gap-1 text-[13px]">
          {params.page! > 1 && <Link href={listHref(params, { page: params.page! - 1 })} className="px-2 text-night-sub">‹</Link>}
          {pageList.map((n) => (
            <Link key={n} href={listHref(params, { page: n })} aria-current={n === params.page ? "page" : undefined} className={`min-w-7 rounded-md px-2 py-1 text-center ${n === params.page ? "bg-night-amber font-bold text-night-on-amber" : "text-night-sub"}`}>
              {n}
            </Link>
          ))}
          {params.page! < pages && <Link href={listHref(params, { page: params.page! + 1 })} className="px-2 text-night-sub">›</Link>}
        </nav>
      )}

      <div className="mt-4 flex justify-end px-5">
        <WriteButton />
      </div>
      <div className="mt-4">
        <SearchBar />
      </div>

      <section aria-label="쏠마을 이용 안내" className="mx-5 mt-6 rounded-xl border border-night-line p-3 text-[11.5px] leading-5 text-night-dim">
        <p className="font-bold text-night-sub">쏠마을 이용 안내</p>
        <ul className="mt-1 space-y-0.5">
          {USAGE_NOTICE.map((t) => (
            <li key={t}>· {t}</li>
          ))}
        </ul>
      </section>
    </CommunityShell>
  );
}
