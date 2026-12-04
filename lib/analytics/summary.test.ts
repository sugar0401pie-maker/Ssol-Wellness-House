import test from "node:test";
import assert from "node:assert/strict";
import { lastDays, summarizeTraffic } from "./summary.ts";

test("방문·유입 집계: 방문자는 기기 번호로, 경로는 들어온 첫 화면만, 가입 경로는 계정마다", () => {
  const days = lastDays("2026-12-04", 2);
  assert.deepEqual(days, ["2026-12-03", "2026-12-04"]);
  const t = summarizeTraffic({
    days,
    visits: [
      { day: "2026-12-04", vid: "a", page_group: "쏠마을 목록", entry: true, src_label: "구글 검색", src_kind: "search", logged_in: false },
      { day: "2026-12-04", vid: "a", page_group: "쏠마을 글", entry: false, src_label: null, src_kind: null, logged_in: false },
      { day: "2026-12-04", vid: "b", page_group: "첫 화면", entry: true, src_label: "사이트 안 이동", src_kind: "internal", logged_in: true },
      { day: "2026-12-03", vid: "a", page_group: "채팅", entry: true, src_label: "직접 입력·북마크·앱", src_kind: "direct", logged_in: true },
      { day: "2026-11-01", vid: "z", page_group: "채팅", entry: true, src_label: "X", src_kind: "x", logged_in: false },
    ],
    touches: [{ user_id: "u1", page_group: "쏠마을 목록", src_label: "구글 검색", src_kind: "search" }],
    newAccounts: [{ id: "u1", createdAt: "2026-12-04T01:00:00Z", ssowella: true }, { id: "u2", createdAt: "2026-12-04T02:00:00Z", ssowella: false }],
  });
  assert.deepEqual(t.totals, { visitors: 2, loggedInVisitors: 2, views: 4, newAccounts: 2, ssowellaStarts: 1, tracked: 1 });
  assert.deepEqual(t.daily.at(-1), { day: "2026-12-04", visitors: 2, loggedIn: 1, views: 3, community: 1 });
  assert.deepEqual(t.sources.map((s) => s.label), ["구글 검색", "직접 입력·북마크·앱"]); // 사이트 안 이동·기간 밖은 빠짐
  assert.deepEqual(t.pages.map((p) => p.label).sort(), ["채팅", "첫 화면", "쏠마을 글", "쏠마을 목록"].sort());
  assert.deepEqual(t.signupsBySource, [{ label: "구글 검색", all: 1, ssowella: 1 }, { label: "기록 없음", all: 1, ssowella: 0 }]);
  assert.deepEqual(t.signupsByLanding, [{ label: "기록 없음", all: 1, ssowella: 0 }, { label: "쏠마을 목록", all: 1, ssowella: 1 }]);
});
