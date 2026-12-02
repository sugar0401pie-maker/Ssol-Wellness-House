import Link from "next/link";
import type { PostSummary } from "@/lib/community/read";
import { postCategoryLabel } from "@/lib/community/topics";
import { kstDate } from "@/lib/community/rules";

// 목록 표(서버). 연번 · [#말머리·#소주제] 제목 📷 👍 💬 · 작성일자. 모바일은 제목 아래 날짜.
// 대표님 12-02: 맨 위 공지(📢, 늘 고정) → #오늘의쏠톡 3개(🔥) → 나머지. 등극한 글은 아래 목록에서도 [#오늘의쏠톡]을 단다.
function Row({ p, mark }: { p: PostSummary; mark: "notice" | "pin" | "crown" | null }) {
  const cat = postCategoryLabel(p);
  const labels = [mark === "crown" || p.crowned ? "#오늘의쏠톡" : "", cat].filter(Boolean);
  return (
    <li>
      <Link href={`/community/${p.n}`} className={`flex gap-3 px-5 py-3 ${mark ? "bg-night-panel" : ""}`}>
        <span className="w-9 shrink-0 pt-0.5 text-right text-[12px] text-night-dim">{mark === "notice" ? "공지" : mark === "pin" ? "📌" : mark === "crown" ? "🔥" : p.n}</span>
        <span className="min-w-0 flex-1">
          {labels.length > 0 && <span className="block text-[11.5px] text-night-sub">{labels.map((l) => `[${l}]`).join(" ")}</span>}
          <span className={`block truncate text-[14.5px] ${mark === "notice" ? "font-bold text-night-text" : "text-night-text"}`}>{p.title}</span>
          <span className="mt-0.5 flex gap-2 text-[11.5px] text-night-dim">
            <span>{kstDate(p.createdAt)}</span>
            {p.hasImage && <span aria-label="사진 있음">📷</span>}
            {mark !== "notice" && <span>👍{p.likes}</span>}
            {mark !== "notice" && <span>💬{p.comments}</span>}
          </span>
        </span>
      </Link>
    </li>
  );
}

export default function PostList({ items, pinned = [], crowned = [], empty }: { items: PostSummary[]; pinned?: PostSummary[]; crowned?: PostSummary[]; empty: string }) {
  if (!items.length && !pinned.length && !crowned.length) return <p className="px-5 py-10 text-center text-[14px] text-night-sub">{empty}</p>;
  return (
    <ul className="divide-y divide-night-line border-y border-night-line">
      {pinned.map((p) => <Row key={`p${p.n}`} p={p} mark={p.notice ? "notice" : "pin"} />)}
      {crowned.map((p) => <Row key={`c${p.n}`} p={p} mark="crown" />)}
      {items.map((p) => <Row key={p.n} p={p} mark={null} />)}
    </ul>
  );
}
