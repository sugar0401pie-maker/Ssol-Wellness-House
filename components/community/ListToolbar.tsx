"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import LoginPrompt, { type LoginReason } from "./LoginPrompt";
import { isLoggedIn } from "./api";
import { hasKey, listHref, toggleKey, type ListParams } from "./links";

// 목록 오른쪽 위 필터·보기 개수(10/15/20)
// 대표님 12-02: 필터 안에서도 말머리·소주제를 여러 개 고를 수 있게
export function FilterBar({ params, topics = [], heads = [] }: { params: ListParams; topics?: { key: string; label: string }[]; heads?: { key: string; label: string }[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [range, setRange] = useState(params.range ?? "");
  const [from, setFrom] = useState(params.from ?? "");
  const [to, setTo] = useState(params.to ?? "");
  const [topic, setTopic] = useState<string | null>(params.topic ?? null);
  const [head, setHead] = useState<string | null>(params.head ?? null);
  const apply = () => {
    setOpen(false);
    router.push(listHref(params, { topic, head, range: range || null, from: range === "custom" ? from : null, to: range === "custom" ? to : null }));
  };
  return (
    <div className="px-5">
      <div className="flex items-center justify-end gap-2">
        <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} className={`rounded-full border px-3 py-1 text-[12.5px] ${params.range || params.topic || params.head ? "border-night-amber text-night-amber" : "border-night-border text-night-sub"}`}>
          ⚲ 필터{params.range || params.topic || params.head ? " ·" : ""}
        </button>
        <select aria-label="보기 개수" value={params.size ?? 10} onChange={(e) => router.push(listHref(params, { size: Number(e.target.value) }))} className="rounded-full border border-night-border bg-night-input px-2 py-1 text-[12.5px]">
          {[10, 15, 20].map((n) => (
            <option key={n} value={n}>
              {n}개
            </option>
          ))}
        </select>
      </div>
      {open && (
        <div className="mt-2 rounded-xl border border-night-border bg-night-panel p-3 text-[13px]">
          {[["말머리", topics, topic, setTopic] as const, ["소주제", heads, head, setHead] as const].map(([title, list, cur, set]) => list.length > 0 && (
            <div key={title} className="mb-3">
              <p className="mb-2 font-medium text-night-text">{title}</p>
              <div className="flex flex-wrap gap-1.5">
                {list.map((t) => (
                  <button key={t.key} type="button" aria-pressed={hasKey(cur, t.key)} onClick={() => set(toggleKey(cur, t.key))} className={`rounded-full border px-2.5 py-1 text-[12px] ${hasKey(cur, t.key) ? "border-night-amber bg-night-amber text-night-on-amber" : "border-night-border text-night-sub"}`}>
                    {t.label}
                  </button>
                ))}
              </div>
            </div>
          ))}
          <p className="mb-2 font-medium text-night-text">작성일자</p>
          <div className="flex flex-wrap gap-2">
            {[
              ["", "전체"],
              ["today", "오늘"],
              ["7d", "최근 7일"],
              ["30d", "최근 30일"],
              ["custom", "직접 지정"],
            ].map(([v, l]) => (
              <button key={v} type="button" onClick={() => setRange(v)} className={`rounded-full border px-3 py-1 ${range === v ? "border-night-amber bg-night-amber text-night-on-amber" : "border-night-border text-night-sub"}`}>
                {l}
              </button>
            ))}
          </div>
          {range === "custom" && (
            <div className="mt-2 flex items-center gap-2">
              <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="rounded-lg border border-night-border bg-night-input px-2 py-1" />
              <span>~</span>
              <input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="rounded-lg border border-night-border bg-night-input px-2 py-1" />
            </div>
          )}
          <div className="mt-3 flex justify-end gap-2">
            <button type="button" onClick={() => { setRange(""); setFrom(""); setTo(""); setTopic(null); setHead(null); setOpen(false); router.push(listHref(params, { topic: null, head: null, range: null, from: null, to: null })); }} className="px-3 py-1 text-night-sub">
              초기화
            </button>
            <button type="button" onClick={apply} className="rounded-lg bg-night-amber px-3 py-1 font-bold text-night-on-amber">
              적용
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// 글쓰기 버튼(로그인 회원만) + 아래 검색(로그인 회원만)
export function WriteButton() {
  const router = useRouter();
  const [prompt, setPrompt] = useState<LoginReason | null>(null);
  return (
    <>
      <button type="button" onClick={async () => ((await isLoggedIn()) ? router.push("/community/write") : setPrompt("write"))} className="rounded-xl bg-night-amber px-4 py-2 text-[14px] font-bold text-night-on-amber">
        글쓰기
      </button>
      {prompt && <LoginPrompt reason={prompt} onClose={() => setPrompt(null)} />}
    </>
  );
}

export function SearchBar() {
  const router = useRouter();
  const [scope, setScope] = useState("title");
  const [q, setQ] = useState("");
  const [prompt, setPrompt] = useState<LoginReason | null>(null);
  const go = async () => {
    if (!(await isLoggedIn())) { setPrompt("search"); return; }
    if (!q.trim()) return;
    router.push(`/community/search?scope=${scope}&q=${encodeURIComponent(q.trim())}`);
  };
  return (
    <div className="flex gap-2 px-5">
      <select aria-label="검색 범위" value={scope} onChange={(e) => setScope(e.target.value)} className="rounded-lg border border-night-border bg-night-input px-2 text-[13px]">
        <option value="title">제목</option>
        <option value="topic">고민 주제</option>
        <option value="all">제목+내용</option>
      </select>
      <input
        value={q}
        onChange={(e) => setQ(e.target.value)}
        onKeyDown={(e) => { if (e.key === "Enter" && !e.nativeEvent.isComposing) void go(); }}
        placeholder="검색어 입력"
        className="min-w-0 flex-1 rounded-lg border border-night-border bg-night-input px-3 py-2 text-[14px]"
      />
      <button type="button" onClick={go} className="rounded-lg border border-night-border px-3 text-[13px] text-night-text">
        검색
      </button>
      {prompt && <LoginPrompt reason={prompt} onClose={() => setPrompt(null)} />}
    </div>
  );
}
