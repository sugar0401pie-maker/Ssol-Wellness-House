// 글마다 캐릭터 뽑기 — 순수 함수(시험: alias.test.ts). 기획서 4.3.
//  · 한 글 안에서 처음 참여할 때 랜덤 배정, 회원은 그 글 안에서 끝까지 같은 캐릭터(이미 있으면 그걸 돌려줌 — 호출부가 먼저 조회)
//  · 한 글 안에서 회원·운영진·AI 모두 캐릭터가 겹치지 않음
//  · 20개를 다 쓰면 가장 적게 쓴 캐릭터 중 하나에 번호(2, 3…)를 붙임
// 동시에 두 사람이 같은 캐릭터를 뽑으면 DB unique(post_id, character_key, dup_no)가 막는다 → 호출부는 used를 다시 읽고 한 번 더 시도.

import { CHARACTERS, type CharacterKey } from "./characters.ts";

export type Used = { characterKey: string; dupNo: number };

export function pickAlias(used: readonly Used[], rand: () => number = Math.random): { characterKey: CharacterKey; dupNo: number } {
  const count = new Map<string, number>();
  for (const u of used) count.set(u.characterKey, Math.max(count.get(u.characterKey) ?? 0, u.dupNo));
  const free = CHARACTERS.filter((c) => !count.has(c.key));
  if (free.length > 0) {
    const c = free[Math.floor(rand() * free.length)];
    return { characterKey: c.key, dupNo: 1 };
  }
  const min = Math.min(...CHARACTERS.map((c) => count.get(c.key) ?? 0));
  const least = CHARACTERS.filter((c) => (count.get(c.key) ?? 0) === min);
  const c = least[Math.floor(rand() * least.length)];
  return { characterKey: c.key, dupNo: min + 1 };
}
