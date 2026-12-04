// sitemap의 lastmod(마지막으로 바뀐 시각) 규칙 — 요청문 v1.1(2026-12-03) 2장. 순수 함수(시험 있음).
// 원칙: "페이지 내용이 실제로 바뀐 시각"만 쓴다. sitemap을 만든 시각·배포 시각은 쓰지 않는다(Bing이 믿지 않게 됨).
// 그래서 아무것도 안 바꾸고 다시 배포해도 값이 하나도 바뀌지 않는다.

// 글자가 코드 파일에 들어 있는 페이지는 그 문구가 마지막으로 바뀐 날짜(한국 시간 자정)를 적어 둔다.
// ⚠ 아래 files의 문구를 고치면 이 날짜도 그날로 고칠 것 — lastmod.test.ts가 git 기록과 맞는지 확인한다(파일을 고친 날보다 이전이면 실패).
// (배포 서버에는 git 기록이 없어 그때그때 계산할 수 없다. 화면 문구와 상관없는 코드만 바꿨다면 날짜를 그대로 둬도 된다 — 그때는 files에서 빼거나 날짜를 올리면 된다.)
export const PAGE_UPDATED: Record<string, { date: string; files: string[] }> = {
  "/": { date: "2026-12-03", files: ["components/about/HomeIntro.tsx", "lib/seo/siteCopy.ts", "components/auth/LandingScreen.tsx"] },
  "/signup": { date: "2026-12-04", files: ["components/auth/LoginScreen.tsx", "app/signup/page.tsx"] },
  "/legal": { date: "2026-12-04", files: ["app/legal/page.tsx"] },
  "/about/challenge": { date: "2026-12-04", files: ["lib/about/features.ts", "components/about/FeatureAboutPage.tsx"] },
  "/about/lantern": { date: "2026-12-04", files: ["lib/about/features.ts", "components/about/FeatureAboutPage.tsx"] },
  "/about/soundbath": { date: "2026-12-04", files: ["lib/about/features.ts", "components/about/FeatureAboutPage.tsx"] },
  // 고민 타파·쏠마을 목록 화면 자체의 문구. 실제 lastmod는 여기에 글 목록이 바뀐 시각을 더해 정한다.
  "/board": { date: "2026-12-04", files: ["components/board/BoardView.tsx", "app/board/page.tsx"] },
  "/community": { date: "2026-12-04", files: ["lib/community/copy.ts", "app/community/page.tsx"] },
  // 고민우체국 1~10화 원고 파일(편지 페이지 lastmod의 바닥값)
  postoffice: { date: "2026-12-04", files: ["lib/board/postofficeEpisodes.ts", "lib/board/guideEpisodes.ts"] },
};

// 한국 날짜("2026-12-03") → 그날 자정의 ISO 시각
export const kstMidnight = (dateKey: string) => `${dateKey}T00:00:00+09:00`;
export const pageUpdated = (key: keyof typeof PAGE_UPDATED | string): string | null => (PAGE_UPDATED[key] ? kstMidnight(PAGE_UPDATED[key].date) : null);

// 여러 시각 중 가장 늦은 것(ISO 문자열로, 형식은 UTC "Z"로 통일). 비어 있거나 잘못된 값은 뺀다.
export function latest(...values: (string | null | undefined)[]): string | null {
  let best = -Infinity;
  for (const v of values) {
    const t = v ? Date.parse(v) : NaN;
    if (Number.isFinite(t) && t > best) best = t;
  }
  return Number.isFinite(best) ? new Date(best).toISOString() : null;
}

// 쏠마을 글 한 편: 글을 올린 시각·글을 고친 시각(내용·상태가 바뀔 때만 updated_at이 바뀜 — 좋아요는 안 바뀜)
// · 지금 보이는 시점이 된 댓글의 작성·수정·삭제 시각 중 가장 늦은 것. 예약 댓글(아직 안 보이는 것)은 넣지 않는다.
export type PostTimes = { created_at: string; updated_at: string | null };
export type CommentTimes = { created_at: string; updated_at: string | null };
export function postLastmod(post: PostTimes, comments: CommentTimes[], nowMs: number): string {
  const shown = comments.filter((c) => Date.parse(c.created_at) <= nowMs);
  const upd = post.updated_at && Date.parse(post.updated_at) <= nowMs ? post.updated_at : null;
  return latest(post.created_at, upd, ...shown.flatMap((c) => [c.created_at, c.updated_at && Date.parse(c.updated_at) <= nowMs ? c.updated_at : null]))!;
}

// 고민우체국 편지: 공개일(한국 날짜 자정) · 원고 파일 날짜 · 관리자 화면에서 고친 시각 중 가장 늦은 것
export function episodeLastmod(e: { publishAt?: string; published?: string | null }): string {
  return latest(e.publishAt ? kstMidnight(e.publishAt) : null, pageUpdated("postoffice"), e.published ?? null)!;
}
