import type { Metadata } from "next";
import Link from "next/link";
import CommunityShell from "@/components/community/CommunityShell";
import PostList from "@/components/community/PostList";
import { FilterBar, SearchBar, WriteButton } from "@/components/community/ListToolbar";
import { listHref, type ListParams } from "@/components/community/links";
import { listPosts } from "@/lib/community/read";
import { HEADS, TOPICS, isHeadKey, isTopicKey } from "@/lib/community/topics";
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
  const head = one(sp.head);
  const topic = one(sp.topic);
  const params: ListParams = {
    head: isHeadKey(head) ? head : null,
    topic: isTopicKey(topic) ? topic : null,
    tag: one(sp.tag)?.slice(0, 20) || null,
    range: one(sp.range),
    from: one(sp.from),
    to: one(sp.to),
    page: pageNo(one(sp.page)),
    size: pageSize(one(sp.size)),
  };
  const { pinned, items, total } = await listPosts({ ...params, page: params.page!, size: params.size! });
  const pages = Math.max(1, Math.ceil(total / params.size!));
  const pageList = Array.from({ length: Math.min(5, pages) }, (_, i) => Math.max(1, Math.min(pages - 4, params.page! - 2)) + i).filter((n) => n >= 1 && n <= pages);
  const chip = (active: boolean) => `shrink-0 rounded-full border px-3 py-1 text-[12.5px] ${active ? "border-night-amber bg-night-amber font-bold text-night-on-amber" : "border-night-border text-night-sub"}`;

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

      <nav aria-label="말머리" className="mt-4 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <Link href={listHref(params, { head: null })} className={chip(!params.head)}>#전체</Link>
        {HEADS.map((h) => (
          <Link key={h.key} href={listHref(params, { head: h.key })} className={chip(params.head === h.key)}>
            {h.label}
          </Link>
        ))}
      </nav>
      <nav aria-label="고민 주제" className="mt-2 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <Link href={listHref(params, { topic: null })} className={chip(!params.topic)}>#전체</Link>
        {TOPICS.map((t) => (
          <Link key={t.key} href={listHref(params, { topic: t.key })} className={chip(params.topic === t.key)}>
            {t.label}
          </Link>
        ))}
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
