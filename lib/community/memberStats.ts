// 회원 활동 숫자(대표님 12-03: 회원이 글·댓글을 몇 개 쓰는지, 몇 명이 활동하는지). 순수 함수 — 시험 있음.
// 운영진·쏘웰라 AI가 쓴 것은 넣지 않는다(호출하는 쪽이 author_kind='member'만 넘긴다). 삭제·숨김 글도 "쓴 것"이라 센다.
// 날짜는 한국 시간 기준: 오늘 = 한국 날짜가 오늘인 것, 7일·30일 = 오늘 포함 최근 7·30일.

export type MemberRow = { author_id: string | null; created_at: string };
export type Window = { posts: number; comments: number; people: number };
export type MemberStats = { all: Window; today: Window; d7: Window; d30: Window };

const KST = 9 * 3600_000;
const kstDayStart = (ms: number) => Math.floor((ms + KST) / 86400_000) * 86400_000 - KST;

export function memberStats(posts: MemberRow[], comments: MemberRow[], nowMs: number): MemberStats {
  const today = kstDayStart(nowMs);
  const since = { all: -Infinity, today, d7: today - 6 * 86400_000, d30: today - 29 * 86400_000 } as const;
  const out = {} as MemberStats;
  for (const k of Object.keys(since) as (keyof typeof since)[]) {
    const inWin = (r: MemberRow) => { const t = Date.parse(r.created_at); return t >= since[k] && t <= nowMs; };
    const p = posts.filter(inWin);
    const c = comments.filter(inWin);
    out[k] = { posts: p.length, comments: c.length, people: new Set([...p, ...c].map((r) => r.author_id).filter(Boolean)).size };
  }
  return out;
}
