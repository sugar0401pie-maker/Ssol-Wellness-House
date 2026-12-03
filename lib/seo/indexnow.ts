// IndexNow(Bing·네이버 등에 "이 주소가 바뀌었어요" 알리기) — 요청문 v1.1(2026-12-03) 3장. 순수 함수(시험 있음).
// 원칙: 바뀐 주소만, 바뀐 시각 그대로, 바뀐 직후에. 같은 주소를 매번 다시 보내지 않는다.
// "바뀐 주소" = 지난번에 보낸 lastmod와 지금 lastmod가 다른 주소 + 처음 보는 주소 + 목록에서 사라진 주소(지워져 404가 된 글).
export const INDEXNOW_ENDPOINT = "https://api.indexnow.org/indexnow";
export const INDEXNOW_MAX = 10000;

export type Sent = { url: string; lastmod: string | null; gone: boolean };
export type Current = { url: string; lastmod: string };

export function diffForIndexNow(current: Current[], sent: Sent[]): { changed: Current[]; gone: string[] } {
  const prev = new Map(sent.map((s) => [s.url, s]));
  const now = new Set(current.map((c) => c.url));
  const changed = current.filter((c) => {
    const p = prev.get(c.url);
    return !p || p.gone || p.lastmod !== c.lastmod;
  });
  const gone = sent.filter((s) => !s.gone && !now.has(s.url)).map((s) => s.url);
  return { changed, gone };
}

// 한 번의 요청에는 한 호스트의 주소만(www와 app은 따로)
export function groupByHost(urls: string[]): Map<string, string[]> {
  const out = new Map<string, string[]>();
  for (const u of urls) {
    let host: string;
    try { host = new URL(u).host; } catch { continue; }
    out.set(host, [...(out.get(host) ?? []), u]);
  }
  return out;
}

export function indexNowBody(host: string, key: string, urls: string[]) {
  return { host, key, keyLocation: `https://${host}/${key}.txt`, urlList: urls.slice(0, INDEXNOW_MAX) };
}
