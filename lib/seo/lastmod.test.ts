import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { episodeLastmod, latest, PAGE_UPDATED, postLastmod } from "./lastmod.ts";

const now = Date.parse("2026-12-03T06:00:00Z");

test("가장 늦은 시각을 고르고 형식을 통일한다", () => {
  assert.equal(latest("2026-12-01T00:00:00+09:00", null, "2026-11-30T20:00:00Z", "잘못된값"), "2026-11-30T20:00:00.000Z");
  assert.equal(latest(null, undefined), null);
});

test("쏠마을 글: 댓글이 생기면 그 시각, 예약 댓글과 미래 시각은 빼고, 좋아요(시각 없음)는 영향 없음", () => {
  const post = { created_at: "2026-12-01T10:00:00Z", updated_at: "2026-12-01T09:00:00Z" }; // 미리 넣은 글: updated_at이 created_at보다 이를 수 있음
  assert.equal(postLastmod(post, [], now), "2026-12-01T10:00:00.000Z");
  assert.equal(postLastmod(post, [{ created_at: "2026-12-02T01:00:00Z", updated_at: "2026-12-01T09:00:00Z" }, { created_at: "2026-12-05T00:00:00Z", updated_at: null }], now), "2026-12-02T01:00:00.000Z");
  // 댓글 삭제(상태가 바뀌며 updated_at이 그 시각)
  assert.equal(postLastmod(post, [{ created_at: "2026-12-02T01:00:00Z", updated_at: "2026-12-03T05:00:00Z" }], now), "2026-12-03T05:00:00.000Z");
  // 글 수정
  assert.equal(postLastmod({ ...post, updated_at: "2026-12-02T12:00:00Z" }, [], now), "2026-12-02T12:00:00.000Z");
});

test("같은 입력이면 언제 계산해도 같은 값(배포·sitemap 생성 시각을 쓰지 않음)", () => {
  const post = { created_at: "2026-12-01T10:00:00Z", updated_at: null };
  assert.equal(postLastmod(post, [], now), postLastmod(post, [], now + 86400_000));
  assert.equal(episodeLastmod({ publishAt: "2026-12-06" }), "2026-12-05T15:00:00.000Z");
  assert.equal(episodeLastmod({}), new Date(`${PAGE_UPDATED.postoffice.date}T00:00:00+09:00`).toISOString());
});

// 문구 파일을 고쳤는데 PAGE_UPDATED 날짜를 안 고치면 실패 — git 기록이 있을 때만(얕은 복제·git 없음이면 건너뜀).
test("PAGE_UPDATED 날짜가 문구 파일의 마지막 커밋 날짜보다 이르지 않다", (t) => {
  let shallow = "true";
  try { shallow = execFileSync("git", ["rev-parse", "--is-shallow-repository"], { encoding: "utf8" }).trim(); } catch { /* git 없음 */ }
  if (shallow !== "false") return t.skip("git 기록 없음");
  for (const [key, { date, files }] of Object.entries(PAGE_UPDATED)) {
    for (const f of files) {
      const iso = execFileSync("git", ["log", "-1", "--format=%cI", "--", f], { encoding: "utf8" }).trim();
      if (!iso) continue; // 아직 커밋 안 된 새 파일
      const day = new Date(Date.parse(iso) + 9 * 3600_000).toISOString().slice(0, 10);
      assert.ok(date >= day, `${key}: ${f}이(가) ${day}에 바뀌었는데 PAGE_UPDATED 날짜는 ${date}예요 — lib/seo/lastmod.ts의 날짜를 고쳐 주세요.`);
    }
  }
});
