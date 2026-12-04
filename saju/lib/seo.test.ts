import test from "node:test";
import assert from "node:assert/strict";
import { ABOUT_SAL_1_SEO, LEGAL_SEO, seoDescription, seoTitle } from "./seo.ts";

// Bing "제목·설명이 같은 페이지가 여러 개" 경고 예방(대표님 2026-12-04): 페이지마다 제목·설명이 모두 달라야 한다.
test("네 테스트·살 소개·약관의 제목과 설명이 서로 겹치지 않는다", () => {
  const slugs = ["total", "love", "career", "money"] as const;
  const titles = [...slugs.map(seoTitle), ABOUT_SAL_1_SEO.title, LEGAL_SEO.title];
  const descs = [...slugs.map(seoDescription), ABOUT_SAL_1_SEO.description, LEGAL_SEO.description];
  assert.equal(new Set(titles).size, titles.length);
  assert.equal(new Set(descs).size, descs.length);
  for (const t of titles) assert.ok(t.endsWith("쏠 사주 하우스"));
});
