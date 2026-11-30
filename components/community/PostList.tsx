import Link from "next/link";
import type { PostSummary } from "@/lib/community/read";
import { HEADS, TOPICS } from "@/lib/community/topics";
import { kstDate } from "@/lib/community/rules";

// 목록 표(서버). 연번 · [#말머리·#주제] 제목 📷 👍 💬 · 작성일자. 모바일은 제목 아래 날짜.
const headLabel = (k: string) => HEADS.find((h) => h.key === k)?.label ?? "";
const topicLabel = (k: string) => TOPICS.find((t) => t.key === k)?.label ?? "";

export default function PostList({ items, pinned = [], empty }: { items: PostSummary[]; pinned?: PostSummary[]; empty: string }) {
  if (!items.length && !pinned.length) return <p className="px-5 py-10 text-center text-[14px] text-night-sub">{empty}</p>;
  return (
    <ul className="divide-y divide-night-line border-y border-night-line">
      {[...pinned, ...items].map((p) => (
        <li key={p.n}>
          <Link href={`/community/${p.n}`} className={`flex gap-3 px-5 py-3 ${p.pinned ? "bg-night-panel" : ""}`}>
            <span className="w-9 shrink-0 pt-0.5 text-right text-[12px] text-night-dim">{p.pinned ? "📌" : p.n}</span>
            <span className="min-w-0 flex-1">
              <span className="block text-[11.5px] text-night-sub">
                [{headLabel(p.head)}·{topicLabel(p.topic)}]
              </span>
              <span className="block truncate text-[14.5px] text-night-text">{p.title}</span>
              <span className="mt-0.5 flex gap-2 text-[11.5px] text-night-dim">
                <span>{kstDate(p.createdAt)}</span>
                {p.hasImage && <span aria-label="사진 있음">📷</span>}
                <span>👍{p.likes}</span>
                <span>💬{p.comments}</span>
              </span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
