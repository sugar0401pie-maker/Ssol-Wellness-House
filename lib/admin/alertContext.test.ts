import { test } from "node:test";
import assert from "node:assert/strict";
import { alertSegments, type CtxMessage } from "./alertContext.ts";

const m = (i: number, route: string | null = "wellness", role = i % 2 ? "assistant" : "user"): CtxMessage => ({ role, route, reflection_signal_id: null, content: `m${i}`, created_at: `2026-12-01T00:${String(i).padStart(2, "0")}:00Z` });

test("경고 메시지 앞뒤만 보여 주고 겹치면 합친다", () => {
  const msgs = Array.from({ length: 30 }, (_, i) => m(i));
  msgs[10] = m(10, "crisis");
  msgs[13] = m(13, "crisis");
  msgs[25] = { ...m(25), reflection_signal_id: "sw-safe:safety:listen" };
  const r = alertSegments(msgs, 2);
  assert.equal(r.whole, false);
  assert.deepEqual(r.segments.map((s) => [s.from, s.to]), [[8, 15], [23, 27]]);
  assert.equal(r.segments[0].items.find((x) => x.idx === 10)?.level, "urgent");
  assert.equal(r.segments[1].items.find((x) => x.idx === 25)?.level, "watch");
});

test("메시지 단위 표시가 없으면(세션 상태 경고) 대화 끝부분 최대 30개", () => {
  const r = alertSegments(Array.from({ length: 40 }, (_, i) => m(i)));
  assert.equal(r.whole, true);
  assert.deepEqual(r.segments.map((s) => [s.from, s.to]), [[10, 39]]);
});

test("명시적 표현이 아니었던(AI 분류 단독) 위기 안내는 WATCH로 표시", () => {
  const r = alertSegments([{ ...m(0, "crisis"), explicit: false }, m(1)]);
  assert.equal(r.segments[0].items[0].level, "watch");
});
