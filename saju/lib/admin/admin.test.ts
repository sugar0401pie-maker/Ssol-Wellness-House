import { test } from "node:test";
import assert from "node:assert/strict";
import { isAdminEmail, ADMIN_EMAILS } from "./access.ts";
import { checkAdminPassword } from "./password.ts";
import { buildFunnel, recentDays, resultCounts, isRealPayment } from "./funnel.ts";
import { kstDayBounds, kstStamp, kstToday } from "./kstDay.ts";
import { buildXlsx } from "./xlsx.ts";
import { EXPORT_HEADER, exportRow, providerLabel, utmResultCounts, utmSummaryRows } from "./exportRows.ts";
import { storedUtm, utmFromSearch } from "./utm.ts";

test("관리자 이메일: 쏠 타로와 같은 두 계정만", () => {
  assert.deepEqual([...ADMIN_EMAILS], ["seotaiji0124@naver.com", "sneaker112@naver.com"]);
  assert.equal(isAdminEmail(" SeoTaiji0124@Naver.com "), true);
  assert.equal(isAdminEmail("sugar0401pie@gmail.com"), false);
  assert.equal(isAdminEmail("seotaiji0124@naver.com.evil.com"), false);
  assert.equal(isAdminEmail(null), false);
});

test("입장 암호: 틀리거나 비거나 이상한 값이면 거절", () => {
  assert.equal(checkAdminPassword("틀린 암호"), false);
  assert.equal(checkAdminPassword(""), false);
  assert.equal(checkAdminPassword(null), false);
  assert.equal(checkAdminPassword("x".repeat(500)), false);
});

test("한국 시간 날짜", () => {
  assert.equal(kstToday(new Date("2026-12-02T15:30:00Z")), "2026-12-03");
  assert.deepEqual(kstDayBounds("2026-12-03"), { start: "2026-12-02T15:00:00.000Z", end: "2026-12-03T15:00:00.000Z" });
  assert.equal(kstStamp("2026-12-02T15:05:00Z"), "2026-12-03 00:05");
});

const R = (test_type: string, created_at: string, paid_at: string | null = null, order_id: string | null = null) => ({ test_type, created_at, paid_at, order_id });

test("결과·결제 숫자: 만든 날·결제한 날(한국 시간), 마스터 무료 열람은 결제 아님", () => {
  const rows = resultCounts([
    R("연애운", "2026-12-02T15:10:00Z", "2026-12-02T16:00:00Z", "ord1"), // 한국 12-03 결과·결제
    R("연애운", "2026-12-02T14:50:00Z"), // 한국 12-02 결과
    R("종합사주", "2026-12-03T01:00:00Z", "2026-12-03T01:00:00Z", null), // 마스터: 결과만
    R("모르는테스트", "2026-12-03T01:00:00Z"),
  ]);
  const get = (day: string, test: string, metric: string) => rows.find((r) => r.day === day && r.test === test && r.metric === metric)?.value ?? 0;
  assert.equal(get("2026-12-03", "love", "result"), 1);
  assert.equal(get("2026-12-03", "love", "paid"), 1);
  assert.equal(get("2026-12-02", "love", "result"), 1);
  assert.equal(get("2026-12-03", "total", "result"), 1);
  assert.equal(get("2026-12-03", "total", "paid"), 0);
  assert.equal(isRealPayment(R("연애운", "x", "y", null)), false);
});

test("단계 표: 테스트별·전체, 전 단계 대비 %", () => {
  const rows = [
    { day: "2026-12-03", test: "love", metric: "visit", value: 10 },
    { day: "2026-12-03", test: "love", metric: "started", value: 5 },
    { day: "2026-12-03", test: "love", metric: "result", value: 4 },
    { day: "2026-12-03", test: "love", metric: "paid", value: 1 },
    { day: "2026-12-03", test: "money", metric: "visit", value: 10 },
    { day: "2026-12-02", test: "love", metric: "result", value: 2 },
  ];
  const love = buildFunnel(rows, "2026-12-03", "love");
  assert.deepEqual(love.map((r) => r.day), [10, 5, 4, 1]);
  assert.deepEqual(love.map((r) => r.dayRate), [null, 50, 80, 25]);
  assert.equal(love[2].total, 6);
  assert.equal(buildFunnel(rows, "2026-12-03")[0].day, 20);
  const recent = recentDays(rows, "2026-12-03", ["2026-12-02", "2026-12-03", "2026-12-04"], "love");
  assert.deepEqual(recent.map((r) => r.day), ["2026-12-02", "2026-12-03"]);
  assert.equal(recent[0].values.result, 2);
  assert.equal(recent[1].values.safety, 0);
});

test("엑셀 한 줄: 생년월일·시간·지역·성별, 결제 구분, utm", () => {
  const base = {
    id: "id1", created_at: "2026-12-02T15:10:00Z", test_type: "연애운", nickname: "해달", worry_text: "=1+1", safety_level: "watch",
    paid_at: "2026-12-02T16:00:00Z", order_id: "ord1", paid_amount: 990, user_id: "u1",
    utm: { source: "meta", medium: "paid", campaign: "c1", content: "v1", term: "" },
    birth: { calendar: "음력", year: 1990, month: 5, day: 3, timeKnown: true, hour: 9, minute: 5, timeSlot: null, region: "부산", gender: "여성" },
    input: null,
  };
  const row = exportRow(base, { email: "a@b.com", provider: "kakao", providers: null, phone: "010-1234-5678" });
  const at = (h: string) => row[EXPORT_HEADER.indexOf(h)];
  assert.equal(row.length, EXPORT_HEADER.length);
  assert.equal(at("만든 시각(한국)"), "2026-12-03 00:10");
  assert.equal(at("테스트"), "연애운");
  assert.equal(at("로그인 수단"), "카카오");
  assert.equal(at("연락처"), "010-1234-5678");
  assert.equal(at("안전 단계"), "주의");
  assert.equal(at("양력/음력"), "음력");
  assert.equal(at("생년월일"), "1990-05-03");
  assert.equal(at("태어난 시간"), "09:05");
  assert.equal(at("태어난 곳"), "부산");
  assert.equal(at("결제"), "결제");
  assert.equal(at("결제 금액(원)"), 990);
  assert.equal(at("utm_campaign"), "c1");
  const master = exportRow({ ...base, order_id: null, utm: null, birth: { ...base.birth, timeKnown: false, timeSlot: "오전(6~12시)" } }, null);
  assert.equal(master[EXPORT_HEADER.indexOf("결제")], "무료 열람");
  assert.equal(master[EXPORT_HEADER.indexOf("결제 금액(원)")], "");
  assert.equal(master[EXPORT_HEADER.indexOf("태어난 시간")], "오전(6~12시)");
  assert.equal(master[EXPORT_HEADER.indexOf("utm_source")], "");
  assert.equal(at("고민 세부"), "");
  const filled = exportRow({ ...base, sub: "WK-QUIT", sub0: "WK-REST", sub_fill: "judge" }, null);
  assert.equal(filled[EXPORT_HEADER.indexOf("고민 세부")], "WK-REST"); // 원래 세부를 남긴다
  assert.equal(filled[EXPORT_HEADER.indexOf("세부 채운 방법")], "judge");
  assert.equal(providerLabel(null, null), "로그인 안 함");
});

test("광고 소재별 집계: 방문·시작 + 결과·결제(건수·금액)", () => {
  const res = utmResultCounts([
    { test_type: "재물운", created_at: "2026-12-03T01:00:00Z", paid_at: "2026-12-03T02:00:00Z", order_id: "o", paid_amount: 990, utm: { source: "meta", campaign: "c", content: "v" } },
    { test_type: "재물운", created_at: "2026-12-03T01:00:00Z", paid_at: null, order_id: null, paid_amount: null, utm: null },
  ]);
  const rows = utmSummaryRows([...res, { day: "2026-12-03", test: "money", source: "meta", campaign: "c", content: "v", metric: "visit", value: 7 }]);
  assert.deepEqual(rows, [["2026-12-03", "재물운", "meta", "c", "v", 7, 0, 1, 1, 990]]);
});

test("utm: 주소에서 읽기, 30일 지나면 버림", () => {
  assert.equal(utmFromSearch("?utm_source=meta&utm_campaign=c")?.campaign, "c");
  assert.equal(utmFromSearch("?x=1"), null);
  const now = Date.now();
  assert.equal(storedUtm(JSON.stringify({ utm: { source: "m" }, at: now - 31 * 864e5 }), now), null);
  assert.equal(storedUtm(JSON.stringify({ utm: { source: "m" }, at: now - 864e5 }), now)?.source, "m");
});

test("엑셀 파일: zip(PK)로 시작, 수식이 아닌 글자 칸", () => {
  const f = buildXlsx("시트", ["a"], [["=1+1"]]);
  assert.equal(String.fromCharCode(f[0], f[1]), "PK");
});

test("이벤트 → 방문 단위 한 줄", async () => {
  const { sessionRows, SESSION_HEADER } = await import("./eventSessions.ts");
  const ev = (name: string, ts: string, extra: Record<string, unknown> = {}) => ({ name, ts, session_id: "abcdefgh-1234", test: "love", user_id: null, login_method: "none", paid: null, props: {}, utm: null, ...extra });
  const rows = sessionRows(
    [
      ev("landing_view", "2026-12-03T01:00:00Z", { props: { referrer: "instagram" }, utm: { source: "ig", medium: "paid", campaign: "c1", content: "v1" } }),
      ev("result_page_view", "2026-12-03T01:05:00Z", { props: { page_key: "p1" } }),
      ev("result_page_view", "2026-12-03T01:06:00Z", { props: { page_key: "p2", sub: "LOVE-GEN", sub_fill: "sub_from_test" } }),
      ev("paywall_view", "2026-12-03T01:07:00Z", { props: { page_key: "p3b" } }),
      ev("share_click", "2026-12-03T01:08:00Z", { props: { page_key: "p2", channel: "kakao" } }),
      ev("pay_success", "2026-12-03T01:09:00Z", { props: { price: 990, sec_from_result: 240 }, login_method: "kakao", user_id: "u1" }),
      { ...ev("landing_view", "2026-12-04T01:00:00Z"), session_id: "zzzzzzzz-9" }, // 다음 날 방문은 빠짐
    ],
    "2026-12-03",
  );
  assert.equal(rows.length, 1);
  const r = Object.fromEntries(SESSION_HEADER.map((h, i) => [h, rows[0][i]]));
  assert.equal(r["시작 시각(한국)"], "2026-12-03 10:00");
  assert.equal(r["테스트"], "연애운");
  assert.equal(r["로그인 수단"], "kakao");
  assert.equal(r["utm_source"], "ig");
  assert.equal(r["본 쪽 목록"], "p1, p2");
  assert.equal(r["마지막으로 본 쪽"], "p2");
  assert.equal(r["결제 상자를 본 쪽"], "p3b");
  assert.equal(r["결제 여부"], "O");
  assert.equal(r["결제 금액"], "990");
  assert.equal(r["공유 횟수"], "1");
  assert.equal(r["공유 경로"], "kakao");
  assert.equal(r["고민 세부"], "LOVE-GEN");
  assert.equal(r["세부 채운 방법"], "sub_from_test");
  assert.equal(rows[0].length, SESSION_HEADER.length);
});
