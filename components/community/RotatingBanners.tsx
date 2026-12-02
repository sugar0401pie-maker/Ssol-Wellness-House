"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";

// 쏠마을 목록 아래 배너(대표님 12-02): 풍등 날리기 · 사운드 배스 · 쏘웰라 AI가 돌아가며(4.5초마다) 보인다. 점을 눌러 직접 고를 수도 있다.
// 풍등은 이벤트 기간에만(부르는 쪽이 lanternOpen으로 정함). 움직임 줄이기를 켠 기기에서는 자동으로 넘기지 않는다.
export type BannerItem = { key: string; href: string; src: string; alt: string };

export default function RotatingBanners({ items }: { items: BannerItem[] }) {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (items.length < 2) return;
    if (typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => setI((x) => (x + 1) % items.length), 4500);
    return () => clearInterval(t);
  }, [items.length]);
  if (!items.length) return null;
  return (
    <section aria-label="쏘웰라 AI 이벤트" className="mx-5 mt-5">
      <div className="relative overflow-hidden rounded-2xl" style={{ aspectRatio: "3 / 1" }}>
        {items.map((b, k) => (
          <Link key={b.key} href={b.href} aria-hidden={k !== i} tabIndex={k === i ? 0 : -1} className={`absolute inset-0 transition-opacity duration-700 ${k === i ? "opacity-100" : "pointer-events-none opacity-0"}`}>
            <Image src={b.src} alt={b.alt} width={1200} height={400} unoptimized className="h-full w-full object-cover" />
          </Link>
        ))}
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
