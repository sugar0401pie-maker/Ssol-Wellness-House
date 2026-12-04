import test from "node:test";
import assert from "node:assert/strict";
import { postExcerpt, postMetaDescription, postMetaTitle, postSubject } from "./postMeta.ts";

test("주제: 소주제(사주·별자리·타로) 먼저, 아니면 말머리, 연애 셋은 연애, 없으면 일상", () => {
  assert.equal(postSubject("tarot", "daily"), "타로");
  assert.equal(postSubject("godsaeng", "people"), "인간관계");
  assert.equal(postSubject(null, "dating"), "연애");
  assert.equal(postSubject(null, "breakup"), "연애");
  assert.equal(postSubject(null, "job-exam"), "취업·시험");
  assert.equal(postSubject(null, null), "일상");
  assert.equal(postSubject("dopamine", null), "일상");
});

test("제목 끝은 쏠마을 커뮤니티 - 쏘웰라 AI", () => {
  assert.equal(postMetaTitle(" 첫 글 써 봄 "), "첫 글 써 봄 | 쏠마을 커뮤니티 - 쏘웰라 AI");
});

test("설명: 본문 앞 90자 이내 + 주제 문장, 공지는 공지 문장", () => {
  assert.equal(postMetaDescription({ body: "재밋군\n\n첫 글", head: null, topic: "daily", notice: false }), "재밋군 첫 글 — 쏠마을 일상고민 나눔 커뮤니티에서 일상 이야기를 익명으로 나눠요.");
  assert.equal(postMetaDescription({ body: "안내예요", head: null, topic: null, notice: true }), "안내예요 쏠마을 공지를 확인하세요.");
  const long = "가".repeat(60) + " " + "나".repeat(60);
  const ex = postExcerpt(long);
  assert.ok(ex.length <= 91 && ex.endsWith("…"));
  assert.equal(ex, "가".repeat(60) + "…");
});
