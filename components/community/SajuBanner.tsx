// 글 아래 쏠 사주 하우스 배너(대표님 12-01·12-02). 그림은 public/community/saju-*.webp.
import Image from "next/image";
import { displayTopicOf } from "@/lib/community/topics";

// 대표님 12-02: 말머리에 맞춰 네 장(2027 신년운세·연애·직장운·재물), 누르면 그 사주 테스트 첫 화면 — 쏠 사주 하우스는 / = 종합사주(신년운세), /love · /career · /money.
const SAJU_URL = "https://saju.ssolwellnesshouse.com";
const BY_TOPIC: Record<string, { file: string; slug: string; alt: string }> = {
  love: { file: "love", slug: "love", alt: "쏠 사주 하우스 — 27년 사주로 알아보는 연애 보러 가기" },
  marriage: { file: "love", slug: "love", alt: "쏠 사주 하우스 — 27년 사주로 알아보는 연애 보러 가기" },
  work: { file: "career", slug: "career", alt: "쏠 사주 하우스 — 27년 사주로 알아보는 직장운 보러 가기" },
  "job-exam": { file: "career", slug: "career", alt: "쏠 사주 하우스 — 27년 사주로 알아보는 직장운 보러 가기" },
  career: { file: "career", slug: "career", alt: "쏠 사주 하우스 — 27년 사주로 알아보는 직장운 보러 가기" },
  business: { file: "career", slug: "career", alt: "쏠 사주 하우스 — 27년 사주로 알아보는 직장운 보러 가기" },
  "money-home": { file: "money", slug: "money", alt: "쏠 사주 하우스 — 27년 사주로 알아보는 재물 보러 가기" },
};
const TOTAL = { file: "general", slug: "", alt: "쏠 사주 하우스 — 2027 신년운세 보러 가기" };

export default function SajuBanner({ topic }: { topic: string }) {
  const b = BY_TOPIC[displayTopicOf(topic)] ?? TOTAL;
  return (
    <a href={b.slug ? `${SAJU_URL}/${b.slug}` : `${SAJU_URL}/`} target="_blank" rel="noreferrer" className="mx-5 mt-4 block overflow-hidden rounded-2xl">
      <Image src={`/community/saju-${b.file}.webp`} alt={b.alt} width={1200} height={600} unoptimized className="h-auto w-full" />
    </a>
  );
}
