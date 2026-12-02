import RotatingBanners, { type BannerItem } from "./RotatingBanners";

// 글 맨 아래 슬림 배너(대표님 2026-12-02): 쏘웰라 AI → 채팅, 쏠 작심삼일 챌린지 → 갓생러모임. 두 장이 돌아가며 보인다(그림 1200×400).
// 로그인 전이면 채팅·챌린지 주소에서 로그인 화면이 먼저 뜨고, 로그인하면 그 자리에서 이어진다.
const ITEMS: BannerItem[] = [
  { key: "slim-ssowella", href: "/chat", src: "/community/slim-ssowella.webp", alt: "프로 갓생러들의 비밀, 쏘웰라 AI — 채팅하러 가기" },
  { key: "slim-challenge", href: "/challenge", src: "/community/slim-challenge.webp", alt: "쏠 작심삼일 챌린지 — 챌린지하러 가기" },
];

export default function SlimBanners() {
  return <RotatingBanners items={ITEMS} label="쏘웰라 AI" aspect="3 / 1" />;
}
