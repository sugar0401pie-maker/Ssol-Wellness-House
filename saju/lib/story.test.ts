import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { HERO_ROTATE, STORY_ART } from "./story.ts";

// 첫 화면·로그인 화면 그림 목록에 적힌 파일이 public/에 실제로 있는지(없으면 빈 그림이 돌아간다)
test("첫 화면 그림 파일이 모두 있다", () => {
  for (const [slug, list] of Object.entries(HERO_ROTATE)) {
    assert.ok(list && list.length > 0, slug);
    for (const src of list) assert.ok(existsSync(`public${src}`), src);
  }
  for (const list of Object.values(STORY_ART)) for (const src of list) assert.ok(existsSync(`public${src}`), src);
});

test("네 테스트 모두 돌아가는 그림이 있다", () => {
  assert.deepEqual(Object.keys(HERO_ROTATE).sort(), ["career", "love", "money", "total"]);
});
