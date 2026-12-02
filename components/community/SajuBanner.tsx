// 글 아래 쏠 사주 하우스 배너(대표님 12-01·12-02). 그림은 public/community/saju-*.webp.
import Image from "next/image";
import { displayTopicOf } from "@/lib/community/topics";

// 대표님 12-02: 말머리에 맞춰 네 장(종합·연애·직장·재물), 누르면 그 사주 테스트 첫 화면(쏠 사주 하우스 /total·/love·/career·/money).
const SAJU_URL = "https://saju.ssolwellnesshouse.com";
const BY_TOPIC: Record<string, { file: string; slug: string; alt: string }> = {
  love: { file: "love", slug: "love", alt: "쏠 사주 하우스 — 살로 풀어보는 2027년 연애운 사주 보러 가기" },
  marriage: { file: "love", slug: "love", alt: "쏠 사주 하우스 — 살로 풀어보는 2027년 연애운 사주 보러 가기" },
  work: { file: "career", slug: "career", alt: "쏠 사주 하우스 — 살로 풀어보는 2027년 직장운 사주 보러 가기" },
  "job-exam": { file: "career", slug: "career", alt: "쏠 사주 하우스 — 살로 풀어보는 2027년 직장운 사주 보러 가기" },
  career: { file: "career", slug: "career", alt: "쏠 사주 하우스 — 살로 풀어보는 2027년 직장운 사주 보러 가기" },
  business: { file: "career", slug: "career", alt: "쏠 사주 하우스 — 살로 풀어보는 2027년 직장운 사주 보러 가기" },
  "money-home": { file: "money", slug: "money", alt: "쏠 사주 하우스 — 살로 풀어보는 2027년 재물운 사주 보러 가기" },
};
const TOTAL = { file: "general", slug: "total", alt: "쏠 사주 하우스 — 살로 풀어보는 2027년 종합사주 보러 가기" };

export default function SajuBanner({ topic }: { topic: string }) {
  const b = BY_TOPIC[displayTopicOf(topic)] ?? TOTAL;
  return (
    <a href={`${SAJU_URL}/${b.slug}`} target="_blank" rel="noreferrer" className="mx-5 mt-4 block overflow-hidden rounded-2xl">
      <Image src={`/community/saju-${b.file}.webp`} alt={b.alt} width={1080} height={360} unoptimized className="h-auto w-full" />
    </a>
  );
}
