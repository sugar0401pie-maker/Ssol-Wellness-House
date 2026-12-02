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
          {/* 대표님 12-02: 필터 안의 말머리·소주제는 펼쳐 고르는 목록(드롭다운), 여러 개 고를 수 있음 */}
          <div className="mb-3 grid grid-cols-2 gap-2">
            <MultiDropdown title="말머리" items={topics} cur={topic} onChange={setTopic} />
            <MultiDropdown title="소주제" items={heads} cur={head} onChange={setHead} />
          </div>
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

// 여러 개 고르는 드롭다운: 누르면 아래로 목록이 펼쳐지고, 칸마다 체크. 고른 게 없으면 "전체".
function MultiDropdown({ title, items, cur, onChange }: { title: string; items: { key: string; label: string }[]; cur: string | null; onChange: (v: string | null) => void }) {
  const [open, setOpen] = useState(false);
  const picked = items.filter((t) => hasKey(cur, t.key));
  const summary = picked.length === 0 ? "전체" : picked.length === 1 ? picked[0].label : `${picked[0].label} 외 ${picked.length - 1}`;
  return (
    <div className="relative">
      <p className="mb-1 text-[12px] font-medium text-night-text">{title}</p>
      <button type="button" aria-haspopup="listbox" aria-expanded={open} onClick={() => setOpen((v) => !v)} className={`flex w-full items-center justify-between rounded-lg border bg-night-input px-2.5 py-1.5 text-left text-[12.5px] ${picked.length ? "border-night-amber text-night-amber" : "border-night-border text-night-sub"}`}>
        <span className="truncate">{summary}</span>
        <span aria-hidden>{open ? "▴" : "▾"}</span>
      </button>
      {open && (
        <ul role="listbox" aria-multiselectable aria-label={title} className="absolute inset-x-0 top-full z-20 mt-1 max-h-60 overflow-y-auto rounded-lg border border-night-border bg-night-banner py-1 shadow-lg">
          <li>
            <button type="button" role="option" aria-selected={!picked.length} onClick={() => onChange(null)} className="flex w-full items-center gap-2 px-2.5 py-1.5 text-left text-[12.5px] text-night-sub">
              <span aria-hidden className="w-3">{picked.length ? "" : "✓"}</span>#전체
            </button>
          </li>
          {items.map((t) => (
            <li key={t.key}>
              <button type="button" role="option" aria-selected={hasKey(cur, t.key)} onClick={() => onChange(toggleKey(cur, t.key))} className={`flex w-full items-center gap-2 px-2.5 py-1.5 text-left text-[12.5px] ${hasKey(cur, t.key) ? "font-bold text-night-amber" : "text-night-text"}`}>
                <span aria-hidden className="w-3">{hasKey(cur, t.key) ? "✓" : ""}</span>
                {t.label}
              </button>
            </li>
          ))}
        </ul>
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
        <option value="topic">말머리</option>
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
