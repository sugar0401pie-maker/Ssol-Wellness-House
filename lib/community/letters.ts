// 쏠마을 글 아래 "이 고민과 닮은 고민우체국 편지" 카드(요청문 v1.1 4-2, 2026-12-03). 순수 함수(시험 있음).
// 고르는 순서: ① 글의 태그와 편지 태그가 겹치는 편(많이 겹치는 편 먼저, 동점이면 최근 편) ② 말머리·소주제 연결표 ③ 최근 공개된 편 2개.
// 공개 전 편은 부르는 쪽이 넘기지 않는다(loadEpisodes가 공개일 지난 편만 줌). 편지 본문은 옮기지 않고 제목·한 줄 소개·링크만.
import { COMMON_TAGS, KIND_TAG } from "../board/tags.ts";

export type Letter = { n: number; title: string; summary: string; tags?: string[] };
export const LETTER_CARDS = 2;

// 말머리(topic)·소주제(head) → 연결할 편(기획 시작안 — 곽혜진 CSO 확정 전). 8화(소비)·10화(사주·타로)는 공개 뒤에만 쓰인다.
// "MBTI·성격"(2·3화)은 따로 말머리가 없어 태그 겹침으로만 이어진다.
export const LETTER_MAP: { topic?: string[]; head?: string[]; ns: number[] }[] = [
  { head: ["astro"], ns: [1] },
  { topic: ["love-start", "dating"], ns: [4] },
  { topic: ["daily"], ns: [5] },
  { topic: ["work"], ns: [6] },
  { topic: ["people"], ns: [7] },
  { topic: ["money-home"], ns: [8] },
  { head: ["saju", "tarot"], ns: [10] },
];

// 모든 편지에 붙는 공통 태그는 겹침으로 치지 않는다(아무 글이나 다 겹쳐서)
const norm = (t: string) => t.replace(/^#/, "").replace(/\s+/g, "").toLowerCase();
const GENERIC = new Set<string>([...COMMON_TAGS, KIND_TAG.post, KIND_TAG.guide].map(norm));

export function pickLetters(post: { tags: string[]; topic: string | null; head: string | null }, letters: Letter[], max = LETTER_CARDS): Letter[] {
  const recent = [...letters].sort((a, b) => b.n - a.n);
  const mine = new Set(post.tags.map(norm).filter((t) => t && !GENERIC.has(t)));
  if (mine.size) {
    const scored = recent
      .map((l) => ({ l, score: (l.tags ?? []).map(norm).filter((t) => !GENERIC.has(t) && mine.has(t)).length }))
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score || b.l.n - a.l.n); // 동점이면 최근 편
    if (scored.length) return scored.slice(0, max).map((x) => x.l);
  }
  const byN = new Map(letters.map((l) => [l.n, l]));
  const mapped = LETTER_MAP.filter((m) => (post.topic && m.topic?.includes(post.topic)) || (post.head && m.head?.includes(post.head)))
    .flatMap((m) => m.ns)
    .map((n) => byN.get(n))
    .filter((l): l is Letter => !!l);
  const uniq = [...new Map(mapped.map((l) => [l.n, l])).values()];
  if (uniq.length) return uniq.slice(0, max);
  return recent.slice(0, max);
}
