// 관리자 화면 "방문·유입" 집계(순수 함수, 2026-12-04). 방문자 = 그날 이 기기 번호(vid) 하나를 한 명으로 센다(같은 사람이 휴대폰·PC로 오면 두 명).
export type VisitRow = { day: string; vid: string; page_group: string; entry: boolean; src_label: string | null; src_kind: string | null; logged_in: boolean };
export type TouchRow = { user_id: string; page_group: string | null; src_label: string | null; src_kind: string | null };
export type NewAccount = { id: string; createdAt: string; ssowella: boolean };

type Count = { label: string; kind?: string | null; count: number; visitors: number };

export function summarizeTraffic(input: { visits: VisitRow[]; touches: TouchRow[]; newAccounts: NewAccount[]; days: string[] }) {
  const { visits, touches, newAccounts, days } = input;
  const byDay = new Map(days.map((d) => [d, { day: d, visitors: new Set<string>(), loggedIn: new Set<string>(), views: 0, community: new Set<string>() }]));
  const allV = new Set<string>();
  const allLogged = new Set<string>();
  const pages = new Map<string, { views: number; v: Set<string> }>();
  const sources = new Map<string, { kind: string | null; entries: number; v: Set<string> }>();
  for (const r of visits) {
    const d = byDay.get(r.day);
    if (!d) continue;
    d.visitors.add(r.vid);
    d.views++;
    if (r.logged_in) d.loggedIn.add(r.vid);
    if (r.page_group.startsWith("쏠마을")) d.community.add(r.vid);
    allV.add(r.vid);
    if (r.logged_in) allLogged.add(r.vid);
    const p = pages.get(r.page_group) ?? { views: 0, v: new Set<string>() };
    p.views++;
    p.v.add(r.vid);
    pages.set(r.page_group, p);
    if (r.entry && r.src_label && r.src_kind !== "internal") {
      const s = sources.get(r.src_label) ?? { kind: r.src_kind, entries: 0, v: new Set<string>() };
      s.entries++;
      s.v.add(r.vid);
      sources.set(r.src_label, s);
    }
  }
  const sortC = (a: Count, b: Count) => b.visitors - a.visitors || b.count - a.count || a.label.localeCompare(b.label);
  const touchByUser = new Map(touches.map((t) => [t.user_id, t]));
  const signupBy = (key: "src_label" | "page_group") => {
    const m = new Map<string, { all: number; ssowella: number }>();
    for (const a of newAccounts) {
      const t = touchByUser.get(a.id);
      const label = t?.[key] ?? "기록 없음";
      const c = m.get(label) ?? { all: 0, ssowella: 0 };
      c.all++;
      if (a.ssowella) c.ssowella++;
      m.set(label, c);
    }
    return [...m.entries()].map(([label, c]) => ({ label, ...c })).sort((a, b) => b.all - a.all || a.label.localeCompare(b.label));
  };
  return {
    totals: { visitors: allV.size, loggedInVisitors: allLogged.size, views: visits.filter((r) => byDay.has(r.day)).length, newAccounts: newAccounts.length, ssowellaStarts: newAccounts.filter((a) => a.ssowella).length, tracked: newAccounts.filter((a) => touchByUser.has(a.id)).length },
    daily: [...byDay.values()].map((d) => ({ day: d.day, visitors: d.visitors.size, loggedIn: d.loggedIn.size, views: d.views, community: d.community.size })),
    pages: [...pages.entries()].map(([label, p]) => ({ label, count: p.views, visitors: p.v.size })).sort(sortC),
    sources: [...sources.entries()].map(([label, s]) => ({ label, kind: s.kind, count: s.entries, visitors: s.v.size })).sort(sortC),
    signupsBySource: signupBy("src_label"),
    signupsByLanding: signupBy("page_group"),
  };
}
export type Traffic = ReturnType<typeof summarizeTraffic>;

// 오늘부터 거꾸로 n일(한국 날짜, 오래된 날부터)
export function lastDays(today: string, n: number): string[] {
  const base = Date.parse(`${today}T00:00:00Z`);
  return Array.from({ length: n }, (_, i) => new Date(base - (n - 1 - i) * 86400_000).toISOString().slice(0, 10));
}
