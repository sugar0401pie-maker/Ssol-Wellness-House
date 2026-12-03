import Link from "next/link";
import KakaoShareButton from "./KakaoShareButton";
import { Md, MdLines } from "./Md";
import { boldFirstSentence, STEM, BRANCH, gradeClass, ganjiHanja } from "@/lib/resultView";

// 결과 쪽에서 함께 쓰는 작은 조각들(서버 컴포넌트).

/** 고민 맞춤 상자(.wv). 첫 줄의 첫 문장은 굵게(ui_copy.style.worry_box.first_line). 줄이 없으면 그리지 않는다. */
export function Weave({ label, lines }: { label: string; lines: readonly string[] | null | undefined }) {
  const ls = (lines ?? []).filter((l) => typeof l === "string" && l.trim());
  if (ls.length === 0) return null;
  return (
    <div className="wv">
      <em>{label}</em>
      <MdLines lines={[boldFirstSentence(ls[0]), ...ls.slice(1)]} />
    </div>
  );
}

/** 쪽 위 띠: "N / 14" + 무료/유료. */
export function PageHead({ n, total, access }: { n: number; total: number; access: string }) {
  return (
    <div className="ph">
      <span>
        {n} / {total}
      </span>
      <span className={`acc ${access === "무료" ? "free" : "paid"}`}>{access}</span>
    </div>
  );
}

/** 이전/다음 — 쪽마다 자기 주소(팝업 없음). */
// 쪽 넘기기: [이전](1/3) [다음](2/3). 가운데 'n / 전체'는 없앤다 — 쪽 번호는 맨 위에 이미 있다(대표님 2026-11-30).
// 첫 쪽은 [다음]만, 마지막 쪽은 [이전]만 한 줄 가득.
export function PageNav({ id, n, total }: { id: string; n: number; total: number }) {
  const prev = n > 1;
  const next = n < total;
  return (
    <nav className={prev && next ? "rnav" : "rnav single"} aria-label="쪽 넘기기">
      {prev && (
        <Link className="rnav-prev" href={`/result/${id}/${n - 1}`}>
          이전
        </Link>
      )}
      {next && (
        <Link className="rnav-next" href={`/result/${id}/${n + 1}`}>
          다음
        </Link>
      )}
    </nav>
  );
}

/** 쪽 그림(정사각) 1장 — 주소는 lib/pageArt.ts artFor가 정한다. */
export function PageArt({ src }: { src: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img className="feed" alt="" src={src} width={720} height={720} />;
}


/** 공유 · 저장(결제 뒤 4쪽부터). 공유는 카카오 노란 버튼(ui_copy.share.button_style). */
// 결과 공유하기(바로 카카오톡) · 결과 저장하기 — 이전/다음 아래(대표님 2026-11-30)
export function ShareBar({
  id,
  n,
  save,
  kakao,
  ev,
}: {
  id: string;
  n: number;
  save: string;
  kakao: React.ComponentProps<typeof KakaoShareButton>;
  ev?: { page_key: string; paid: boolean; test: string };
}) {
  return (
    <div className="sharebar">
      <KakaoShareButton {...kakao} ev={ev ? { ...ev, resultId: id } : undefined} />
      <Link
        href={`/login?next=${encodeURIComponent(`/result/${id}/${n}`)}`}
        data-ev="save_click"
        data-ev-props={JSON.stringify({ page_key: ev?.page_key ?? "" })}
        data-ev-test={ev?.test}
        data-ev-paid={ev ? String(ev.paid) : undefined}
        data-ev-rid={id}
      >
        {save}
      </Link>
    </div>
  );
}

type Pillar = { stem: string; branch: string } | null | undefined;
/** 네 기둥(연주 · 월주 · 일주 · 시주). 시를 모르면 빈 칸. */
export function Pillars({ pillars, labels }: { pillars: Record<string, Pillar>; labels: string[] }) {
  const keys = ["year", "month", "day", "hour"];
  return (
    <div className="pillars">
      {keys.map((k, i) => {
        const p = pillars?.[k];
        const s = p ? STEM[p.stem] : undefined;
        const b = p ? BRANCH[p.branch] : undefined;
        return (
          <div className={`pil${k === "day" ? " day" : ""}`} key={k}>
            <small>{labels[i]}</small>
            <div className={`ch${s ? ` c-${s[1]}` : ""}`}>
              {s?.[0] ?? "–"}
              <i>{p?.stem ?? ""}</i>
            </div>
            <div className={`ch${b ? ` c-${b[1]}` : ""}`}>
              {b?.[0] ?? "–"}
              <i>{p?.branch ?? ""}</i>
            </div>
          </div>
        );
      })}
    </div>
  );
}

type ElItem = { el: string; name: string; count: number; me?: boolean };
/** 오행 막대. */
// 오행 그래프 모양을 테스트마다 다르게(대표님 2026-11-30): 종합사주 = 가로 막대(오행 다섯 색), 연애운 = 세로 막대(분홍),
// 직장운 = 점선 꺾은선(남색), 재물운 = 세로 막대(금색). 숫자·이름·'나' 표시는 모두 같다.
export type ElStyle = "h" | "vbar-love" | "line-work" | "vbar-money";
export function ElementBars({ items, style = "h" }: { items: ElItem[]; style?: ElStyle }) {
  const max = Math.max(1, ...items.map((x) => x.count));
  if (style === "line-work") {
    const W = 300, H = 140, padX = 30, top = 24, bottom = 30;
    const step = items.length > 1 ? (W - padX * 2) / (items.length - 1) : 0;
    const pts = items.map((x, i) => ({ x: padX + step * i, y: top + (H - top - bottom) * (1 - x.count / max), it: x }));
    return (
      <div className="elg ell" role="img" aria-label={items.map((x) => `${x.name} ${x.count}`).join(", ")}>
        <svg viewBox={`0 0 ${W} ${H}`} width="100%">
          {/* 선 아래를 남색 그라데이션으로(대표님 2026-12-01) — 위는 옅은 남색, 바닥으로 갈수록 투명 */}
          <defs>
            <linearGradient id="elWorkFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#2B3F5C" stopOpacity="0.38" />
              <stop offset="100%" stopColor="#2B3F5C" stopOpacity="0.02" />
            </linearGradient>
          </defs>
          {pts.length > 1 && <polygon points={`${pts[0].x},${H - bottom} ${pts.map((p) => `${p.x},${p.y}`).join(" ")} ${pts[pts.length - 1].x},${H - bottom}`} fill="url(#elWorkFill)" />}
          <line x1={padX - 10} x2={W - padX + 10} y1={H - bottom} y2={H - bottom} stroke="#E6DFD2" strokeWidth="1" />
          <polyline points={pts.map((p) => `${p.x},${p.y}`).join(" ")} fill="none" stroke="#7F90A8" strokeWidth="1.2" strokeDasharray="3 4" />
          {pts.map((p) => (
            <g key={p.it.el}>
              <circle cx={p.x} cy={p.y} r={p.it.me ? 3.5 : 2.5} fill={p.it.me ? "#2B3F5C" : "#fff"} stroke={p.it.me ? "#2B3F5C" : "#7F90A8"} strokeWidth="1.2" />
              <text x={p.x} y={p.y - 10} textAnchor="middle" fontSize="10.5" fontWeight="600" fill="#2B3F5C">{p.it.count}</text>
              <text x={p.x} y={H - bottom + 16} textAnchor="middle" fontSize="11" fill="#2B3F5C">{p.it.name}({p.it.el})</text>
              {p.it.me && <text x={p.x} y={H - 2} textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#2B3F5C">나</text>}
            </g>
          ))}
        </svg>
      </div>
    );
  }
  if (style === "vbar-love" || style === "vbar-money") {
    return (
      <div className={`elg elv ${style}`}>
        {items.map((x) => (
          <div className="elv-c" key={x.el}>
            <b>{x.count}</b>
            <span className="elv-t">
              <i className={x.me ? "me" : ""} style={{ height: `${Math.max(4, Math.round((x.count / max) * 100))}%` }} />
            </span>
            <span className="elv-n">
              {x.name}({x.el})
            </span>
            {x.me && <small>나</small>}
          </div>
        ))}
      </div>
    );
  }
  return (
    <div className="elg">
      {items.map((x) => (
        <div className="elr" key={x.el}>
          <span className={`eln c-${x.el}`}>
            {x.name}({x.el}){x.me && <small>나</small>}
          </span>
          <span className="elb">
            <i className={`bg-${x.el}`} style={{ width: `${Math.round((x.count / max) * 100)}%` }} />
          </span>
          <b>{x.count}</b>
        </div>
      ))}
    </div>
  );
}

type CalMonth = { month: number; pillar: string; grade: string; active?: string[]; shaken?: string[] };
/** 열두 달 달력(ui_copy.calendar_cell). 부딪힘은 대표 살만. */
export function Calendar({
  calendar,
  labels,
  reps,
  marks,
  shakenLabel,
  join,
}: {
  calendar: CalMonth[];
  labels: Record<number, string>;
  reps: string[];
  marks: Record<number, string>;
  shakenLabel: string;
  join: string;
}) {
  return (
    <div className="months">
      {calendar.map((c) => {
        const shaken = (c.shaken ?? []).filter((s) => reps.includes(s));
        return (
          <div className={`mo ${gradeClass(c.grade)}`} key={c.month}>
            <div className="mn">
              {c.month}월{marks[c.month] && <> <span className="mk">{marks[c.month]}</span></>}
            </div>
            <div className="gz">{ganjiHanja(c.pillar)}</div>
            {labels[c.month] && <div className="gr">{labels[c.month]}</div>}
            {(c.active ?? []).length > 0 && <div className="ln">{(c.active ?? []).slice(0, 3).join(join)}</div>}
            {shaken.length > 0 && (
              <div className="sh">
                {shakenLabel}: {shaken.join(join)}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

/** 살 카드(어디에 있나요 · 어떤 힘인가요 · 도움이 되나요 · {테스트}에 쓰는 법). cards[].when은 쓰지 않는다(ui_copy.sal_card.hide). */
export type Card = { name: string; title: string; where?: string; power?: string; help?: string; use?: string; howTo?: string; note?: string };
export function SalCard({ card, mark, labels }: { card: Card; mark: string; labels: string[] }) {
  const useText = [card.use, card.howTo]
    .filter((x): x is string => Boolean(x && x.trim()))
    .map((x) => (/[.!?]$/.test(x.trim()) ? x.trim() : `${x.trim()}.`))
    .join(" ");
  const rows: [string, string | undefined][] = [
    [labels[0], card.where],
    [labels[1], card.power],
    [labels[2], card.help],
    [labels[3], useText],
  ];
  return (
    <>
      <h3>
        {mark} {card.title}
        {card.note ? "*" : ""}
      </h3>
      <ul>
        {rows
          .filter(([, v]) => v)
          .map(([k, v]) => (
            <li key={k}>
              <b>{k}:</b> <Md text={v} />
            </li>
          ))}
      </ul>
      {card.note && <p className="sub">{card.note.trim().startsWith("*") ? card.note : `* ${card.note}`}</p>}
    </>
  );
}

/** 꼬리 안내문(모든 결과 쪽 맨 아래). */
export function Foot({ text }: { text: string }) {
  return <p className="foot">{text}</p>;
}
