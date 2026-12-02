import { Suspense } from "react";
import ChallengePage from "@/components/challenge/ChallengePage";

export const metadata = { title: "갓생러모임 | 쏠 웰니스 하우스" };

// 갓생러모임(쏠 작심삼일 챌린지) — 하단 메뉴 가운데(2026-11-25, 요청문 v1.9.4 9장).
export default function Challenge() {
  // ?offer=(테스트에서 새로 받은 챌린지 주소)를 읽어서 Suspense 안에 둔다
  return (
    <Suspense>
      <ChallengePage />
    </Suspense>
  );
}
