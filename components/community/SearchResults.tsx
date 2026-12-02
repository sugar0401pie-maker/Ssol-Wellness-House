"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { communityFetch } from "./api";
import type { PostSummary } from "@/lib/community/read";
import { postCategoryLabel } from "@/lib/community/topics";
import { kstDate } from "@/lib/community/rules";
import { STATUS_TEXT } from "@/lib/community/copy";
import { SearchBar } from "./ListToolbar";

// 게시판 안 검색 결과(로그인 회원만).
export default function SearchResults() {
  const sp = useSearchParams();
  const scope = sp.get("scope") ?? "all";
  const q = sp.get("q") ?? "";
  const page = Math.max(1, Number(sp.get("page")) || 1);
  const [data, setData] = useState<{ items: PostSummary[]; total: number } | null>(null);
  const [err, setErr] = useState("");

  useEffect(() => {
    void (async () => {
      const res = await communityFetch(`/api/community/posts/search?scope=${encodeURIComponent(scope)}&q=${encodeURIComponent(q)}&page=${page}`);
      const b = await res.json().catch(() => ({}));
      if (!res.ok) { setErr((b as { error?: string }).error ?? "검색하지 못했어요."); return; }
      setData(b as { items: PostSummary[]; total: number });
    })();
  }, [scope, q, page]);

  const pages = data ? Math.max(1, Math.ceil(data.total / 10)) : 1;
  return (
    <div className="pb-8 pt-5">
      <div className="px-5">
        <Link href="/community" className="text-[13px] text-night-sub">← 쏠마을</Link>
        <h1 className="mt-2 text-[19px] font-bold">‘{q}’ 검색 결과{data ? ` ${data.total}개` : ""}</h1>
      </div>
      <div className="mt-3"><SearchBar /></div>
      {err && <p className="px-5 pt-4 text-[13px] text-night-error">{err}</p>}
      {data && !data.items.length && <p className="px-5 py-10 text-center text-[14px] text-night-sub">{STATUS_TEXT.noResult}</p>}
      {data && data.items.length > 0 && (
        <ul className="mt-3 divide-y divide-night-line border-y border-night-line">
          {data.items.map((p) => (
            <li key={p.n}>
              <Link href={`/community/${p.n}`} className="block px-5 py-3">
                <span className="block text-[11.5px] text-night-sub">{[postCategoryLabel(p), p.crowned ? "#오늘의쏠톡" : ""].filter(Boolean).map((x) => `[${x}]`).join(" ")}</span>
                <span className="block truncate text-[14.5px]">{p.title}</span>
                <span className="text-[11.5px] text-night-dim">{kstDate(p.createdAt)} · 👍{p.likes} · 💬{p.comments}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {pages > 1 && (
        <nav className="mt-4 flex justify-center gap-3 text-[13px]">
          {page > 1 && <Link href={`/community/search?scope=${scope}&q=${encodeURIComponent(q)}&page=${page - 1}`}>‹ 이전</Link>}
          <span className="text-night-sub">{page} / {pages}</span>
          {page < pages && <Link href={`/community/search?scope=${scope}&q=${encodeURIComponent(q)}&page=${page + 1}`}>다음 ›</Link>}
        </nav>
      )}
    </div>
  );
}
