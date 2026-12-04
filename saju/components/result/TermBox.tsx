import "server-only";
import type { ReactNode } from "react";
import { textOf } from "@/lib/admin/reportText";
import { glossaryLines } from "@/lib/glossary";
import { MOCK, sajuTerms, salMeaningData, uiCopy } from "./copy";

// 용어 상자(대표님 2026-12-04): 결과 쪽마다 맨 아래, 그 쪽 글에 실제로 나온 살 · 귀인 · 십성 · 자리(월주 · 일주) 이름만
// 접힌 상자로 풀어 준다. 처음에는 접혀 있고 제목 줄을 누르면 펼쳐진다(예전 용어 상자와 같은 모양). 나온 용어가 없으면 그리지 않는다.
// extra = 화면에는 줄였지만 용어 상자에서는 풀어야 하는 말(예: 4쪽 이름표의 '월주의 글자').
export default async function TermBox({ body, extra = "" }: { body: ReactNode; extra?: string }) {
  let lines: string[] = [];
  try {
    const g = (uiCopy().glossary ?? {}) as { lines?: string[] };
    lines = glossaryLines(`${await textOf(body)}\n${extra}`, sajuTerms(), salMeaningData(), g.lines ?? []);
  } catch {
    return null; // 용어 상자를 못 만들어도 쪽은 그대로
  }
  if (!lines.length) return null;
  const title = String((uiCopy().glossary as { title?: string } | undefined)?.title ?? "용어 상자");
  return (
    <details className="gloss">
      <summary>
        {title} <small>{MOCK.glossOpen}</small>
      </summary>
      <ul>
        {lines.map((l, i) => {
          const at = l.indexOf(": ");
          return (
            <li key={i}>
              {at > 0 ? (
                <>
                  <b>{l.slice(0, at)}</b>
                  {l.slice(at)}
                </>
              ) : (
                l
              )}
            </li>
          );
        })}
      </ul>
    </details>
  );
}
