import { test } from "node:test";
import assert from "node:assert/strict";
import { pickLetters, type Letter } from "./letters.ts";

const L = (n: number, tags: string[]): Letter => ({ n, title: `${n}화`, summary: "", tags: ["고민상담", "쏘웰라", "고민우체국", ...tags] });
const letters = [L(1, ["별자리", "완벽주의"]), L(4, ["썸", "카톡", "답장", "불안"]), L(5, ["주말", "휴식"]), L(6, ["이직", "퇴사", "불안"]), L(7, ["단톡방", "카톡"])];

test("태그가 많이 겹치는 편 먼저, 동점이면 최근 편", () => {
  assert.deepEqual(pickLetters({ tags: ["카톡", "답장"], topic: null, head: null }, letters).map((l) => l.n), [4, 7]);
  assert.deepEqual(pickLetters({ tags: ["불안"], topic: null, head: null }, letters).map((l) => l.n), [6, 4]);
});

test("공통 태그(쏘웰라·고민상담·고민우체국)만 겹치면 겹친 것으로 치지 않는다", () => {
  assert.deepEqual(pickLetters({ tags: ["쏘웰라", "고민상담"], topic: "work", head: null }, letters).map((l) => l.n), [6]);
});

test("태그가 안 겹치면 말머리·소주제 연결표, 그것도 없으면 최근 2편", () => {
  assert.deepEqual(pickLetters({ tags: ["점심메뉴"], topic: null, head: "astro" }, letters).map((l) => l.n), [1]);
  assert.deepEqual(pickLetters({ tags: [], topic: "dating", head: null }, letters).map((l) => l.n), [4]);
  assert.deepEqual(pickLetters({ tags: [], topic: "family", head: "dopamine" }, letters).map((l) => l.n), [7, 6]);
});

test("공개 전 편(목록에 없는 편)은 연결표에 있어도 안 나온다", () => {
  // 사주·타로 → 10화인데 아직 공개 전이라 목록에 없음 → 최근 2편
  assert.deepEqual(pickLetters({ tags: [], topic: null, head: "saju" }, letters).map((l) => l.n), [7, 6]);
});
