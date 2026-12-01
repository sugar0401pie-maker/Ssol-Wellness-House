// 글 아래 쏠 사주 하우스 배너(대표님 12-01). 글의 말머리에 맞는 그림(연애·일·돈, 그 밖은 종합). 그림은 사주 앱 배너와 같은 파일(public/community).
import Image from "next/image";
import { displayTopicOf } from "@/lib/community/topics";

const SAJU_URL = "https://saju.ssolwellnesshouse.com";
const BY_TOPIC: Record<string, { file: string; alt: string }> = {
  love: { file: "love", alt: "쏠 사주 하우스 — 연애 사주 보러 가기" },
  marriage: { file: "love", alt: "쏠 사주 하우스 — 연애 사주 보러 가기" },
  work: { file: "career", alt: "쏠 사주 하우스 — 일·커리어 사주 보러 가기" },
  "job-exam": { file: "career", alt: "쏠 사주 하우스 — 일·커리어 사주 보러 가기" },
  career: { file: "career", alt: "쏠 사주 하우스 — 일·커리어 사주 보러 가기" },
  business: { file: "career", alt: "쏠 사주 하우스 — 일·커리어 사주 보러 가기" },
  "money-home": { file: "money", alt: "쏠 사주 하우스 — 재물 사주 보러 가기" },
};

export default function SajuBanner({ topic }: { topic: string }) {
  const b = BY_TOPIC[displayTopicOf(topic)] ?? { file: "general", alt: "쏠 사주 하우스 — 살로 풀어보는 2027년 종합사주 보러 가기" };
  return (
    <a href={SAJU_URL} target="_blank" rel="noreferrer" className="mx-5 mt-4 block overflow-hidden rounded-2xl">
      <Image src={`/community/saju-${b.file}.webp`} alt={b.alt} width={1080} height={360} unoptimized className="h-auto w-full" />
    </a>
  );
}
