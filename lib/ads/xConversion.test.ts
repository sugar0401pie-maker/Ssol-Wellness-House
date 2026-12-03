import { test } from "node:test";
import assert from "node:assert/strict";
import { buildConversionBody, isValidConversionId, isValidTwclid, parseTwclidCookie, sourceUrl, X_EVENTS } from "./xConversion.ts";

test("클릭 번호 확인과 쿠키 읽기", () => {
  assert.equal(isValidTwclid("abc123_DEF-xyz"), true);
  assert.equal(isValidTwclid("a b"), false);
  assert.equal(isValidTwclid("<script>"), false);
  assert.equal(parseTwclidCookie(encodeURIComponent(JSON.stringify({ twclid: "abcdefgh123", createdAt: 1 }))), "abcdefgh123");
  assert.equal(parseTwclidCookie("abcdefgh123"), "abcdefgh123");
  assert.equal(parseTwclidCookie(JSON.stringify({ twclid: "bad value!" })), null);
  assert.equal(parseTwclidCookie(null), null);
  assert.equal(isValidConversionId("land-12345678"), true);
  assert.equal(isValidConversionId("x y"), false);
});

test("화면 주소는 경로만 — 물음표 뒤 값은 빼고 다른 사이트 주소는 받지 않는다", () => {
  assert.equal(sourceUrl("https://app.example.org/", "/?twclid=abc&x=1"), "https://app.example.org/");
  assert.equal(sourceUrl("https://app.example.org", "/pricing#a"), "https://app.example.org/pricing");
  assert.equal(sourceUrl("https://app.example.org", "//evil.test/a"), undefined);
  assert.equal(sourceUrl("https://app.example.org", "https://evil.test"), undefined);
});

test("보내는 내용은 클릭 번호만 — 이메일·전화·IP 없음, 구매만 금액", () => {
  const t = new Date("2026-12-03T06:00:00Z");
  const land = buildConversionBody({ kind: "landing", twclid: "abcdefgh123", conversionId: "land-123456", time: t, url: "https://a.test/" });
  assert.deepEqual(land, { conversions: [{ conversion_time: "2026-12-03T06:00:00.000Z", event_id: X_EVENTS.landing, conversion_id: "land-123456", identifiers: [{ twclid: "abcdefgh123" }], event_source_url: "https://a.test/" }] });
  const buy = buildConversionBody({ kind: "purchase", twclid: "abcdefgh123", conversionId: "order-1234", time: t, value: 8700 });
  const c = buy.conversions[0] as Record<string, unknown>;
  assert.equal(c.event_id, X_EVENTS.purchase);
  assert.equal(c.value, "8700");
  assert.equal(c.price_currency, "KRW");
  assert.deepEqual(Object.keys((c.identifiers as object[])[0]), ["twclid"]);
});
