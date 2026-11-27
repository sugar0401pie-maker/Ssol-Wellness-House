"use client";
import { useEffect, useState } from "react";

// 첫 화면 그림(owner 2026-11-28): 그 테스트의 인스타 스토리형 그림(글자 있는 판) 중 하나를 들어올 때마다 골라 보여 준다.
// 서버와 첫 그림을 맞추려고(하이드레이션 어긋남 방지) 처음엔 첫 장을 그리고, 화면이 뜬 뒤 무작위 한 장으로 바꾼다.
export default function StoryHero({ images, alt }: { images: string[]; alt: string }) {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (images.length > 1) queueMicrotask(() => setI(Math.floor(Math.random() * images.length)));
  }, [images.length]);
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img className="story-hero" src={images[i]} alt={alt} width={720} height={1280} fetchPriority="high" />
  );
}
