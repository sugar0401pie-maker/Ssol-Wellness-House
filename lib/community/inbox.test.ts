import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { findUnanswered, pingText, shouldPing, INBOX_PING_GAP_MS, type InboxComment, type InboxPost } from "./inbox.ts";

const now = Date.parse("2026-12-02T09:00:00Z");
const post = (id: string, over: Partial<InboxPost> = {}): InboxPost => ({ id, n: 1, title: "t", body: "b", created_at: "2026-12-02T08:00:00Z", status: "public", is_notice: false, reply_skipped_at: null, ...over });
const cmt = (id: string, over: Partial<InboxComment> = {}): InboxComment => ({ id, post_id: "P", parent_id: null, body: "c", created_at: "2026-12-02T08:10:00Z", status: "public", reply_skipped_at: null, ...over });

describe("답 안 한 글·댓글(대표님 12-02)", () => {
  test("운영진·AI 댓글이 없는 회원 글만", () => {
    const r = findUnanswered({ memberPosts: [post("A"), post("B")], memberComments: [], answers: [{ post_id: "B", parent_id: null, created_at: "2026-12-02T08:30:00Z" }], nowMs: now });
    assert.deepEqual(r.posts.map((p) => p.id), ["A"]);
  });
  test("예약 전·비공개·넘긴 글·공지는 빼기", () => {
    const r = findUnanswered({ memberPosts: [post("F", { created_at: "2026-12-02T10:00:00Z" }), post("H", { status: "held" }), post("S", { reply_skipped_at: "2026-12-02T08:20:00Z" }), post("N", { is_notice: true })], memberComments: [], answers: [], nowMs: now });
    assert.equal(r.posts.length, 0);
  });
  test("댓글은 그 줄에 뒤에 단 운영진·AI 답글이 있어야 답한 것", () => {
    const answers = [
      { post_id: "P", parent_id: "C1", created_at: "2026-12-02T08:20:00Z" }, // C1에 답함
      { post_id: "P", parent_id: "C2", created_at: "2026-12-02T08:05:00Z" }, // C2보다 먼저 단 답글 → 답 안 한 것
      { post_id: "P", parent_id: null, created_at: "2026-12-02T08:40:00Z" }, // 줄과 상관없는 새 댓글
    ];
    const r = findUnanswered({ memberPosts: [], memberComments: [cmt("C1"), cmt("C2"), cmt("C3")], answers, nowMs: now });
    assert.deepEqual(r.comments.map((c) => c.id).sort(), ["C2", "C3"]);
  });
  test("답글(대댓글)은 맨 위 댓글 줄 기준", () => {
    const r = findUnanswered({ memberPosts: [], memberComments: [cmt("R", { parent_id: "TOP", created_at: "2026-12-02T08:15:00Z" })], answers: [{ post_id: "P", parent_id: "TOP", created_at: "2026-12-02T08:50:00Z" }], nowMs: now });
    assert.equal(r.comments.length, 0);
  });
  test("슬랙은 1시간에 한 번까지, 본문 없이 개수만", () => {
    assert.equal(shouldPing(null, now), true);
    assert.equal(shouldPing(new Date(now - INBOX_PING_GAP_MS + 1000).toISOString(), now), false);
    assert.equal(shouldPing(new Date(now - INBOX_PING_GAP_MS).toISOString(), now), true);
    assert.equal(pingText(2, 5, "https://x"), "[쏠마을] 답을 기다리는 글 2개 · 댓글 5개가 있어요.\nhttps://x");
  });
});
