import { test } from "node:test";
import assert from "node:assert/strict";
import { memberStats } from "./memberStats.ts";

// 2026-12-03 15:00 KST = 06:00Z
const now = Date.parse("2026-12-03T06:00:00Z");

test("기간별 글·댓글 수와 활동한 사람 수(같은 사람은 한 번)", () => {
  const posts = [
    { author_id: "a", created_at: "2026-12-03T01:00:00Z" }, // 오늘 10시 KST
    { author_id: "b", created_at: "2026-11-20T01:00:00Z" }, // 30일 안
  ];
  const comments = [
    { author_id: "a", created_at: "2026-12-02T16:00:00Z" }, // 오늘 01시 KST
    { author_id: "c", created_at: "2026-12-02T14:00:00Z" }, // 어제 23시 KST
    { author_id: "a", created_at: "2026-10-01T00:00:00Z" }, // 오래전
  ];
  const s = memberStats(posts, comments, now);
  assert.deepEqual(s.today, { posts: 1, comments: 1, people: 1 });
  assert.deepEqual(s.d7, { posts: 1, comments: 2, people: 2 });
  assert.deepEqual(s.d30, { posts: 2, comments: 2, people: 3 });
  assert.deepEqual(s.all, { posts: 2, comments: 3, people: 3 });
});

test("예약(미래) 글은 세지 않고, 작성자 없는 줄은 사람 수에서 뺀다", () => {
  const s = memberStats([{ author_id: null, created_at: "2026-12-03T05:00:00Z" }], [{ author_id: "x", created_at: "2026-12-04T00:00:00Z" }], now);
  assert.deepEqual(s.today, { posts: 1, comments: 0, people: 0 });
});
