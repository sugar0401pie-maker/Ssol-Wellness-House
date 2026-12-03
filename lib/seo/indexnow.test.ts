import { test } from "node:test";
import assert from "node:assert/strict";
import { diffForIndexNow, groupByHost, indexNowBody } from "./indexnow.ts";

test("바뀐 주소만 고른다 — 처음 보는 주소·lastmod가 바뀐 주소·사라진 주소", () => {
  const sent = [
    { url: "https://a.test/1", lastmod: "2026-12-01T00:00:00.000Z", gone: false },
    { url: "https://a.test/2", lastmod: "2026-12-01T00:00:00.000Z", gone: false },
    { url: "https://a.test/old", lastmod: "2026-11-01T00:00:00.000Z", gone: false },
    { url: "https://a.test/dead", lastmod: null, gone: true },
  ];
  const current = [
    { url: "https://a.test/1", lastmod: "2026-12-01T00:00:00.000Z" }, // 그대로
    { url: "https://a.test/2", lastmod: "2026-12-03T00:00:00.000Z" }, // 댓글이 달림
    { url: "https://a.test/new", lastmod: "2026-12-03T00:00:00.000Z" }, // 새 글
  ];
  const d = diffForIndexNow(current, sent);
  assert.deepEqual(d.changed.map((c) => c.url), ["https://a.test/2", "https://a.test/new"]);
  assert.deepEqual(d.gone, ["https://a.test/old"]); // 이미 404로 보낸 주소는 다시 안 보냄
});

test("아무것도 안 바뀌면 보낼 것이 없다", () => {
  const current = [{ url: "https://a.test/1", lastmod: "x" }];
  assert.deepEqual(diffForIndexNow(current, [{ url: "https://a.test/1", lastmod: "x", gone: false }]), { changed: [], gone: [] });
});

test("호스트별로 나누고, 키 파일 주소는 그 호스트로", () => {
  const g = groupByHost(["https://app.x.com/a", "https://www.x.com/postoffice/1", "https://app.x.com/b", "잘못된 주소"]);
  assert.deepEqual([...g.keys()], ["app.x.com", "www.x.com"]);
  assert.deepEqual(indexNowBody("www.x.com", "k1", g.get("www.x.com")!), { host: "www.x.com", key: "k1", keyLocation: "https://www.x.com/k1.txt", urlList: ["https://www.x.com/postoffice/1"] });
});
