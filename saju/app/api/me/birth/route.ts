import { NextResponse } from "next/server";
import { requestUserId } from "@/lib/authServer";
import { profileBirthDate } from "@/lib/store";
import { parseProfileBirth } from "@/lib/profileBirth";

// 로그인한 사람의 쏘웰라 프로필 생년월일(사주 생년월일 칸 미리 채우기, 대표님 2026-11-30). 본인 것만, 연·월·일만 돌려준다.
export const dynamic = "force-dynamic";
export async function GET(req: Request) {
  const userId = await requestUserId(req);
  if (!userId) return NextResponse.json({ birth: null }, { status: 401 });
  const birth = userId === "dev-local" ? null : parseProfileBirth(await profileBirthDate(userId));
  return NextResponse.json({ birth }, { headers: { "cache-control": "no-store" } });
}
