import "server-only";
import { isValidElement, type ReactNode } from "react";
import { uiCopy } from "@/components/result/copy";
import { unlockedBody } from "@/components/result/pageBody";
import { fill } from "../text";
import { testName } from "../tests";
import type { StoredResult } from "../types";

/* eslint-disable @typescript-eslint/no-explicit-any */

// 관리자 엑셀 '결제분'의 리포트 전문 칸(대표님 2026-12-03 "리포트 전문도 필요함", 쏠 타로 결제분 엑셀과 같은 자리).
// 결과 화면과 같은 조립(components/result/pageBody)을 그대로 쓰고, 그려진 요소에서 글자만 모은다 — 고객이 본 글과 같다.
// 그림·도표(svg·img)와 버튼(클라이언트 부품)은 건너뛴다. AI 호출 없음.

const BLOCK = new Set(["p", "div", "section", "li", "ul", "ol", "h1", "h2", "h3", "h4", "h5", "h6", "tr", "table", "details", "summary", "blockquote", "br"]);
const SKIP = new Set(["svg", "img", "script", "style", "button"]);
const CLIENT_REF = Symbol.for("react.client.reference");

async function walk(node: ReactNode, out: string[]): Promise<void> {
  if (node === null || node === undefined || typeof node === "boolean") return;
  if (typeof node === "string" || typeof node === "number") {
    out.push(String(node));
    return;
  }
  if (Array.isArray(node)) {
    for (const x of node) await walk(x, out);
    return;
  }
  if (node instanceof Promise) return walk(await node, out);
  if (!isValidElement(node)) return;
  const { type } = node;
  const props = (node.props ?? {}) as { children?: ReactNode };
  if (typeof type === "string") {
    if (SKIP.has(type)) return;
    const block = BLOCK.has(type);
    if (block) out.push("\n");
    await walk(props.children, out);
    if (block) out.push("\n");
    return;
  }
  // 서버 부품(함수)은 불러서 그 결과를 읽는다. 클라이언트 부품(버튼 등)은 부르지 않고 안의 글만.
  if (typeof type === "function" && (type as any).$$typeof !== CLIENT_REF && !(type as any).prototype?.isReactComponent) {
    try {
      await walk(await (type as (p: unknown) => ReactNode | Promise<ReactNode>)(props), out);
    } catch {
      /* 한 부품을 못 읽어도 나머지 글은 남긴다 */
    }
    return;
  }
  await walk(props.children, out);
}

/** 요소 하나 → 글자(줄바꿈 정리). */
export async function textOf(node: ReactNode): Promise<string> {
  const out: string[] = [];
  await walk(node, out);
  return out
    .join("")
    .split("\n")
    .map((l) => l.replace(/[ \t ]+/g, " ").trim())
    .filter(Boolean)
    .join("\n");
}

const CELL_MAX = 32000; // 엑셀 한 칸 최대 글자(32,767) 안쪽으로

/** 결제한 결과의 모든 쪽 → "[n쪽] 제목\n본문" 묶음. */
export async function reportText(r: StoredResult): Promise<string> {
  const ui: any = uiCopy();
  const test = testName(r.slug);
  const order: string[] = ui.layout?.order_by_test?.[test] ?? [];
  const parts: string[] = [];
  for (let i = 0; i < order.length; i++) {
    const key = order[i];
    const n = i + 1;
    const def: any = (ui.pages as any[]).find((p) => p.key === key) ?? {};
    const title = fill(def.title_by_test?.[test] ?? def.title ?? "", { nickname: r.nickname, area: String(r.page?.values?.area ?? "") }).replace(/\*\*/g, "");
    const body = await unlockedBody({ id: r.id, n, r, ui, test, nick: r.nickname, opened: true, key });
    parts.push(`[${n}쪽] ${title}\n${await textOf(body)}`);
  }
  const all = parts.join("\n\n");
  return all.length > CELL_MAX ? `${all.slice(0, CELL_MAX)}\n…(엑셀 한 칸 글자 수 한도로 뒷부분 생략)` : all;
}
