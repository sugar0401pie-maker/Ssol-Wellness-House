import { NextResponse } from "next/server";
import { requestUserId } from "@/lib/authServer";
import { listMyResults } from "@/lib/store";

// 내 결과 목록(/results 화면이 부른다). 로그인한 계정의 결과만.
export async function GET(req: Request) {
  const userId = await requestUserId(req);
  if (!userId) return NextResponse.json({ error: "로그인이 필요해요." }, { status: 401 });
  try {
    return NextResponse.json({ items: userId === "dev-local" ? [] : await listMyResults(userId) });
  } catch {
    return NextResponse.json({ error: "결과를 불러오지 못했어요." }, { status: 500 });
  }
}
