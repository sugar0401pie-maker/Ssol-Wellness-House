// 글 아래 쏠 사주 하우스 배너(대표님 12-01). 글의 말머리에 맞는 그림(연애·돈, 그 밖은 종합). 그림은 사주 앱 배너와 같은 파일(public/community).
import Image from "next/image";
import { displayTopicOf } from "@/lib/community/topics";

const SAJU_URL = "https://saju.ssolwellnesshouse.com";
// 대표님 12-01: 글 아래 배너는 세 장(종합·연애·재물). 일·직장 글도 종합으로.
const BY_TOPIC: Record<string, { file: string; alt: string }> = {
  love: { file: "love", alt: "쏠 사주 하우스 — 2027년, 새로운 인연이 오는 달은? 연애운 보러 가기" },
  marriage: { file: "love", alt: "쏠 사주 하우스 — 2027년, 새로운 인연이 오는 달은? 연애운 보러 가기" },
  "money-home": { file: "money", alt: "쏠 사주 하우스 — 2027년, 나 떼돈 벌 수 있을까? 재물운 보러 가기" },
};

export default function SajuBanner({ topic }: { topic: string }) {
  const b = BY_TOPIC[displayTopicOf(topic)] ?? { file: "general", alt: "쏠 사주 하우스 — 연애·일·돈·관계를 한 번에 보는 2027년 종합사주 보러 가기" };
  return (
    <a href={SAJU_URL} target="_blank" rel="noreferrer" className="mx-5 mt-4 block overflow-hidden rounded-2xl">
      <Image src={`/community/saju-${b.file}.webp`} alt={b.alt} width={1080} height={360} unoptimized className="h-auto w-full" />
    </a>
  );
}
