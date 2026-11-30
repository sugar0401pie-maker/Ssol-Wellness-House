import { notFound, redirect } from "next/navigation";
import { isResultId } from "@/lib/store";

// 예전 결과 기다림 화면(/{type}/loading) 주소 — 이 화면은 없앴다(대표님 2026-11-30: 계산이 끝나면 바로 결과). 결과 1쪽으로 보낸다.
export default async function Page({ searchParams }: { searchParams: Promise<{ result?: string }> }) {
  const { result } = await searchParams;
  if (!result || !isResultId(result)) notFound();
  redirect(`/result/${result}/1`);
}
