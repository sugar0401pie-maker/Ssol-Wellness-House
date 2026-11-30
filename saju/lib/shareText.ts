import type { PriceNow } from "./pricing";

// 카카오톡 공유 문구(대표님 2026-11-30). 할인 중이면 가격 문구, 할인이 끝나면 예전 문구(살 이름)로 돌아간다.
// 할인율은 가격 파일(pricing.json)의 정가·할인가에서 계산한다 — 문구에 숫자를 따로 적지 않아 가격과 어긋나지 않게.
export function shareMessage(p: PriceNow, fallback: { title: string; description: string }): { title: string; description: string } {
  if (!p.onSale || p.listPrice <= p.price) return fallback;
  const pct = Math.round(((p.listPrice - p.price) / p.listPrice) * 100);
  return {
    title: `2027 사주풀이 단돈 ${p.priceText}..!`,
    description: `공유받은 링크로 나도 사주보면\n${pct}% 할인가격 ${p.priceText}에 신년운세 볼 수 있어요!`,
  };
}
