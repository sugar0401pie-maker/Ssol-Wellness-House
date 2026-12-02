"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";

// 쏠마을 배너(대표님 12-02): 풍등 날리기 · 사운드 배스 · 쏘웰라 AI(목록 위), 사주 네 장(글 아래)이 3초마다 돌아가며 보인다. 점을 눌러 직접 고를 수도 있다.
// 풍등은 이벤트 기간에만(부르는 쪽이 lanternOpen으로 정함). 움직임 줄이기를 켠 기기에서는 자동으로 넘기지 않는다.
export type BannerItem = { key: string; href: string; src: string; alt: string; external?: boolean };

// external = 다른 사이트(쏠 사주 하우스)라 새 탭으로. aspect = 그림 비율(쏠마을 배너 3:1, 사주 배너 2:1).
export default function RotatingBanners({ items, label = "쏘웰라 AI 이벤트", aspect = "3 / 1" }: { items: BannerItem[]; label?: string; aspect?: string }) {
  const [i, setI] = useState(0);
  // 대표님 12-02: 3초마다 넘김. 손으로 넘기면 그때부터 다시 3초.
  useEffect(() => {
    if (items.length < 2) return;
    if (typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const t = setTimeout(() => setI((x) => (x + 1) % items.length), 3000);
    return () => clearTimeout(t);
  }, [i, items.length]);
  const go = (d: number) => setI((x) => (x + d + items.length) % items.length);
  if (!items.length) return null;
  return (
    <section aria-label={label} className="mx-5 mt-5">
      <div className="relative overflow-hidden rounded-2xl" style={{ aspectRatio: aspect }}>
        {items.map((b, k) => {
          const cls = `absolute inset-0 transition-opacity duration-700 ${k === i ? "opacity-100" : "pointer-events-none opacity-0"}`;
          const img = <Image src={b.src} alt={b.alt} width={1200} height={600} unoptimized loading="eager" className="h-full w-full object-cover" />;
          return b.external ? (
            <a key={b.key} href={b.href} target="_blank" rel="noopener" aria-hidden={k !== i} tabIndex={k === i ? 0 : -1} className={cls}>{img}</a>
          ) : (
            <Link key={b.key} href={b.href} aria-hidden={k !== i} tabIndex={k === i ? 0 : -1} className={cls}>{img}</Link>
          );
        })}
        {/* 대표님 12-02: 좌우 끝에 ‹ › 넘기기 버튼 */}
        {items.length > 1 && (
          <>
            <button type="button" aria-label="이전 배너" onClick={() => go(-1)} className="absolute left-1.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-black/55 text-[22px] font-bold leading-none text-white shadow ring-1 ring-white/60">‹</button>
            <button type="button" aria-label="다음 배너" onClick={() => go(1)} className="absolute right-1.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-black/55 text-[22px] font-bold leading-none text-white shadow ring-1 ring-white/60">›</button>
          </>
        )}
      </div>
      {items.length > 1 && (
        <div className="mt-2 flex justify-center gap-1.5">
          {items.map((b, k) => (
            <button key={b.key} type="button" aria-label={`${k + 1}번째 배너 보기`} onClick={() => setI(k)} className={`h-1.5 rounded-full transition-all ${k === i ? "w-4 bg-night-amber" : "w-1.5 bg-night-border"}`} />
          ))}
        </div>
      )}
    </section>
  );
}
