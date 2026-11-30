import { test } from "node:test";
import assert from "node:assert/strict";
import { parseProfileBirth } from "./profileBirth.ts";

test("쏘웰라 프로필 생년월일 읽기", () => {
  const now = new Date("2026-11-30");
  assert.deepEqual(parseProfileBirth("1996-04-01", now), { year: 1996, month: 4, day: 1 });
  assert.equal(parseProfileBirth("2020-01-01", now), null); // 만 14세 미만 범위
  assert.equal(parseProfileBirth("1996-02-30", now), null); // 없는 날짜
  assert.equal(parseProfileBirth(null, now), null);
  assert.equal(parseProfileBirth("", now), null);
});
