import "server-only";
import Link from "next/link";
import { Md } from "./Md";
import { Weave, Pillars, ElementBars, Calendar, SalCard, type Card, type ElStyle } from "./parts";

const EL_STYLE: Record<string, ElStyle> = { 종합사주: "h", 연애운: "vbar-love", 직장운: "line-work", 재물운: "vbar-money" };
import { MOCK, frontText, challengeCopy, salMeaningData, salGroups, type UiCopy } from "./copy";
import { fill } from "@/lib/text";
import { sowellaChallengeUrl, sowellaLanternUrl } from "@/lib/challenge";
import { BANNER_FILE, TEST_SLUGS, slugOf, testName, type TestName, flowPath } from "@/lib/tests";
import type { SajuPage, StoredResult } from "@/lib/types";
import type { AreaPage } from "@/lib/engine";
import { boldFirstSentence, boldSentenceAt, dots, endDot, fillJosa, monthsText, pickBySeed, salKo, splitSalSummary, withTopic } from "@/lib/resultView";

// 결제가 확인된 결과(또는 무료 1~3쪽)의 쪽 본문. 결제 전 유료 쪽은 Locked.tsx만 그리며, 이 파일의 컴포넌트는 부르지 않는다.

/* eslint-disable @typescript-eslint/no-explicit-any */
export type Ctx = {
  id: string;
  n: number;
  r: StoredResult;
  page: SajuPage;
  ui: UiCopy;
  test: TestName;
  nick: string;
  opened: boolean;
};

const arr = <T,>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);
const str = (v: unknown) => (typeof v === "string" ? v : "");
const W = (c: Ctx, k: string) => arr<string>(c.page.weave?.[k]).map((l) => (k === "p7" ? fixMoneyType(c, l) : l));
// 예전 결과(2026-12-01 전)의 재물운 고민 맞춤은 돈 방식을 점수와 상관없이 늘 ‘월급형’으로 적었다 → 점수 1위 방식으로 바꿔 보여 준다(엔진은 고침)
function fixMoneyType(c: Ctx, l: string): string {
  const types = arr<{ name: string; score: number }>(c.page.p4?.types);
  if (!types.length || !l.includes("점이 가장 많은 ‘")) return l;
  const top = [...types].sort((a, b) => b.score - a.score)[0];
  return l.replace(/점이 가장 많은 ‘[^’]+’/, `점이 가장 많은 ‘${top.name}’`);
}
/** 이벤트 기록(개발 요청서 ②): 서버가 그린 링크에 붙이는 표시 — 누르면 components/events/ClickTracker가 보낸다. */
function evAttrs(c: Ctx, pageKey: string, name: "challenge_start" | "sowella_click", props: Record<string, string>) {
  return {
    "data-ev": name,
    "data-ev-props": JSON.stringify({ page_key: pageKey, ...props }),
    "data-ev-test": slugOf(c.test) ?? undefined,
    "data-ev-paid": String(c.r.paid === true),
    "data-ev-rid": c.id,
  };
}
const sowellaBase = () => (process.env.NEXT_PUBLIC_SOWELLA_URL || "https://app.ssolwellnesshouse.com").replace(/\/+$/, "");

/** "라벨: 내용" 한 줄 → <b>라벨:</b> 내용 */
function LabelLine({ text }: { text: string }) {
  const i = text.indexOf(":");
  if (i < 0) return <Md text={text} />;
  return (
    <>
      <b>{text.slice(0, i + 1)}</b>
      {text.slice(i + 1)}
    </>
  );
}

/* ---------------- 1쪽: 사주 결과(무료) ---------------- */
export function P1({ c }: { c: Ctx }) {
  const f = frontText().page1;
  const el = c.page.elements ?? {};
  const lines = arr<string>(el.lines);
  return (
    <>
      <Weave label={MOCK.worryLabel} lines={W(c, "p1")} />
      <p>{f.lead}</p>
      <h3>{f.pillars_h}</h3>
      <p className="hint">ⓘ {f.hints.pillars}</p>
      <Pillars pillars={c.page.pillars} labels={MOCK.pillarLabels} />
      <h3>{f.elements_h}</h3>
      <p className="hint">ⓘ {f.hints.elements}</p>
      <ElementBars items={arr(el.items)} style={EL_STYLE[c.test] ?? "h"} />
      {lines.length > 0 && (
        <p>
          <Md text={`**${lines[0]}** ${lines.slice(1).join(" ")}`.trim()} />
        </p>
      )}
      <h3>{f.badges_h}</h3>
      <p className="hint">ⓘ {f.hints.badges}</p>
      <FocusSals c={c} />
      <p className="sub">{f.badges_note}</p>
      <p className="sub">
        <Link href={`/about-sal/1?next=${encodeURIComponent(`/result/${c.id}/1`)}&test=${slugOf(c.test) ?? "total"}`} style={{ textDecoration: "underline", color: "inherit" }}>
          {str(c.ui.pages?.[0]?.sal_intro_link) || MOCK.salIntroLink}
        </Link>
      </p>
    </>
  );
}

/* ---------------- 2쪽: 당신은 이런 사람일 거예요(무료) ---------------- */
/* 줄글 쪽(대표님 2026-12-01 확인 — 엔진 v1.20.1 ui_copy.layout.prose_pages): 연애운·직장운·재물운의 2·4·5·13쪽은 목록 대신 엔진이 이어 둔 문단으로. 종합사주는 목록 그대로. */
function isProse(c: Ctx, key: string): boolean {
  return arr<string>((c.ui as any)?.layout?.prose_pages?.[c.test]).includes(key);
}
// 줄글 문단도 목록 쪽과 같이 문단마다 첫 문장을 굵게(대표님 2026-12-04: 재물운 등 줄글 쪽에서 굵게가 빠져 있었음)
function Paras({ list }: { list: unknown }) {
  return (
    <>
      {arr<string>(list)
        .filter((t) => str(t).trim())
        .map((t, i) => (
          <p key={i}>
            <Md text={boldFirstSentence(t)} />
          </p>
        ))}
    </>
  );
}

export function P2({ c, traitTitle }: { c: Ctx; traitTitle: string }) {
  const f = frontText().page2;
  const dp = c.page.dayPillar ?? {};
  const ch = c.page.character ?? {};
  const story = str(ch.story).match(/[^.!?]+[.!?]+/g) ?? [];
  const stemHz = dp.hz ? [...str(dp.hz)][0] : "";
  const elOf: Record<string, string> = { 甲: "목", 乙: "목", 丙: "화", 丁: "화", 戊: "토", 己: "토", 庚: "금", 辛: "금", 壬: "수", 癸: "수" };
  return (
    <>
      <h3>{f.pillar_h}</h3>
      {dp.lead && (
        <p>
          <b>{dp.lead}</b>
        </p>
      )}
      {ch.char && (
        <div className="hero">
          <div className="avatar">
            <span className={`ch c-${elOf[stemHz] ?? "토"}`} style={{ fontSize: 26 }}>
              {stemHz}
            </span>
          </div>
          <p>
            <b>
              {dp.stemName} · {ch.char}
            </b>
            {story[1] && (
              <>
                <br />
                {story[1].trim()}
              </>
            )}
          </p>
        </div>
      )}
      {arr<string>(dp.lines).map((l, i) => (
        <p key={i}>
          <Md text={l} />
        </p>
      ))}
      {dp.note && <p className="sub">{dp.note}</p>}
      {arr<any>(c.page.traits).length > 0 && <h3>{traitTitle}</h3>}
      {isProse(c, "p2") && arr<string>(c.page.traitsProse).length > 0 ? (
        <Paras list={c.page.traitsProse} />
      ) : (
        arr<any>(c.page.traits).map((t, i) => (
          <p key={i}>
            <Md text={boldFirstSentence(str(t.text))} />
          </p>
        ))
      )}
    </>
  );
}

/* ---------------- 3쪽: 살로 돌아보는 2026년(무료) ---------------- */
export function P3({ c }: { c: Ctx }) {
  const merged = arr<{ kind: string; text: string }>(c.page.retro?.merged);
  const of = (k: string) => merged.filter((m) => m.kind === k).map((m) => m.text);
  // 엔진 글은 2쪽 뒤에 이어 붙던 시절의 '그런데 2026년…'으로 시작한다. 3쪽 맨 앞이라 '그런데'를 뺀다(패키지 예시 리포트 3쪽과 같게).
  const lead = of("lead").map((t, i) => (i === 0 ? t.replace(/^그런데\s+/, "") : t));
  const worry = of("worry");
  const ack = of("ack");
  const saju = of("saju");
  const tail = of("tail");
  return (
    <>
      {lead.map((t, i) => (
        <p key={`l${i}`}>
          <Md text={boldFirstSentence(t)} />
        </p>
      ))}
      {worry.length > 0 && (
        <p>
          <Md text={worry.join(" ")} />
        </p>
      )}
      {ack.map((t, i) => (
        <p key={`a${i}`}>
          <b>{t}</b>
        </p>
      ))}
      {saju.length > 0 && (
        <p>
          <Md text={saju.join(" ")} />
        </p>
      )}
      {tail.map((t, i) => (
        <p className="sub" key={`t${i}`}>
          {t}
        </p>
      ))}
      <Weave label={MOCK.worryLabel} lines={W(c, "p3")} />
      {W(c, "p3look").map((t, i) => (
        <p key={`k${i}`}>
          <Md text={t} />
        </p>
      ))}
      {/* 엔진 v1.21.0(ui_copy.layout.p3_end_teaser): 3쪽 맨 아래 예고 한 줄(굵게). 고민 글이 없거나 값이 없으면 보이지 않는다. */}
      {p3EndTeaser(c) && (
        <p>
          <b>{p3EndTeaser(c)}</b>
        </p>
      )}
    </>
  );
}

function p3EndTeaser(c: Ctx): string {
  const t = (c.page.weave as { teaser?: { p3end?: unknown } } | undefined)?.teaser?.p3end;
  return typeof t === "string" ? t.trim() : "";
}

/* ---------------- 4쪽: 성향(p3b) ---------------- */
export function P3b({ c }: { c: Ctx }) {
  const v = c.page.values ?? {};
  return (
    <>
      {arr<string>(v.summary).length > 0 && (
        <div className="sumbox">
          <em>{MOCK.summaryLabel}</em>
          <ul>
            {arr<string>(v.summary).map((s, i) => (
              <li key={i}>
                <Md text={s} />
              </li>
            ))}
          </ul>
        </div>
      )}
      {isProse(c, "p3b") && arr<string>(v.prose).length > 0 ? (
        <Paras list={arr<string>(v.prose).slice(0, 1)} />
      ) : (
      <ul>
        {arr<{ label: string; text: string }>(v.lines).map((l, i) => {
          const { text, tag } = valueLine(l);
          return (
            <li key={i}>
              <b>{text}</b>
              {tag && ` (${tag})` /* 다섯 기운이 고른 사람은 이름표가 비어 있다 — 빈 괄호를 보이지 않게(대표님 2026-12-04) */}
            </li>
          );
        })}
      </ul>
      )}
    </>
  );
}

/** 4쪽 '한눈에 보기' 아래 줄(대표님 2026-12-04): '사람을 대할 때, 겉으로는(월주의 글자, 정인)' 같은 이름표는
 *  상황을 문장 앞으로 빼고('사람을 대할 때, 처음 만난…') 괄호에는 용어(정인)만. 겉 · 속(월주 · 일주)의 뜻은 아래 용어 상자에서 푼다. */
function valueLine(l: { label: string; text: string }): { text: string; tag: string } {
  const label = str(l.label).trim();
  const m = label.match(/^(.+?),\s*(?:겉|속)으로는\s*\((?:연주|월주|일주|시주)의 글자,\s*(.+)\)$/);
  if (m) return { text: `${m[1]}, ${str(l.text)}`, tag: m[2].trim() };
  return { text: str(l.text), tag: label };
}

/* ---------------- 5쪽: 살로 본 ○○ 가치관(p3c) ---------------- */
type SalLine = { sal?: string; salName: string; easy: string; text: string };
function groupSalLines(lines: SalLine[]): [string, SalLine[]][] {
  const groups = salGroups();
  const nameOf = (l: SalLine) => str(l.sal) || str(l.salName).replace(/살$/, "");
  const used = new Set<SalLine>();
  const out: [string, SalLine[]][] = [];
  for (const [g, names] of Object.entries(groups)) {
    const xs = lines.filter((l) => !used.has(l) && (names.includes(nameOf(l)) || names.includes(str(l.salName))));
    xs.forEach((l) => used.add(l));
    if (xs.length) out.push([g, xs]);
  }
  const rest = lines.filter((l) => !used.has(l));
  if (rest.length) out.push(["그 밖에", rest]);
  return out;
}
export function P3c({ c }: { c: Ctx }) {
  const v = c.page.values ?? {};
  return (
    <>
      {arr<string>(v.salSummary).length > 0 && (
        <div className="sumbox">
          <em>{MOCK.summaryLabel}</em>
          <ul>
            {splitSalSummary(arr<string>(v.salSummary))
              // 예전 결과의 정록 '생활 단단히 꾸리기'(대표님 2026-11-30: 세 표현을 섞어서 — 새 결과는 엔진이 고름)
              .map((t) => t.replace("생활 단단히 꾸리기", pickBySeed(["꾸준한 수입 만들기", "내 힘으로 안정 지키기", "스스로 벌어 살림 꾸리기"], c.id) ?? "꾸준한 수입 만들기"))
              .map((s, i) => (
              <li key={i}>
                <Md text={s} />
              </li>
            ))}
          </ul>
        </div>
      )}
      {isProse(c, "p3c") && arr<string>(v.prose).length > 1 ? (
        <Paras list={arr<string>(v.prose).slice(1)} />
      ) : (
        // 살 줄을 요약 상자와 같은 묶음(사람 사이에서 · 일을 해낼 때 · 변화와 기회 앞에서)으로 나눠 소제목 아래에(대표님 2026-12-04).
        // 묶음에 없는 살은 마지막 '그 밖에'로 — 빠뜨리지 않는다.
        groupSalLines(arr<SalLine>(v.salLines)).map(([g, lines]) => (
          <div key={g}>
            <h3>{g}</h3>
            <ul>
              {lines.map((l, i) => (
                <li key={i}>
                  {/* 살 이름을 주어로 맨 앞에(대표님 2026-11-30) */}
                  <b>{withTopic(l.salName)}</b> {l.text.replace("‘너무 느긋하다’", "‘너무 낙관적이다’") /* 예전 결과의 태극귀인 문장(엔진은 2026-11-30에 고침) */}
                  {str(l.easy).trim() && ` (${str(l.easy).trim()})`}
                </li>
              ))}
            </ul>
          </div>
        ))
      )}
    </>
  );
}

/* ---------------- 6쪽: 강점을 살리는 방식(p7) — 테스트마다 다름 ---------------- */
export function P7({ c }: { c: Ctx }) {
  const p4 = c.page.p4 ?? {};
  let body: React.ReactNode = null;
  if (c.test === "직장운") {
    const m = MOCK.career;
    body = (
      <>
        <h3>{m.h1}</h3>
        <table>
          <tbody>
            <tr>
              <th>{m.th[0]}</th>
              <th>{m.th[1]}</th>
            </tr>
            {arr<any>(p4.dims).map((d) => (
              <tr key={d.k}>
                <td>{d.name}</td>
                <td>{dots(d.dots)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {p4.summary && (
          <div className="box">
            <b>{p4.summary}</b>
            {m.best}
            {arr<string>(p4.summaryExamples).map((x, i) => (
              <span key={i}>
                <br />
                {x}
              </span>
            ))}
          </div>
        )}
        {p4.caution && (
          <>
            <h3>② {p4.cautionTitle}</h3>
            <p>
              <Md text={boldFirstSentence(p4.caution)} />
            </p>
          </>
        )}
        {p4.tire && (
          <>
            <h3>{m.h3}</h3>
            <p>
              <b>{endDot(p4.tire)}</b>
            </p>
          </>
        )}
        {arr<any>(p4.tiers).map((t, i) => (
          <div key={i}>
            <h3>{t.label}</h3>
            <p>
              <b>{t.why}</b>
            </p>
            <ul>
              {arr<string>(t.fields).map((f) => (
                <li key={f}>{f}</li>
              ))}
            </ul>
          </div>
        ))}
      </>
    );
  } else if (c.test === "연애운") {
    const m = MOCK.love;
    body = (
      <>
        <h3>{m.h1}</h3>
        <ul>
          {arr<any>(p4.modes).map((x) => (
            <li key={x.k}>
              <b>{x.k}:</b> {x.text}
            </li>
          ))}
        </ul>
        {p4.avoid && (
          <>
            <h3>{m.h2}</h3>
            <p>
              <b>{endDot(p4.avoid)}</b>
            </p>
          </>
        )}
        {arr<any>(p4.need).length > 0 && (
          <>
            <h3>{m.h3}</h3>
            <table>
              <tbody>
                <tr>
                  <th>{m.th[0]}</th>
                  <th>{m.th[1]}</th>
                </tr>
                {arr<any>(p4.need).map((x, i) => (
                  <tr key={i}>
                    <td>{x.mine}</td>
                    <td>{x.partner}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}
        {arr<any>(p4.place).length > 0 && (
          <>
            <h3>{m.h4}</h3>
            <ul>
              {arr<any>(p4.place).map((x, i) => (
                <li key={i}>
                  <b>{x.text}</b>
                  {x.why ? ` — ${x.why}` : ""}
                </li>
              ))}
            </ul>
          </>
        )}
      </>
    );
  } else if (c.test === "재물운") {
    const m = MOCK.money;
    body = (
      <>
        <h3>{m.h1}</h3>
        <table>
          <tbody>
            <tr>
              {m.th.map((h) => (
                <th key={h}>{h}</th>
              ))}
            </tr>
            {arr<any>(p4.types).map((t) => (
              <tr key={t.k}>
                <td>{t.name}</td>
                <td>{dots(t.dots)}</td>
                <td>{t.why}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {p4.structure && (
          <div className="box">
            <b>{p4.structure}</b>
          </div>
        )}
        <h3>{m.h2}</h3>
        <ul>
          {arr<any>(p4.leaks).map((x, i) => (
            <li key={i}>
              <b>{x.text}</b>
              {x.why ? ` — ${x.why}` : ""}
            </li>
          ))}
        </ul>
        {arr<any>(p4.side).length > 0 && (
          <>
            <h3>{m.h3}</h3>
            <ul>
              {arr<any>(p4.side).map((x, i) => (
                <li key={i}>
                  <b>{x.sal}:</b> {x.line}
                </li>
              ))}
            </ul>
          </>
        )}
        {p4.save && (
          <>
            <h3>{m.h4}</h3>
            <p>
              <b>{p4.save}</b>
            </p>
          </>
        )}
        {p4.smallPrint && (
          <p className="sub">
            {MOCK.financeMark}
            {p4.smallPrint}
          </p>
        )}
      </>
    );
  } else {
    const m = MOCK.total;
    const love = p4.연애 ?? {};
    const job = p4.직장 ?? {};
    const money = p4.재물 ?? {};
    const rel = p4.관계 ?? {};
    body = (
      <>
        <h3>{m.areas.연애}</h3>
        <ul>
          {love.line && (
            <li>
              <Md text={boldFirstSentence(love.line)} />
            </li>
          )}
          {love.partner && (
            <li>
              <b>{m.partner}</b> {love.partner}
            </li>
          )}
          {love.place && (
            <li>
              <b>{m.place}</b> {love.place}
            </li>
          )}
        </ul>
        <h3>{m.areas.직장}</h3>
        <ul>
          {job.line && (
            <li>
              <b>{job.line}</b>
            </li>
          )}
          {job.tire && (
            <li>
              {m.care} {endDot(job.tire)}
            </li>
          )}
          {job.field && (
            <li>
              <b>{m.field}</b> {job.field}
            </li>
          )}
        </ul>
        <h3>{m.areas.재물}</h3>
        <ul>
          {money.line && (
            <li>
              <b>{money.line}</b>
            </li>
          )}
          {money.leak && (
            <li>
              {m.care} {money.leak}
            </li>
          )}
          {money.save && (
            <li>
              <b>{m.save}</b> {money.save}
            </li>
          )}
        </ul>
        <h3>{m.areas.관계}</h3>
        <ul>
          {rel.line && (
            <li>
              <b>{rel.line}</b>
            </li>
          )}
          {rel.help && (
            <li>
              <b>{m.partner}</b> {rel.help}
            </li>
          )}
          {rel.care && (
            <li>
              {m.care} {endDot(rel.care)}
            </li>
          )}
        </ul>
        {money.smallPrint && (
          <p className="sub">
            {MOCK.financeMark}
            {money.smallPrint}
          </p>
        )}
      </>
    );
  }
  return (
    <>
      {body}
      <Weave label={MOCK.worryLabel} lines={[...W(c, "p7"), ...W(c, "p7b")]} />
    </>
  );
}

/* ---------------- 대표 살 쪽(p4 · sal2 · sal3) ---------------- */
function cardLabels(c: Ctx): string[] {
  return arr<string>(c.ui.sal_card?.show).map((s) => s.replace(/\(.*\)$/, "").replace("{테스트}", c.test));
}

export function SalPage({ c, rank }: { c: Ctx; rank: 0 | 1 | 2 }) {
  const cards = arr<Card>(c.page.cards);
  const card = cards[rank];
  const marks = ["①", "②", "③"];
  const p6 = arr<string[]>(c.page.weave?.p6)[rank] ?? [];
  const p6title = arr<string>(c.page.weave?.p6title)[rank];
  const kp = c.ui.key_page ?? {};
  const keyPage = rank === 0;
  const easyOf = (name: string) => str(c.page.sals?.[name]?.easy);
  return (
    <>
      {/* 결제 뒤에는 카드를 뒤집는 연출 없이 바로 보고서 내용을 보여 준다(대표님 2026-11-27) */}
      {keyPage && (
        <>
          <h3>{str(c.ui.pages?.find((p: any) => p.key === "p4")?.rep_title)}</h3>
          <div className="reprow">
            {cards.slice(0, 3).map((x, i) => (
              <div className="sal" key={x.name}>
                <em>{i + 1}위</em>
                <b>{x.name}</b>
                <small>{easyOf(x.name)}</small>
              </div>
            ))}
          </div>
          {card && kp.opened_line && (
            <p>
              <Md text={fillJosa(fill(kp.opened_line, { nickname: c.nick }), { sal: card.name })} />
            </p>
          )}
        </>
      )}
      {card && <SalCard card={card} mark={marks[rank]} labels={cardLabels(c)} />}
      {p6.length > 0 && <Weave label={`${MOCK.worryLabel}${p6title ? ` · ${p6title}` : ""}`} lines={p6} />}
    </>
  );
}

/* ---------------- 10쪽: 2027년 한 해와 열두 달(p5) ---------------- */
export function P5({ c }: { c: Ctx }) {
  const cell = c.ui.calendar_cell ?? {};
  const labels: Record<number, string> = {};
  for (const m of arr<any>(c.page.months)) labels[m.month] = m.label;
  const marks: Record<number, string> = {};
  const raw = c.page.weave?.marks;
  if (raw && typeof raw === "object") for (const [k, v] of Object.entries(raw)) if (typeof v === "string") marks[Number(k)] = v;
  const reps = arr<Card>(c.page.cards).map((x) => x.name);
  const daeun = str(c.page.year?.daeun?.line);
  return (
    <>
      {daeun && (
        <p>
          <Md text={boldSentenceAt(daeun, 1)} />
        </p>
      )}
      <Calendar
        calendar={arr(c.page.calendar)}
        labels={labels}
        reps={reps}
        marks={marks}
        shakenLabel={str(cell.shaken_label) || "부딪힘"}
        join={str(cell.join) || ", "}
      />
      <Weave label={MOCK.worryLabel} lines={W(c, "p5")} />
    </>
  );
}

/* ---------------- 11쪽: 언제 움직일까(p8) ---------------- */
export function P8({ c }: { c: Ctx }) {
  const h = c.page.halves ?? {};
  const p5 = c.page.p5 ?? {};
  const monthsOf = (list: unknown) => monthsText(arr<any>(list).map((x) => (typeof x === "number" ? x : x.month)));
  let extra: React.ReactNode = null;
  if (c.test === "직장운") {
    extra = (
      <>
        {arr<number>(p5.avoid).length > 0 && (
          <>
            <h3>{MOCK.careerAvoidH}</h3>
            <p>
              <b>{monthsText(arr<number>(p5.avoid))}</b> — {arr<string>(p5.avoidWhy).join(" ")}
            </p>
          </>
        )}
        {arr<any>(p5.recognitionLines).length > 0 && (
          <>
            <h3>{MOCK.careerRecogH}</h3>
            <ul>
              {arr<any>(p5.recognitionLines).map((x, i) => (
                <li key={i}>
                  <b>{monthsText(arr<number>(x.months))}:</b> {x.why} {x.gain}
                </li>
              ))}
            </ul>
          </>
        )}
      </>
    );
  } else if (c.test === "연애운" || c.test === "재물운") {
    const rows = (c.test === "연애운" ? MOCK.loveRows : MOCK.moneyRows).filter(([k]) => arr(p5[k]).length > 0);
    extra = (
      <>
        {rows.length > 0 && <h3>{MOCK.monthlyH}</h3>}
        <ul>
          {rows.map(([k, label]) => (
            <li key={k}>
              <b>{str(p5.labels?.[k]) || label}:</b> {monthsOf(p5[k])}
            </li>
          ))}
        </ul>
        {c.test === "연애운" && p5.theirMind && <div className="box">{str(p5.theirMind).replace("서아님의 연애 자리", `${c.nick}님의 연애 자리`) /* 예전 결과에 예시 이름이 박혀 저장됨(엔진은 2026-12-01에 고침) */}</div>}
      </>
    );
  }
  return (
    <>
      <h3>{MOCK.halvesH}</h3>
      {h.head && (
        <p>
          <b>{h.head}</b> {[h.why, h.tip].filter(Boolean).join(" ")}
        </p>
      )}
      <ul>
        {arr<string>(h.rows).map((r, i) => (
          <li key={i}>
            <LabelLine text={r} />
          </li>
        ))}
      </ul>
      {extra}
      <div className="box">{fill(MOCK.choiceNote, { nickname: c.nick })}</div>
      <Weave label={MOCK.worryLabel} lines={W(c, "p8")} />
    </>
  );
}

/* ---------------- 12쪽: 움직이는 날짜와 이유(p8b) ---------------- */
export function P8b({ c }: { c: Ctx }) {
  const p5 = c.page.p5 ?? {};
  const prose: Record<string, string> | null = isProse(c, "p8b") && p5.prose && typeof p5.prose === "object" ? p5.prose : null;
  // 결혼한 사이 · 사귀는 중이면 엔진이 칸 이름을 바꿔 둔다(p5.labels, 예: ‘배우자와 대화를 나누기 좋은 달’)
  const labelOf = (k: string, fallback: string) => str(p5.labels?.[k]) || fallback;
  const whenOf = (m: number, given?: string) => given || str(arr<any>(c.page.months).find((x) => x.month === m)?.when) || `${m}월`;
  const MonthList = ({ list }: { list: any[] }) => (
    <ul>
      {list.map((x, i) => (
        <li key={i}>
          <b>{whenOf(x.month, x.when)}:</b> {x.why}
        </li>
      ))}
    </ul>
  );
  if (c.test === "직장운") {
    const steps = arr<any>(p5.steps);
    const seen = new Set<string>();
    const fresh = (lines: string[]) => lines.filter((l) => (seen.has(l) ? false : (seen.add(l), true)));
    return (
      <>
        {steps.length > 0 && (
          <p>
            <b>{steps.map((s) => `${s.step} ${s.monthsText}`).join(" → ")}</b>
          </p>
        )}
        {steps.map((s, i) => (
          <div key={i}>
            <h3>
              {s.step} — {s.when}
            </h3>
            {prose && str(prose[s.step]) ? (
              <p>
                <Md text={boldFirstSentence(str(prose[s.step]))} />
              </p>
            ) : (
            <ul>
              {fresh(arr<string>(s.why)).map((l, j) => (
                <li key={j}>{l}</li>
              ))}
            </ul>
            )}
          </div>
        ))}
        {p5.early && (
          <>
            <h3>
              {MOCK.careerEarlyH} — {p5.early.when}
            </h3>
            {prose && str(prose.early) ? (
              <p>
                <Md text={boldFirstSentence(str(prose.early))} />
              </p>
            ) : (
            <ul>
              {arr<string>(p5.early.why)
                .filter((l) => !l.includes(MOCK.careerEarlyH))
                .map((l, j) => (
                  <li key={j}>{l}</li>
                ))}
            </ul>
            )}
          </>
        )}
      </>
    );
  }
  if (c.test === "연애운" || c.test === "재물운") {
    const rows = (c.test === "연애운" ? MOCK.loveRows : MOCK.moneyRows).filter(([k]) => arr(p5[k]).length > 0);
    return (
      <>
        {rows.map(([k, label]) => (
          <div key={k}>
            <h3>{labelOf(k, label)}</h3>
            {prose && str(prose[k]) ? (
              <p>
                <Md text={boldFirstSentence(str(prose[k]))} />
              </p>
            ) : (
              <MonthList list={arr(p5[k]).slice(0, 3)} />
            )}
          </div>
        ))}
      </>
    );
  }
  const areas = Object.keys(MOCK.total.areas).filter((a) => arr(p5[a]).length > 0);
  return (
    <>
      <h3>{MOCK.totalAreasH}</h3>
      <ul>
        {areas.map((a) => (
          <li key={a}>
            <b>{MOCK.total.areas[a]}:</b> {monthsText(arr<number>(p5[a]))}
          </li>
        ))}
      </ul>
      {areas.map((a) => (
        <div key={a}>
          <h3>{MOCK.total.areas[a]}</h3>
          <MonthList list={arr<number>(p5[a]).slice(0, 3).map((m) => ({ month: m, why: str(p5.why?.[a]?.[m]) }))} />
        </div>
      ))}
    </>
  );
}

/* ---------------- 13쪽: 내 살을 강점으로 만드는 활용법(p9) — 작심삼일 챌린지 ---------------- */
export function P9({ c }: { c: Ctx }) {
  const cc = challengeCopy();
  const ch = c.page.challenge ?? {};
  const days = arr<any>(ch.days);
  const moneyTypes = arr<string>(ch.moneyTypes);
  // 엔진 v1.20.1: 테스트별 첫 문장(lead_*_by_test)이 있으면 그것, 없으면 예전 문장
  const leadMoney = str((cc as any).lead_money_by_test?.[c.test]) || str(cc.lead_money);
  const leadSaju = str((cc as any).lead_saju_by_test?.[c.test]) || str(cc.lead_saju);
  const lead =
    c.test === "재물운" && moneyTypes.length > 0 && leadMoney
      ? fill(leadMoney, { nickname: c.nick, types: moneyTypes.join(", ") })
      : fill(leadSaju, { nickname: c.nick, sals: arr<Card>(c.page.cards).slice(0, 3).map((x) => salKo(x.name)).join(", ") });
  return (
    <>
      {days.length > 0 && (
        <div className="cres">
          {lead && <p className="csub">{lead}</p>}
          {days.map((d, i) => (
            <div className="cday" key={i}>
              <div className="cbadge">{fill(MOCK.dayBadge, { n: d.day ?? i + 1 })}</div>
              <div className="ctxt">
                <i>{[d.kind, ...(i > 0 ? arr<string>(d.sals) : [])].filter(Boolean).join(" · ")}</i>
                <b>{d.text}</b>
                {i === 0 && d.detail && <span className="cdet">{d.detail}</span>}
                {i > 0 && d.why && <em>{d.why}</em>}
              </div>
            </div>
          ))}
          {(ch.week || ch.month) && (
            <div className="clater">
              <h4>{cc.later_title}</h4>
              {ch.week?.text && (
                <div>
                  <em>{cc.week_label}</em>
                  {ch.week.text}
                </div>
              )}
              {ch.month?.text && (
                <div>
                  <em>{cc.month_label}</em>
                  {[ch.month.when, ch.month.text].filter(Boolean).join(" ")}
                </div>
              )}
            </div>
          )}
          {cc.share && <p className="cshare">{cc.share}</p>}
          {/* 대표님 2026-11-30: [3일 챌린지 시작하기] 버튼 대신 '쏠 작심삼일 챌린지' 배너 — 누르면 쏘웰라 AI 작심삼일 챌린지로 */}
          <a href={sowellaChallengeUrl(c.id)} aria-label={MOCK.challengeAlt} {...evAttrs(c, "p9", "challenge_start", {})}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className="banimg" alt={MOCK.challengeAlt} src={MOCK.challengeImg} />
          </a>
          {cc.cta_note && <p className="cnote">{cc.cta_note}</p>}
        </div>
      )}
      {/* 예전 용어 상자는 쪽마다 붙는 용어 상자(TermBox)로 옮김(대표님 2026-12-04) */}
    </>
  );
}

/* ---------------- 14쪽: 쏘웰라 AI와 이어서 이야기하기(p10) ---------------- */
export function P10({ c }: { c: Ctx }) {
  const cta = c.ui.cta_chat ?? {};
  const chat = cta.chat ?? {};
  const cc = challengeCopy();
  const xs = c.ui.cross_sell ?? {};
  const day2 = str(arr<any>(c.page.challenge?.days)[1]?.text);
  const me = pickBySeed(arr<string>(chat.user_random), c.id);
  const others = TEST_SLUGS.filter((s) => testName(s) !== c.test);
  return (
    <>
      {/* 대표님 2026-11-30: 고민 맞춤 상자 없음. 순서 = 풍등 배너(누르면 쏘웰라 AI 풍등 날리기) → 풍등 설명('쏘웰라 AI에서' 앞에서 줄바꿈)
          → 쏘웰라 AI 대화 예시 → 쏘웰라 AI 소개 → [쏘웰라 AI 3일 무료로 시작하기] */}
      {cc.lantern && (
        <div className="lantern">
          <a href={sowellaLanternUrl(c.id)} aria-label={MOCK.lanternAlt} {...evAttrs(c, "p10", "sowella_click", { target: "lantern" })}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className="banimg" alt={MOCK.lanternAlt} src={MOCK.lanternImg} />
          </a>
          <b style={{ whiteSpace: "pre-line" }}>{cc.lantern.replace(/\s*쏘웰라 AI에서/, "\n쏘웰라 AI에서")}</b>
        </div>
      )}
      {chat.sowella && day2 && (
        <div className="chat">
          <div className="cb sw">
            <i>{MOCK.sowellaName}</i>
            {fill(chat.sowella, { nickname: c.nick, challenge: day2 })}
          </div>
          {me && <div className="cb me">{me}</div>}
        </div>
      )}
      {cta.body && (
        <p>
          <Md text={boldFirstSentence(cta.body)} />
        </p>
      )}
      <a className="btn" href={sowellaBase()} {...evAttrs(c, "p10", "sowella_click", { target: "chat" })}>
        {cta.button}
      </a>
      {xs.title && <h3>{xs.title}</h3>}
      {others.map((s) => (
        <Link key={s} href={flowPath(s)}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="banimg" src={BANNER_FILE[s]} alt={str(xs.lines?.[testName(s)])} />
        </Link>
      ))}
    </>
  );
}

/* ---------------- 영역 쪽(v1.19 — 연애 · 일 · 돈 · 관계, key pa_*) ---------------- */
// 설계 문서 v1.19.1: lead[]·paras[] = 굵은 첫 문장(b) + 이어지는 글(t). 소제목 아래 해 볼 것(acts), 힘들어하는 부분(hard[0] 굵게 + 나머지 이어서), 그럴 땐 이렇게(cope).
// 종합사주 연애 쪽 맨 아래에는 예전 6쪽의 고민 맞춤(weave.p7 + p7b, 있을 때만), 종합사주 돈 쪽 맨 아래에는 금융 결정 안내.
const AREA_OPENING: Record<string, string> = {
  pa_love: "연애에서 드러나는 강점",
  pa_work: "일에서 드러나는 강점",
  pa_money: "돈 관리에서 드러나는 강점",
  pa_rel: "사람 사이에서 드러나는 강점",
};
export function PA({ c, area, moneyNote }: { c: Ctx; area: AreaPage | null; moneyNote: string }) {
  if (!area) return <p className="sub">이 쪽 내용을 불러오지 못했어요. 잠시 뒤 다시 열어 주세요.</p>;
  const total = c.test === "종합사주";
  const [hard0, ...hardRest] = area.hard ?? [];
  // 첫 문단 앞 소제목(대표님 2026-11-30: 그림 아래 바로 '{닉네임}님은 …'으로 시작해 갑작스러움)
  const opening = AREA_OPENING[area.key];
  return (
    <>
      {opening && <h3>{opening}</h3>}
      {[...(area.lead ?? []), ...(area.paras ?? [])].map((x, i) => (
        <p key={i}>
          <b>{x.b}</b> {x.t}
        </p>
      ))}
      {area.acts?.length > 0 && (
        <>
          <h3>{area.labels?.act}</h3>
          <ul>
            {area.acts.map((a, i) => (
              <li key={i}>{a}</li>
            ))}
          </ul>
        </>
      )}
      {hard0 && (
        <>
          <h3>{area.labels?.hard}</h3>
          <p>
            <b>{hard0}</b> {hardRest.join(" ")}
          </p>
        </>
      )}
      {area.cope?.length > 0 && (
        <>
          <h3>{area.labels?.cope}</h3>
          <ul>
            {area.cope.map((a, i) => (
              <li key={i}>{a}</li>
            ))}
          </ul>
        </>
      )}
      {total && area.key === "pa_love" && <Weave label={MOCK.worryLabel} lines={[...W(c, "p7"), ...W(c, "p7b")]} />}
      {total && area.key === "pa_money" && moneyNote && <p className="foot">ⓘ {moneyNote}</p>}
    </>
  );
}

/* ---------------- 1쪽 '내가 가진 살' — 세부사주(연애·직장·재물운)는 그 운에서 중점적으로 보는 살을 먼저(대표님 2026-11-30) ---------------- */
// 중점 살은 살 소개 3장 '{테스트}에서 중점적으로 보는 것'(설계 패키지)에 적힌 살 그대로. 종합사주는 예전처럼 태그만.
const FOCUS_SALS: Record<string, string[]> = { 연애운: ["도화", "홍염"], 직장운: ["역마", "현침", "장성"], 재물운: ["정록"] };
const FOCUS_TONE: Record<string, string> = { 연애운: "love", 직장운: "work", 재물운: "money" };
const badgeName = (b: string) => b.replace(/^#/, "").replace(/\s*강함$/, "").trim();
function FocusSals({ c }: { c: Ctx }) {
  const badges = arr<string>(c.page.badges);
  const focus = FOCUS_SALS[c.test] ?? [];
  const mine = badges.filter((b) => focus.includes(badgeName(b)));
  const rest = focus.length ? badges.filter((b) => !mine.includes(b)) : badges;
  const easy = new Map(salMeaningData().map((m) => [m.살, m.쉬운_이름]));
  return (
    <>
      {mine.length > 0 && (
        <div className={`fsals ${FOCUS_TONE[c.test] ?? ""}`}>
          <em>{c.test}에서 중점적으로 보는 살</em>
          {mine.map((b) => {
            const n = badgeName(b);
            return (
              <div className="fsal" key={b}>
                <b>{salKo(n)}</b>
                <span>{easy.get(n) ?? ""}</span>
                {/강함/.test(b) && <small>강함</small>}
              </div>
            );
          })}
        </div>
      )}
      <div className="badges">
        {rest.map((b) => (
          <span key={b} className={`badge${/강함/.test(b) ? " strong" : ""}`}>
            {b}
          </span>
        ))}
      </div>
    </>
  );
}
