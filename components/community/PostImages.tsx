"use client";

import { useState } from "react";

// 글 사진(크게 보기·넘겨 보기). 사진 주소는 Supabase 보관함이라 next/image 대신 일반 img를 쓴다(원격 주소 설정 없이).
export default function PostImages({ urls }: { urls: string[] }) {
  const [open, setOpen] = useState<number | null>(null);
  if (!urls.length) return null;
  return (
    <>
      <div className="mt-4 grid gap-2">
        {urls.map((u, i) => (
          <button key={u} type="button" onClick={() => setOpen(i)} className="overflow-hidden rounded-xl border border-night-line">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={u} alt={`첨부 사진 ${i + 1}`} loading="lazy" className="h-auto w-full" />
          </button>
        ))}
      </div>
      {open !== null && (
        <div className="fixed inset-0 z-50 flex flex-col bg-black/90" role="dialog" aria-modal="true" aria-label="사진 크게 보기">
          <div className="flex items-center justify-between px-4 py-3 text-[13px] text-white">
            <span>
              {open + 1} / {urls.length}
            </span>
            <button type="button" onClick={() => setOpen(null)}>
              닫기
            </button>
          </div>
          <div className="flex flex-1 items-center justify-center px-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={urls[open]} alt={`첨부 사진 ${open + 1}`} className="max-h-full max-w-full object-contain" />
          </div>
          <div className="flex justify-between px-6 py-4 text-[22px] text-white">
            <button type="button" aria-label="이전 사진" disabled={open === 0} onClick={() => setOpen((v) => Math.max(0, (v ?? 0) - 1))} className="disabled:opacity-30">
              ‹
            </button>
            <button type="button" aria-label="다음 사진" disabled={open === urls.length - 1} onClick={() => setOpen((v) => Math.min(urls.length - 1, (v ?? 0) + 1))} className="disabled:opacity-30">
              ›
            </button>
          </div>
        </div>
      )}
    </>
  );
}
