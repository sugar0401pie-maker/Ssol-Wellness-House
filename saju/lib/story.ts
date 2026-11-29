// 첫 화면 그림 — 인스타 스토리형 사주 그림(글자 있는 판, 1080×1920 → 720×1280 webp).
// 원본: Codex 작업 폴더 2026-11-16~26의 saju-ko-story-01~04 "with description"(01 종합 · 02 연애 · 03 재물 · 04 직장,
// 결과 화면 피드 그림 묶음과 같은 짝). 05번(남색 그림)은 어느 테스트에도 속하지 않아 넣지 않았다. owner 2026-11-28.
import type { TestSlug } from "./tests";

export const STORY_ART: Record<TestSlug, string[]> = {
  total: [
    "/story/general-1116-coral-attic-almanac.webp",
    "/story/general-1116h-coral-attic-almanac.webp",
    "/story/general-1116n-coral-attic-almanac.webp",
    "/story/general-1116s-coral-attic-almanac.webp",
    "/story/general-1117-coral-courtyard-scroll.webp",
    "/story/general-1118-coral-lagoon-year-book.webp",
    "/story/general-1122-coral-season-amphitheatre.webp",
    "/story/general-1124-coral-pigment-season-studio.webp",
    "/story/general-1125-coral-tide-gauge-season-markers.webp",
    "/story/general-1126-coral-water-marbling-season-folio.webp",
  ],
  love: [
    "/story/love-1116-pink-tulip-tea-room.webp",
    "/story/love-1116h-pink-tulip-tea-room.webp",
    "/story/love-1116n-pink-tulip-tea-room.webp",
    "/story/love-1116s-pink-tulip-tea-room.webp",
    "/story/love-1117-pink-willow-heart.webp",
    "/story/love-1118-pink-sandbar-heart-links.webp",
    "/story/love-1122-pink-crystal-choice-room.webp",
    "/story/love-1124-pink-listening-tube-alcove.webp",
    "/story/love-1125-pink-fragrance-blending-alcove.webp",
    "/story/love-1126-pink-shell-bead-terrace-connection.webp",
  ],
  career: [
    "/story/career-1116-blue-ravine-footbridge.webp",
    "/story/career-1116h-blue-ravine-footbridge.webp",
    "/story/career-1116n-blue-ravine-footbridge.webp",
    "/story/career-1116s-blue-ravine-footbridge.webp",
    "/story/career-1117-blue-canal-cart.webp",
    "/story/career-1118-sky-lighthouse-arrival.webp",
    "/story/career-1122-sky-wisteria-lift-platform.webp",
    "/story/career-1124-sky-pottery-kiln-first-tile.webp",
    "/story/career-1125-sky-cargo-hoist-first-folio.webp",
    "/story/career-1126-sky-boundary-survey-first-site.webp",
  ],
  money: [
    "/story/money-1116-tidal-pier-coin-planning.webp",
    "/story/money-1116h-tidal-pier-coin-planning.webp",
    "/story/money-1116n-tidal-pier-coin-planning.webp",
    "/story/money-1116s-tidal-pier-coin-planning.webp",
    "/story/money-1117-sage-spring-coin-sort.webp",
    "/story/money-1118-sage-lotus-savings.webp",
    "/story/money-1122-sage-canal-vault-calendar.webp",
    "/story/money-1124-sage-rain-cistern-budget.webp",
    "/story/money-1125-sage-paper-reclamation-vat.webp",
    "/story/money-1126-sage-herb-barter-counting-stall.webp",
  ],
};

// 첫 화면에서 돌아가며 보여 주는 그림(owner 2026-11-29 제공, 1080×1350 → 720×900 webp) — 종합사주 8 · 연애운 8 · 재물운 9 · 직장운 8장.
// 여기 없는 테스트는 예전처럼 스토리형 그림(STORY_ART) 중 한 장을 보여 준다. 그림을 바꾸거나 더하면 public/hero/<테스트>/ 파일과 여기 장수를 같이 고친다.
const frames = (dir: string, count: number) => Array.from({ length: count }, (_, k) => `/hero/${dir}/${k + 1}.webp`);
// 세로로 긴(9:16) 첫 화면 그림을 쓰는 테스트 — 휴대폰 화면을 꽉 채운다(owner 2026-11-29 네 테스트 모두 세로 그림으로 교체).
export const HERO_TALL: Partial<Record<TestSlug, boolean>> = { total: true, love: true, money: true, career: true };

export const HERO_ROTATE: Partial<Record<TestSlug, string[]>> = {
  total: frames("total", 8),
  love: frames("love", 8),
  money: frames("money", 10),
  career: frames("career", 8),
};
