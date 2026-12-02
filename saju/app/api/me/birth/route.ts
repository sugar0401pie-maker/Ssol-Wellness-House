import { NextResponse } from "next/server";
import { requestUserId } from "@/lib/authServer";
import { lastResultInput, profileBirthDate } from "@/lib/store";
import { parseProfileBirth } from "@/lib/profileBirth";
import { birthFromSaved } from "@/lib/lastBirth";
import { slugOf } from "@/lib/tests";

// 로그인한 사람의 생년월일 칸 미리 채우기. 본인 것만.
// last  = 이 계정의 가장 최근 사주 결과의 입력 전부(다른 테스트로 넘어갈 때, 대표님 2026-11-30)
// nickname = 그 결과의 닉네임(다른 테스트를 이미 본 사람은 닉네임·'사주 본 적' 화면을 건너뜀, 대표님 2026-11-30)
// lastTest = 그 결과가 어느 테스트였는지(다른 사주에서 넘어온 사람 환영 인사, 대표님 2026-12-02)
// birth = 쏘웰라 프로필 생년월일(연·월·일, 대표님 2026-11-30) — last가 없을 때만 쓴다
export const dynamic = "force-dynamic";
export async function GET(req: Request) {
  const userId = await requestUserId(req);
  if (!userId) return NextResponse.json({ birth: null, last: null, nickname: null, lastTest: null }, { status: 401 });
  if (userId === "dev-local") return NextResponse.json({ birth: null, last: null, nickname: null, lastTest: null });
  const [prev, profile] = await Promise.all([lastResultInput(userId), profileBirthDate(userId)]);
  const last = prev ? birthFromSaved(prev.birth, prev.input) : null;
  const nickname = last && typeof prev?.nickname === "string" && prev.nickname.trim() ? prev.nickname.trim() : null;
  const lastTest = last && typeof prev?.test_type === "string" ? slugOf(prev.test_type) : null;
  return NextResponse.json({ birth: parseProfileBirth(profile), last, nickname, lastTest }, { headers: { "cache-control": "no-store" } });
}
