"use client";
import { useEffect, useState } from "react";

// 종합사주 첫 화면 그림(owner 2026-11-29 "이 이미지들이 돌아가면서 나오면 좋겠음"): 그림을 1.5초마다 차례로 바꿔 보여 준다.
// 모든 그림을 처음부터 겹쳐 두고 투명도만 바꾼다 — 차례가 올 때 그림을 새로 붙이면 받아 오고 그리는 동안
// 바뀌는 게 늦어 보였다(owner 2026-11-29 "바로바로 변환이 안 되고 시간차"). 처음부터 다 붙여 두면 페이지를 열 때 함께 받아 둔다.
// '동작 줄이기'를 켠 기기에서는 돌리지 않고 첫 장만 보여 준다.
const INTERVAL_MS = 1500; // owner 2026-11-29 "1.5초 단위로 변경"

export default function HeroRotator({ images, alt, tall = false }: { images: string[]; alt: string; tall?: boolean }) {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (images.length < 2) return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const t = window.setInterval(() => setI((x) => (x + 1) % images.length), INTERVAL_MS);
    return () => window.clearInterval(t);
  }, [images.length]);
  return (
    <div className={tall ? "hero-rot tall" : "hero-rot"} role="img" aria-label={alt}>
      {images.map((src, k) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img key={src} src={src} alt="" width={720} height={tall ? 1280 : 900} className={k === i ? "on" : ""} fetchPriority={k === 0 ? "high" : "low"} decoding="async" />
      ))}
    </div>
  );
}
