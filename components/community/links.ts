// 쏠마을 목록 주소 만들기(화면·서버 공통, 순수). 분류·필터를 바꾸면 1쪽부터.
export type ListParams = { head?: string | null; topic?: string | null; tag?: string | null; range?: string | null; from?: string | null; to?: string | null; page?: number; size?: number };

export function listHref(cur: ListParams, change: ListParams = {}): string {
  const next: ListParams = { ...cur, ...change };
  if (!("page" in change)) next.page = 1;
  const q = new URLSearchParams();
  if (next.head) q.set("head", next.head);
  if (next.topic) q.set("topic", next.topic);
  if (next.tag) q.set("tag", next.tag);
  if (next.range) q.set("range", next.range);
  if (next.range === "custom") {
    if (next.from) q.set("from", next.from);
    if (next.to) q.set("to", next.to);
  }
  if (next.size && next.size !== 10) q.set("size", String(next.size));
  if (next.page && next.page > 1) q.set("page", String(next.page));
  const s = q.toString();
  return s ? `/community?${s}` : "/community";
}

// 여러 개 고르기(쉼표로 이음): 누르면 넣고, 이미 있으면 뺀다. 비면 null(= #전체).
export function toggleKey(cur: string | null | undefined, key: string): string | null {
  const list = (cur ?? "").split(",").filter(Boolean);
  const next = list.includes(key) ? list.filter((k) => k !== key) : [...list, key];
  return next.length ? next.join(",") : null;
}
export const hasKey = (cur: string | null | undefined, key: string): boolean => (cur ?? "").split(",").includes(key);
