import { test } from "node:test";
import assert from "node:assert/strict";
import { CLOUD_H, CLOUD_W, layoutCloud } from "./cloud.ts";
import { STARTER_EPISODES, STARTER_GUIDES, SCORES, episodeForGuide, isPublishedOn, scoreOf, type Basis } from "./data.ts";

test("글자 구름: 4가지 기준 모두 겹치지 않고 상자 밖으로 나가지 않는다", () => {
  for (const basis of Object.keys(SCORES) as Basis[]) {
    const items = STARTER_GUIDES.map((g) => ({ key: g.slug, label: `#${g.tag}`, score: scoreOf(basis, g.tag) }));
    const pos = layoutCloud(items, CLOUD_W, CLOUD_H);
    const boxes = Object.values(pos);
    assert.equal(boxes.length, STARTER_GUIDES.length); // 9개(2026-12-04 #타로·#별자리 내림)
    for (const b of boxes) assert.ok(b.f >= 3, `${basis} 글자가 너무 작음 ${b.f}`); // 375px 화면에서 11px 이상
    for (const b of boxes) assert.ok(b.x >= 0 && b.y >= 0 && b.x + b.w <= CLOUD_W && b.y + b.h <= CLOUD_H, `${basis} 밖으로`);
    for (let i = 0; i < boxes.length; i++)
      for (let j = i + 1; j < boxes.length; j++) {
        const a = boxes[i];
        const c = boxes[j];
        assert.ok(a.x + a.w <= c.x || c.x + c.w <= a.x || a.y + a.h <= c.y || c.y + c.h <= a.y, `${basis} 겹침`);
      }
  }
});

test("점수표: 태그 모두 4가지 기준에 1~5점", () => {
  for (const basis of Object.keys(SCORES) as Basis[]) for (const g of STARTER_GUIDES) assert.ok(SCORES[basis][g.tag] >= 1 && SCORES[basis][g.tag] <= 5, `${basis} ${g.tag}`);
});

test("고민우체국 예약 게시: 날짜가 온 회차만 — 6화 11/26부터 5일 간격(대표님 2026-11-26)", () => {
  const shown = (d: string) => STARTER_EPISODES.filter((e) => isPublishedOn(e, d)).map((e) => e.n);
  assert.deepEqual(shown("2026-11-25"), [1, 2, 3, 4, 5]);
  assert.deepEqual(shown("2026-11-26"), [1, 2, 3, 4, 5, 6]);
  assert.deepEqual(shown("2026-11-30"), [1, 2, 3, 4, 5, 6]);
  assert.deepEqual(shown("2026-12-01"), [1, 2, 3, 4, 5, 6, 7]);
  assert.deepEqual(shown("2026-12-10"), [1, 2, 3, 4, 5, 6, 7, 8]);
  assert.deepEqual(shown("2026-12-16"), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  // 11~19화(고민 가이드 9편, 2026-12-04): 10화 다음 5일 간격, 대화 캡처 그림 없이 글만
  assert.deepEqual(shown("2026-12-20").at(-1), 10);
  assert.deepEqual(shown("2026-12-21").at(-1), 11);
  assert.deepEqual(STARTER_EPISODES.filter((e) => e.n >= 11).map((e) => e.publishAt), ["2026-12-21", "2026-12-26", "2026-12-31", "2027-01-05", "2027-01-10", "2027-01-15", "2027-01-20", "2027-01-25", "2027-01-30"]);
  assert.deepEqual(shown("2027-01-30").at(-1), 19);
  for (const e of STARTER_EPISODES) {
    if (e.n <= 10) assert.ok(e.images && e.images.length >= 2 && e.body && e.body.length > 500, `${e.n}화`);
    else assert.ok(!e.images?.length && e.body && e.body.length > 500 && !/타로|별자리/.test(e.body + e.title), `${e.n}화`);
  }
});

test("#타로·#별자리 고민 가이드는 내렸고, 나머지 가이드는 고민우체국 회차로 이어진다(2026-12-04)", () => {
  assert.ok(!STARTER_GUIDES.some((g) => g.tag === "타로" || g.tag === "별자리"));
  for (const g of STARTER_GUIDES) assert.ok(g.episode && STARTER_EPISODES.some((e) => e.n === g.episode), g.slug);
  assert.equal(episodeForGuide("reunion-possibility", "2026-12-20"), null);
  assert.equal(episodeForGuide("reunion-possibility", "2026-12-21"), 11);
  assert.equal(episodeForGuide("can-i-trust-tarot", "2027-12-31"), null);
});
