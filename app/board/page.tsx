import type { Metadata } from "next";
import Link from "next/link";
import PublicBoardShell from "@/components/board/PublicBoardShell";
import BoardView from "@/components/board/BoardView";
import { loadEpisodes, loadGuides, upcomingEpisodes } from "@/lib/board/fetchSite";
import { SHARE_IMAGE } from "@/lib/seo/paths";

// 고민 타파 공개 게시판(2026-11-25 대표님 요청) — 로그인 없이 볼 수 있고 검색엔진·AI가 읽을 수 있게 서버가 글자로 내려보낸다.
// 앱 안 고민 타파(/worry)와 같은 화면(BoardView)이고, 글자 구름은 "많이 찾는 순" 점수로 보인다. 30분마다 새로 만든다.
export const revalidate = 1800;

const BOARD_TITLE = "고민 타파 | 재회·썸·이직·퇴사 고민 한눈에 - 쏘웰라 AI";
const BOARD_DESCRIPTION = "재회할까, 이직할까, 카톡 답장은 왜 안 올까? 많이 찾는 고민을 한눈에 보고, 한 줄로 정리한 생각거리와 고민우체국 연재까지 읽어 보세요. 더 깊은 얘기는 쏘웰라 AI와 3일 무료로.";
export const metadata: Metadata = {
  // 2026-12-04 대표님(Bing 권고 대응 문구표 v1.1)
  title: BOARD_TITLE,
  description: BOARD_DESCRIPTION,
  alternates: { canonical: "/board" },
  openGraph: { title: BOARD_TITLE, description: BOARD_DESCRIPTION, images: [SHARE_IMAGE] },
};

export default async function PublicBoard() {
  const [guides, episodes] = await Promise.all([loadGuides(), loadEpisodes()]);
  return (
    <PublicBoardShell>
      <div className="px-5 pt-5">
        <h1 className="text-[22px] font-bold">고민 타파</h1>
        {/* 2026-12-03(요청문 v1.1 5장): 고민 타파 → 쏠마을 */}
        <Link href="/community" className="mt-1 inline-block text-[13px] text-night-sub underline underline-offset-2">쏠마을 일상고민 나눔 커뮤니티에서 다른 사람 고민 보기 →</Link>
        {(guides.stale || episodes.stale) && <p className="mt-1 text-[12px] text-night-yellow">지금은 최신 글을 못 가져왔어요. 조금 뒤에 다시 열어 주세요.</p>}
      </div>
      <BoardView guides={guides.data} episodes={episodes.data} upcoming={upcomingEpisodes()} basis="none" basePath="/board" />
      <div className="h-6" />
    </PublicBoardShell>
  );
}
