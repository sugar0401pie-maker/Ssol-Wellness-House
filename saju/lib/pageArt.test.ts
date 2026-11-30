import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { artFor, ASSIGNED_ART, EARLY_ART_COUNT } from "./pageArt.ts";

test("번호가 정해진 화면은 그 번호, 두 판 중 하나", () => {
  assert.equal(artFor("love", "welcome", () => 0.1), "/pageart/love/v1/00.webp");
  assert.equal(artFor("money", "p8b", () => 0.9), "/pageart/money/v2/07.webp");
});

test("정해지지 않은 화면은 초기안 중 하나", () => {
  assert.equal(artFor("total", "birth", () => 0), "/pageart/early/01.webp");
  assert.equal(artFor("total", "p3b", () => 0.9999), `/pageart/early/${EARLY_ART_COUNT}.webp`);
});

test("그림 파일이 모두 있다", () => {
  for (const slug of ["total", "love", "money", "career"] as const)
    for (const v of ["v1", "v2"])
      for (const n of new Set(Object.values(ASSIGNED_ART))) assert.ok(existsSync(`public/pageart/${slug}/${v}/${n}.webp`), `${slug}/${v}/${n}`);
  for (let k = 1; k <= EARLY_ART_COUNT; k++) assert.ok(existsSync(`public/pageart/early/${String(k).padStart(2, "0")}.webp`));
});

test("살 소개 3장 그림은 장끼리 겹치지 않는다", async () => {
  const { aboutSalArt } = await import("./pageArt.ts");
  const sets = [1, 2, 3].map((p) => new Set([0, 0.2, 0.5, 0.8, 0.999].map((r) => aboutSalArt(p, () => r))));
  for (let a = 0; a < 3; a++) for (let b = a + 1; b < 3; b++) for (const x of sets[a]) assert.ok(!sets[b].has(x), x);
});

test("결과 2쪽과 3쪽은 같은 결과에서 서로 다른 그림", () => {
  for (const id of ["6e88eb92-9229-4a37-8726-9e69ee23611e", "c03104b1-ada2-49e7-bf22-77ae5d9cfb53", "a", "b", "zz"]) {
    const a = artFor("total", "p2", Math.random, id), b = artFor("total", "p3", Math.random, id);
    assert.notEqual(a, b, id);
    assert.equal(a, artFor("total", "p2", Math.random, id)); // 다시 열어도 같음
  }
});
