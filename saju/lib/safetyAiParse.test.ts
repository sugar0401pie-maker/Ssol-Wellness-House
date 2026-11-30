import { test } from "node:test";
import assert from "node:assert/strict";
import { parseSafetyAi } from "./safetyAiParse.ts";

test("AI 안전 응답 읽기", () => {
  assert.deepEqual(parseSafetyAi('{"crisis_level":"urgent","violence":false,"fear":true}'), { crisis_level: "urgent", violence: false, fear: true });
  assert.deepEqual(parseSafetyAi('앞말 {"crisis_level":"none"} 뒷말'), { crisis_level: "none", violence: false, fear: false });
  assert.equal(parseSafetyAi('{"crisis_level":"high"}'), null);
  assert.equal(parseSafetyAi("글만"), null);
  assert.equal(parseSafetyAi(""), null);
});
