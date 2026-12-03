import { test } from "node:test";
import assert from "node:assert/strict";
import { cleanProps, isEventName, lenBucket, loginMethod, referrerKind } from "./spec.ts";

test("이벤트 이름: 표에 있는 것만", () => {
  assert.equal(isEventName("result_page_view"), true);
  assert.equal(isEventName("birthday"), false);
  assert.equal(isEventName("toString"), false);
});

test("남기면 안 되는 값은 버린다(표에 없는 칸 · 모양이 틀린 값)", () => {
  const p = cleanProps("worry_submit", { len_bucket: "21-40", skipped: false, example_variant: "A", text: "고민 원문", nickname: "하늘" });
  assert.deepEqual(p, { len_bucket: "21-40", skipped: false, example_variant: "A" });
  assert.deepEqual(cleanProps("birth_submit", { has_hour: true, year: 1996, hour: 10 }), { has_hour: true });
  assert.deepEqual(cleanProps("share_click", { page_key: "p3b", channel: "fax" }), { page_key: "p3b" });
  assert.deepEqual(cleanProps("result_page_view", { page_key: "p1<script>", sub: "CR-MIND", answer_type: "시기형", page_no: 3 }), { sub: "CR-MIND", answer_type: "시기형", page_no: 3 });
  assert.deepEqual(cleanProps("login_view", null), {});
});

test("고민 글은 글자 수 구간으로만(공백 제외)", () => {
  assert.equal(lenBucket(""), "0");
  assert.equal(lenBucket("   "), "0");
  assert.equal(lenBucket("가".repeat(20)), "1-20");
  assert.equal(lenBucket("가 ".repeat(21)), "21-40");
  assert.equal(lenBucket("가".repeat(100)), "41-100");
  assert.equal(lenBucket("가".repeat(101)), "101+");
});

test("들어온 곳은 큰 이름만, 같은 사이트는 빈 값", () => {
  assert.equal(referrerKind("https://l.instagram.com/?u=abc", "saju.ssolwellnesshouse.com"), "instagram");
  assert.equal(referrerKind("https://search.naver.com/search?q=사주", "saju.ssolwellnesshouse.com"), "naver");
  assert.equal(referrerKind("https://saju.ssolwellnesshouse.com/love", "saju.ssolwellnesshouse.com"), "");
  assert.equal(referrerKind("", "x"), "");
  assert.equal(referrerKind("not a url", "x"), "other");
});

test("로그인 수단", () => {
  assert.equal(loginMethod("kakao"), "kakao");
  assert.equal(loginMethod("custom:naver"), "naver");
  assert.equal(loginMethod("email"), "email");
  assert.equal(loginMethod(null), "none");
});
