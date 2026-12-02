// 글 아래 쏠 사주 하우스 배너(대표님 12-02): 네 장(2027 신년운세·연애운·직장운·재물운)이 돌아가며 보이고, 누르면 그 사주 테스트로.
// 글의 말머리에 맞는 배너가 먼저 나온다(연애·결혼 → 연애운, 직장·취업·진로·사업 → 직장운, 돈·집 → 재물운, 나머지 → 신년운세).
import RotatingBanners, { type BannerItem } from "./RotatingBanners";
import { displayTopicOf } from "@/lib/community/topics";

const SAJU: Record<"general" | "love" | "career" | "money", BannerItem> = {
  general: { key: "saju-general", href: "https://saju.ssolwellnesshouse.com/", src: "/community/saju-general.webp", alt: "2027 신년운세 — 쏠 사주 하우스 종합사주 보러 가기", external: true },
  love: { key: "saju-love", href: "https://saju.ssolwellnesshouse.com/love", src: "/community/saju-love.webp", alt: "27년 사주로 알아보는 연애 — 쏠 사주 하우스 연애운 보러 가기", external: true },
  career: { key: "saju-career", href: "https://saju.ssolwellnesshouse.com/career", src: "/community/saju-career.webp", alt: "27년 사주로 알아보는 직장운 — 쏠 사주 하우스 직장운 보러 가기", external: true },
  money: { key: "saju-money", href: "https://saju.ssolwellnesshouse.com/money", src: "/community/saju-money.webp", alt: "27년 사주로 알아보는 재물 — 쏠 사주 하우스 재물운 보러 가기", external: true },
};
const BY_TOPIC: Record<string, keyof typeof SAJU> = { love: "love", marriage: "love", work: "career", "job-exam": "career", career: "career", business: "career", "money-home": "money" };
const ORDER = ["general", "love", "career", "money"] as const;

export default function SajuBanner({ topic }: { topic: string | null }) {
  const first = (topic && BY_TOPIC[displayTopicOf(topic)]) || "general";
  const items = [first, ...ORDER.filter((k) => k !== first)].map((k) => SAJU[k]);
  return <RotatingBanners items={items} label="쏠 사주 하우스" aspect="2 / 1" />;
}
