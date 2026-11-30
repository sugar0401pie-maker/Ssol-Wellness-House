"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";

// 결과 쪽을 옆으로 밀어 넘기기(대표님 2026-11-30: 결제해야 하는 유료 쪽도 스와이프로 넘어가게).
// 왼쪽으로 밀면 다음 쪽, 오른쪽으로 밀면 이전 쪽. 세로 스크롤과 헷갈리지 않게 가로로 충분히(60px 이상, 세로보다 크게) 밀었을 때만.
// 글자 고르기·입력칸·가로로 넘기는 요소(달력 등) 안에서 시작한 손짓은 무시한다.
const MIN_X = 60;

export default function SwipeNav({ prev, next }: { prev: string | null; next: string | null }) {
  const router = useRouter();
  useEffect(() => {
    let sx = 0, sy = 0, on = false;
    const skip = (t: EventTarget | null) =>
      t instanceof Element && !!t.closest("input, textarea, select, [data-noswipe]");
    const start = (e: TouchEvent) => {
      if (e.touches.length !== 1 || skip(e.target)) { on = false; return; }
      on = true; sx = e.touches[0].clientX; sy = e.touches[0].clientY;
    };
    const end = (e: TouchEvent) => {
      if (!on) return;
      on = false;
      const t = e.changedTouches[0];
      const dx = t.clientX - sx, dy = t.clientY - sy;
      if (Math.abs(dx) < MIN_X || Math.abs(dx) < Math.abs(dy) * 1.5) return;
      if (window.getSelection()?.toString()) return;
      if (dx < 0 && next) router.push(next);
      if (dx > 0 && prev) router.push(prev);
    };
    window.addEventListener("touchstart", start, { passive: true });
    window.addEventListener("touchend", end, { passive: true });
    return () => {
      window.removeEventListener("touchstart", start);
      window.removeEventListener("touchend", end);
    };
  }, [router, prev, next]);
  return null;
}
