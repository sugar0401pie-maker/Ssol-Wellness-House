import { test } from "node:test";
import assert from "node:assert/strict";
import { HOME_CRAWLER_INTRO, OG_DESCRIPTION, OG_TITLE, SITE_DESCRIPTION, SITE_TITLE, homeJsonLd, orgJsonLd } from "./siteCopy.ts";
import { currentPrice, isPromoActive } from "../billing/pricing.ts";
import * as C from "../about/content.ts";
import { TEST_PAGES } from "../about/testPages.ts";

// 사업자 표시("대표 김준석")와 개인정보 보호책임자는 법정 표시라 SiteFooter·/legal에 남는다 — 여기서는 소개 글만 본다.
const TEAM_NAMES = /김준석|곽혜진|오세민|오유주/;

test("검색 제목·설명과 링크 미리보기 문구는 대표님이 2026-11-30에 정한 것 그대로", () => {
  assert.equal(SITE_TITLE, "프로 갓생러들의 비밀, 쏘웰라 AI");
  assert.match(SITE_DESCRIPTION, /^쏠 웰니스 하우스가 만든 AI 심리상담\./);
  assert.match(SITE_DESCRIPTION, /만 14세 이상\.$/);
  assert.equal(OG_TITLE, SITE_TITLE);
  assert.equal(OG_DESCRIPTION, SITE_DESCRIPTION);
});

test("설명의 가격은 실제 3개월권 월 환산 가격과 같다", () => {
  assert.ok(isPromoActive(new Date()));
  const q = currentPrice("quarterly", new Date());
  assert.ok(q !== null);
  assert.ok(SITE_DESCRIPTION.includes(`월 ${Math.round(q / 3).toLocaleString("ko-KR")}원`));
});

test("소개 글(쏘웰라 /about · 테스트 소개 · 크롤러용 홈 소개)에 팀원 이름이 없다 — 직함과 자격만", () => {
  assert.doesNotMatch(JSON.stringify(C), TEAM_NAMES);
  assert.doesNotMatch(JSON.stringify(TEST_PAGES), TEAM_NAMES);
  assert.doesNotMatch(HOME_CRAWLER_INTRO.join(" "), TEAM_NAMES);
  assert.ok(C.MAKERS.every((m) => m.items.length === 1 && m.items[0][0] === "자격"));
});

test("크롤러용 홈 소개는 /about에 이미 있는 문장만 쓴다", () => {
  assert.equal(HOME_CRAWLER_INTRO[0], C.ABOUT_INTRO);
  assert.match(HOME_CRAWLER_INTRO[1], /자격을 가진 대표와 산업심리상담사 1급 자격을 가진 CSO가/);
});

test("홈 구조화 데이터: 설명은 검색 설명과 같고, 날짜·가격은 넣지 않는다", () => {
  const ld = homeJsonLd();
  assert.equal(ld.description, SITE_DESCRIPTION);
  const s = JSON.stringify(ld);
  assert.doesNotMatch(s, /offers|price|date|\d{4}[-.]\d{2}/i);
  assert.doesNotThrow(() => JSON.parse(s));
});

test("브랜드 구조화 데이터: 이름 쏘웰라 AI, 다른 이름 Ssowella AI, sameAs X·앱 주소, 운영사와 연결(12-02)", () => {
  const app = homeJsonLd();
  const org = orgJsonLd();
  assert.equal(app["@type"], "SoftwareApplication");
  assert.equal(app.name, "쏘웰라 AI");
  assert.ok(app.alternateName.includes("Ssowella AI"));
  assert.deepEqual(app.sameAs, ["https://x.com/ssowella_ai", "https://app.ssolwellnesshouse.com"]);
  assert.equal(org["@type"], "Organization");
  assert.equal(app.publisher["@id"], org["@id"]);
});
