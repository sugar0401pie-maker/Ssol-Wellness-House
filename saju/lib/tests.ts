// 사주 4종 — 주소에 쓰는 영어 이름(slug)과 엔진이 쓰는 한국어 이름(test_type)을 한곳에서 잇는다.
// 주소(owner 2026-11-28): 종합사주는 saju.ssolwellnesshouse.com/ 바로 아래(/welcome, /birth …),
// 나머지는 /love · /career · /money 아래(/love/welcome …). 모든 화면에 개별 링크(2026-11-27 hard rule).
// 안에서는 여전히 app/[type]/… 하나로 그리고, /welcome 같은 종합사주 주소는 next.config.ts가 /total/…로 이어 준다.

export const TEST_SLUGS = ["love", "career", "money", "total"] as const;
export type TestSlug = (typeof TEST_SLUGS)[number];
export type TestName = "연애운" | "직장운" | "재물운" | "종합사주";

const NAME_OF: Record<TestSlug, TestName> = {
  love: "연애운",
  career: "직장운",
  money: "재물운",
  total: "종합사주",
};

// 피드 그림 묶음(06_디자인/피드/manifest.json의 키)
export const FEED_GROUP: Record<TestSlug, string> = {
  love: "love",
  career: "career",
  money: "money",
  total: "general",
};

// 다른 테스트 배너(06_화면시안/배너)
export const BANNER_FILE: Record<TestSlug, string> = {
  love: "/banner/saju-ko-love.webp",
  career: "/banner/saju-ko-career.webp",
  money: "/banner/saju-ko-money.webp",
  total: "/banner/saju-ko-general.webp",
};

// 카카오톡 공유 그림(대표님 2026-12-02): 테스트마다 정해진 배너 한 장(1200×600, 카카오 권장 2:1). 링크 미리보기(og:image)에도 같은 그림.
export const KAKAO_SHARE_FILE: Record<TestSlug, string> = {
  total: "/kakao/kakao-total.jpg",
  love: "/kakao/kakao-love.jpg",
  career: "/kakao/kakao-career.jpg",
  money: "/kakao/kakao-money.jpg",
};
export const KAKAO_SHARE_SIZE = { width: 1200, height: 600 } as const;

export function isTestSlug(v: string): v is TestSlug {
  return (TEST_SLUGS as readonly string[]).includes(v);
}

export function testName(slug: TestSlug): TestName {
  return NAME_OF[slug];
}

export function slugOf(name: string): TestSlug | null {
  const hit = (Object.entries(NAME_OF) as [TestSlug, TestName][]).find(([, n]) => n === name);
  return hit ? hit[0] : null;
}

/** 화면 주소. step 없이 부르면 그 테스트의 첫 화면. 종합사주(total)는 / 바로 아래. */
export function flowPath(slug: TestSlug, step = ""): string {
  const tail = step.replace(/^\/+/, "");
  if (slug === "total") return tail ? `/${tail}` : "/";
  return tail ? `/${slug}/${tail}` : `/${slug}`;
}

/** 화면 주소 → 어느 테스트인지(/love/… → love, 그 밖은 종합사주). 로그인 화면 그림 고르기용. */
export function slugFromPath(path: string): TestSlug {
  const first = path.split(/[/?#]/)[1] ?? "";
  return first === "love" || first === "career" || first === "money" ? first : "total";
}
