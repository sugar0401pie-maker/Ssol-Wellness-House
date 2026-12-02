import Link from "next/link";
import type { PostSummary } from "@/lib/community/read";
import { postCategoryLabel } from "@/lib/community/topics";
import { kstDate } from "@/lib/community/rules";

// 목록 표(서버). 대표님 12-02: 한 글이 한 줄 — 번호 · [#오늘의쏠톡][#말머리·#소주제] 제목 📷 [댓글 수] · 날짜(MM.DD). 따봉은 넓은 화면에서만.
// 맨 위 공지(늘 고정) → #오늘의쏠톡 3개(🔥) → 나머지. 등극한 글은 아래 목록에서도 [#오늘의쏠톡]을 단다.
const shortDate = (iso: string) => kstDate(iso).slice(5);

function Row({ p, mark }: { p: PostSummary; mark: "notice" | "pin" | "crown" | null }) {
  const cat = postCategoryLabel(p);
  // 맨 위 🔥 줄은 아이콘이 표시라 [#오늘의쏠톡] 글자를 빼서 제목 자리를 넓힌다
  const crowned = mark !== "crown" && p.crowned;
  return (
    <li>
      <Link href={`/community/${p.n}`} className={`flex items-center gap-1.5 py-2.5 pl-2 pr-4 text-[13.5px] ${mark ? "bg-night-panel" : ""}`}>
        <span className={`w-7 shrink-0 text-left text-[11.5px] ${mark === "notice" ? "font-bold text-night-amber" : "text-night-dim"}`}>{mark === "notice" ? "공지" : mark === "pin" ? "📌" : mark === "crown" ? "🔥" : p.n}</span>
        <span className="flex min-w-0 flex-1 items-center gap-1">
          {crowned && <span className="shrink-0 text-[11.5px] text-night-amber">[#오늘의쏠톡]</span>}
          {cat && mark !== "notice" && <span className="shrink-0 text-[11.5px] text-night-sub">[{cat}]</span>}
          <span className={`min-w-0 truncate ${mark === "notice" ? "font-bold" : ""} text-night-text`}>{p.title}</span>
          {p.hasImage && <span aria-label="사진 있음" className="shrink-0 text-[11px]">📷</span>}
          {mark !== "notice" && p.comments > 0 && <span aria-label={`댓글 ${p.comments}개`} className="shrink-0 text-[11.5px] font-bold text-night-amber">[{p.comments}]</span>}
        </span>
        {mark !== "notice" && <span aria-label={`따봉 ${p.likes}개`} className="hidden shrink-0 text-[11.5px] text-night-dim sm:inline">👍{p.likes}</span>}
        <span className="shrink-0 text-[11.5px] text-night-dim">{shortDate(p.createdAt)}</span>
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
