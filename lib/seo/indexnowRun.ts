import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { appEntries, postofficeEntries } from "@/lib/seo/sitemapEntries";
import { diffForIndexNow, groupByHost, indexNowBody, INDEXNOW_ENDPOINT, type Sent } from "@/lib/seo/indexnow";
import { INDEXNOW_HOSTS, indexNowKey } from "@/lib/seo/indexnowConfig";

// IndexNow 한 바퀴(요청문 v1.1 3장): 지금 주소 목록 ↔ 지난번에 보낸 기록을 비교해 바뀐 것만 호스트별로 한 번에 보낸다.
// 부르는 곳: 배포가 끝난 직후와 10분마다(.github/workflows/indexnow.yml → /api/seo/indexnow). 바뀐 게 없으면 보내지 않는다.
// 그래서 쏠마을 글·댓글은 "5~10분 모아서", 예약 글·고민우체국 새 편은 공개 시각 뒤 다음 바퀴에 알려진다.
// 실패해도 배포·서비스에는 영향 없다(기록만 남김). 200·202만 성공으로 보고 그때만 "보낸 기록"을 고친다(실패하면 다음 바퀴에 다시).
const MIN_GAP_MS = 2 * 60_000;

type HostResult = { host: string; sent: number; status: number | null; note?: string };
export type RunResult = { skipped?: "recent"; dryRun?: boolean; results: HostResult[]; total: number };

async function readSent(): Promise<Sent[]> {
  const out: Sent[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await createAdminClient().from("seo_indexnow_urls").select("url, lastmod, gone").range(from, from + 999);
    if (error) throw new Error(error.message);
    out.push(...((data ?? []) as Sent[]));
    if (!data || data.length < 1000) return out;
  }
}

async function post(host: string, urls: string[]): Promise<number | null> {
  const send = () => fetch(INDEXNOW_ENDPOINT, { method: "POST", headers: { "Content-Type": "application/json; charset=utf-8" }, body: JSON.stringify(indexNowBody(host, indexNowKey(), urls)), signal: AbortSignal.timeout(15000) }).then((r) => r.status).catch(() => null);
  let status = await send();
  if (status === 429) {
    await new Promise((r) => setTimeout(r, 20_000)); // 429면 잠시 뒤 한 번만 다시
    status = await send();
  }
  return status;
}

export async function runIndexNow(): Promise<RunResult> {
  const a = createAdminClient();
  const { data: last } = await a.from("seo_indexnow_runs").select("ran_at").order("ran_at", { ascending: false }).limit(1).maybeSingle();
  if (last && Date.now() - Date.parse(last.ran_at as string) < MIN_GAP_MS) return { skipped: "recent", results: [], total: 0 };

  const [app, letters, sent] = await Promise.all([appEntries(), postofficeEntries().catch(() => []), readSent()]);
  const current = [...app, ...letters].filter((e) => INDEXNOW_HOSTS.includes(new URL(e.url).host as (typeof INDEXNOW_HOSTS)[number]));
  const { changed, gone } = diffForIndexNow(current, sent);
  const lastmodOf = new Map(changed.map((c) => [c.url, c.lastmod]));
  const groups = groupByHost([...changed.map((c) => c.url), ...gone]);
  const results: HostResult[] = [];
  for (const host of INDEXNOW_HOSTS) {
    const urls = groups.get(host) ?? [];
    if (!urls.length) {
      results.push({ host, sent: 0, status: null, note: "전송할 주소 없음" });
      continue;
    }
    // 로컬 점검용: INDEXNOW_DRY_RUN=1이면 보내지도 기록하지도 않고 개수만 돌려준다.
    if (process.env.INDEXNOW_DRY_RUN === "1") {
      results.push({ host, sent: urls.length, status: null, note: "dry-run" });
      continue;
    }
    const status = await post(host, urls);
    const ok = status === 200 || status === 202;
    results.push({ host, sent: urls.length, status });
    // 보낸 주소 수와 응답 코드만 남긴다(주소 목록은 남기지 않음)
    console.log(`[indexnow] ${host}: ${urls.length}개 전송, 응답 ${status ?? "실패(연결)"}`);
    if (ok) {
      const nowIso = new Date().toISOString();
      const rows = urls.map((u) => ({ url: u, host, lastmod: lastmodOf.get(u) ?? null, gone: !lastmodOf.has(u), sent_at: nowIso }));
      for (let i = 0; i < rows.length; i += 500) await a.from("seo_indexnow_urls").upsert(rows.slice(i, i + 500));
    }
  }
  if (process.env.INDEXNOW_DRY_RUN === "1") return { dryRun: true, results, total: results.reduce((s, r) => s + r.sent, 0) };
  await a.from("seo_indexnow_runs").insert(results.map((r) => ({ host: r.host, sent: r.sent, status: r.status, note: r.note ?? null })));
  for (const r of results) if (!r.sent) console.log(`[indexnow] ${r.host}: 전송할 주소 없음`);
  return { results, total: results.reduce((s, r) => s + r.sent, 0) };
}
