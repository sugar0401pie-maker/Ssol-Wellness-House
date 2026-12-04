import test from "node:test";
import assert from "node:assert/strict";
import { classifySource, isBotUa, isTrackedPath, kstDay, pageGroup } from "./source.ts";

test("유입 경로: 광고 번호·UTM이 리퍼러보다 먼저", () => {
  assert.deepEqual(classifySource({ clid: "google", referrer: "https://www.google.com/" }), { kind: "ad", label: "구글 광고", host: null });
  assert.equal(classifySource({ utmSource: "instagram", utmMedium: "paid_social" }).label, "광고 · 인스타그램");
  assert.equal(classifySource({ utmSource: "kakao" }).kind, "kakao");
  assert.equal(classifySource({ utmSource: "newsletter" }).label, "newsletter");
});

test("유입 경로: 리퍼러 호스트", () => {
  assert.equal(classifySource({ referrer: "https://www.google.co.kr/" }).label, "구글 검색");
  assert.equal(classifySource({ referrer: "https://m.search.naver.com/search.naver?query=x" }).label, "네이버 검색");
  assert.equal(classifySource({ referrer: "https://blog.naver.com/abc" }).kind, "naver");
  assert.equal(classifySource({ referrer: "https://saju.ssolwellnesshouse.com/love" }).label, "쏠 사주 하우스");
  assert.equal(classifySource({ referrer: "https://app.ssolwellnesshouse.com/community" }).kind, "internal");
  assert.equal(classifySource({ referrer: "https://t.co/abc" }).kind, "x");
  assert.equal(classifySource({ referrer: "https://l.instagram.com/" }).kind, "instagram");
  assert.equal(classifySource({ referrer: "https://www.example.org/x" }).label, "example.org");
});

test("유입 경로: 리퍼러가 없으면 앱 안 브라우저, 그것도 아니면 직접", () => {
  assert.equal(classifySource({ ua: "Mozilla/5.0 ... KAKAOTALK 10.4.5" }).label, "카카오톡");
  assert.equal(classifySource({ ua: "Mozilla/5.0 ... Instagram 300.0" }).kind, "instagram");
  assert.equal(classifySource({ ua: "Mozilla/5.0 Safari" }).kind, "direct");
});

test("페이지 묶음·추적 제외·로봇·한국 날짜", () => {
  assert.equal(pageGroup("/"), "첫 화면");
  assert.equal(pageGroup("/community"), "쏠마을 목록");
  assert.equal(pageGroup("/community/12"), "쏠마을 글");
  assert.equal(pageGroup("/community/write"), "쏠마을(검색·글쓰기)");
  assert.equal(pageGroup("/board/post/3"), "고민 타파");
  assert.equal(pageGroup("/chat/abc"), "채팅");
  assert.equal(pageGroup("/whatever"), "기타");
  assert.ok(!isTrackedPath("/admin/community") && !isTrackedPath("/api/x") && isTrackedPath("/community"));
  assert.ok(isBotUa("Mozilla/5.0 (compatible; bingbot/2.0)") && isBotUa("") && !isBotUa("Mozilla/5.0 (iPhone) Safari"));
  assert.equal(kstDay(new Date("2026-12-04T15:30:00Z")), "2026-12-05");
});
