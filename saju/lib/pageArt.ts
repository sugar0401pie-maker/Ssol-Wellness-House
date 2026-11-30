// 화면별 그림(정사각, owner 2026-11-29). 테스트마다 결과 페이지 일러스트 11장(00~10)이 두 판(v1 · v2 자연풍)씩 있고,
// 번호가 정해진 화면은 그 번호 그림을 두 판 중 무작위로, 번호가 정해지지 않은 화면은 초기안 33장(4종 나뉘기 전) 중 무작위로 보여 준다.
// 원본: Codex/_사주_테스트별_피드·스토리/0N_<테스트>/결과 페이지 일러스트 (정사각)/{1110_v1, 1114_v2자연풍, 1109_초기안} → 720×720 webp.
import type { TestSlug } from "./tests";

/** 화면 이름(흐름 단계 또는 결과 쪽 key) → 그림 번호. 대표님 확정(2026-11-29). */
export const ASSIGNED_ART: Record<string, string> = {
  welcome: "00", // 어서오세요(닉네임) 화면
  p1: "01", // 결과 1쪽 — 네 기둥 · 살 지도
  p2: "02", // 2쪽 — 당신은 이런 사람(2026 회고)
  p3: "02", // 3쪽 — 살로 돌아보는 2026년
  p4: "04", // 7쪽 — 가장 중요한 살(1위)
  sal2: "05", // 8쪽 — 두 번째 대표 살
  sal3: "06", // 9쪽 — 세 번째 대표 살
  p5: "03", // 10쪽 — 2027년 한 해와 열두 달
  p8: "08", // 11쪽 — 언제 움직일까
  p8b: "07", // 12쪽 — 움직이는 날짜와 이유
  p9: "09", // 13쪽 — 내 살을 강점으로 만드는 활용법
  p10: "10", // 14쪽 — 쏘웰라와 이어서 이야기하기
};

export const EARLY_ART_COUNT = 33;

/** 그 화면의 그림 주소. rand는 0~1 난수(시험에서 고정하려고 받는다). */
// 같은 번호 그림을 두 쪽이 나눠 쓰는 경우(결과 2·3쪽 = 02) — 같은 결과 안에서는 두 쪽이 서로 다른 판(v1/v2)을 보이게
// 결과 번호(seed)로 한쪽을 정하고 다른 쪽은 반대 판(대표님 2026-11-30: 2/14와 3/14에 같은 그림이 뜨던 버그).
export const SHARED_ART_SIDE: Record<string, 0 | 1> = { p2: 0, p3: 1 };
const seedBit = (seed: string) => [...seed].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7) % 2;

export function artFor(slug: TestSlug, screen: string, rand: () => number = Math.random, seed?: string): string {
  const n = ASSIGNED_ART[screen];
  const side = SHARED_ART_SIDE[screen];
  if (n && seed && side !== undefined) return `/pageart/${slug}/${(seedBit(seed) + side) % 2 === 0 ? "v1" : "v2"}/${n}.webp`;
  if (n) return `/pageart/${slug}/${rand() < 0.5 ? "v1" : "v2"}/${n}.webp`;
  const k = Math.floor(rand() * EARLY_ART_COUNT) + 1;
  return `/pageart/early/${String(Math.min(k, EARLY_ART_COUNT)).padStart(2, "0")}.webp`;
}

// 살 소개 장마다 그림: 초안 그림 33장을 11장씩 나눠 그 안에서 무작위 — 장끼리 겹치지 않게(패키지 v1.18.0 feed_rule).
export function aboutSalArt(page: number, rand: () => number = Math.random): string {
  const per = Math.floor(EARLY_ART_COUNT / 3);
  const k = (Math.min(Math.max(page, 1), 3) - 1) * per + Math.floor(rand() * per) + 1;
  return `/pageart/early/${String(k).padStart(2, "0")}.webp`;
}

// 카카오톡 공유 그림 후보(대표님 2026-11-30: 사주 그림이 무작위로 같이 가게) — 이 테스트의 정사각 쪽 그림(v1·v2) 전부.
export function shareImages(slug: TestSlug, site: string): string[] {
  const nums = [...new Set(Object.values(ASSIGNED_ART))];
  return nums.flatMap((n) => ["v1", "v2"].map((v) => `${site}/pageart/${slug}/${v}/${n}.webp`));
}
