import { test } from "node:test";
import assert from "node:assert/strict";
import { flowPath } from "./tests.ts";

test("종합사주는 / 바로 아래, 나머지는 /{slug} 아래", () => {
  assert.equal(flowPath("total"), "/");
  assert.equal(flowPath("total", "welcome"), "/welcome");
  assert.equal(flowPath("total", "birth/confirm"), "/birth/confirm");
  assert.equal(flowPath("love"), "/love");
  assert.equal(flowPath("love", "worry"), "/love/worry");
  assert.equal(flowPath("money", "/calc"), "/money/calc");
});

test("주소에서 테스트 알아내기", async () => {
  const { slugFromPath } = await import("./tests.ts");
  assert.equal(slugFromPath("/love/welcome"), "love");
  assert.equal(slugFromPath("/money"), "money");
  assert.equal(slugFromPath("/welcome"), "total");
  assert.equal(slugFromPath("/"), "total");
});
