"use client";

import { useEffect } from "react";

// 쏠마을 팝업 틀 — 모든 팝업은 오른쪽 위 닫기 버튼(대표님 하드룰).
export default function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 px-4 pb-6 sm:items-center" role="dialog" aria-modal="true" aria-label={title} onClick={onClose}>
      <div className="ssol-night w-full max-w-sm rounded-2xl border border-night-border bg-night-banner p-5" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-3">
          <h2 className="text-[16px] font-bold text-night-text">{title}</h2>
          <button type="button" onClick={onClose} className="shrink-0 text-[13px] text-night-sub">
            닫기
          </button>
        </div>
        <div className="mt-3">{children}</div>
      </div>
    </div>
  );
}
