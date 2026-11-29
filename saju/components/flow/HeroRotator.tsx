"use client";
import { useEffect, useState } from "react";

// 종합사주 첫 화면 그림(owner 2026-11-29 "이 이미지들이 돌아가면서 나오면 좋겠음"): 그림을 1.5초마다 차례로 바꿔 보여 준다.
// 두 장을 겹쳐 두고 투명도만 바꿔 부드럽게 넘어가게 한다. 다음 그림은 바뀌기 전에 미리 불러 둔다.
// '동작 줄이기'를 켠 기기에서는 돌리지 않고 첫 장만 보여 준다.
const INTERVAL_MS = 1500; // owner 2026-11-29 "1.5초 단위로 변경"

export default function HeroRotator({ images, alt }: { images: string[]; alt: string }) {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (images.length < 2) return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const t = window.setInterval(() => setI((x) => (x + 1) % images.length), INTERVAL_MS);
    return () => window.clearInterval(t);
  }, [images.length]);
  // 1.5초마다 바뀌므로 첫 장이 뜬 뒤 나머지를 한꺼번에 미리 받아 둔다(한 장 약 50KB).
  useEffect(() => {
    for (const src of images.slice(1)) {
      const img = new Image();
      img.src = src;
    }
  }, [images]);
  return (
    <div className="hero-rot" role="img" aria-label={alt}>
      {images.map((src, k) =>
        k === i || k === (i + images.length - 1) % images.length ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={src} src={src} alt="" width={720} height={900} className={k === i ? "on" : ""} fetchPriority={k === 0 ? "high" : "auto"} />
        ) : null,
      )}
    </div>
  );
}
