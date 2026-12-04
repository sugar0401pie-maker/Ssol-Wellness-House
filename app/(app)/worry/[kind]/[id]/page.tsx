import { notFound, redirect } from "next/navigation";
import { episodeForGuide } from "@/lib/board/data";
import { todayKeyKST } from "@/lib/safety/dailyLimit";
import BoardReader from "@/components/board/BoardReader";
import AppTagResults from "@/components/board/AppTagResults";

export const metadata = { title: "고민 타파 | 쏠 웰니스 하우스" };

// 글 읽기: /worry/guide/<slug> · /worry/post/<회차>. 하단 메뉴 없음.
export default async function Read({ params }: { params: Promise<{ kind: string; id: string }> }) {
  const { kind, id } = await params;
  if (kind === "tag") return <AppTagResults tag={decodeURIComponent(id)} />;
  if (kind !== "guide" && kind !== "post") notFound();
  // 고민우체국 회차로 공개된 고민 가이드는 그 글로(2026-12-04)
  const ep = kind === "guide" ? episodeForGuide(id, todayKeyKST()) : null;
  if (ep) redirect(`/worry/post/${ep}`);
  return <BoardReader kind={kind} id={id} />;
}
