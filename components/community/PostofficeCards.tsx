import { loadEpisodes } from "@/lib/board/fetchSite";
import { episodeUrl } from "@/lib/board/data";
import { pickLetters } from "@/lib/community/letters";

// 쏠마을 글 아래(댓글 아래, 이전글·다음글 위) "이 고민과 닮은 고민우체국 편지" 카드 최대 2개(요청문 v1.1 4-2, 2026-12-03).
// 링크는 검색 원본인 www 주소(/postoffice/N). 편지 본문은 옮기지 않고 "N화 · 제목"과 한 줄 소개만. 공개 전 편은 안 나온다.
export default async function PostofficeCards({ tags, topic, head }: { tags: string[]; topic: string | null; head: string | null }) {
  let picks: ReturnType<typeof pickLetters> = [];
  try {
    const { data } = await loadEpisodes();
    picks = pickLetters({ tags, topic, head }, data.map((e) => ({ n: e.n, title: e.title, summary: e.summary, tags: e.tags })));
  } catch {
    return null; // 못 읽으면 카드만 빠진다
  }
  if (!picks.length) return null;
  return (
    <section aria-label="오늘의 고민우체국 편지도 읽어보세요" className="mx-5 mt-6">
      {/* 대표님 12-03: 제목 "이 고민과 닮은 고민우체국 편지" → 연관이 약할 때도 어색하지 않게 */}
      <h2 className="text-[14px] font-bold text-night-text">오늘의 고민우체국 편지도 읽어보세요</h2>
      <ul className="mt-2 space-y-2">
        {picks.map((l) => (
          <li key={l.n}>
            <a href={episodeUrl(l.n)} className="block rounded-xl border border-night-line px-3.5 py-3">
              <p className="text-[13.5px] font-bold leading-5 text-night-text">{l.n}화 · {l.title}</p>
              {l.summary && <p className="mt-1 text-[12.5px] leading-5 text-night-sub">{l.summary}</p>}
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
