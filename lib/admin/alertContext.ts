// 관리자 "최근 경고 대화"를 눌렀을 때 보여 줄 대화 조각(대표님 2026-12-04: 무슨 내용인지 전후로). 순수 함수 — 시험 있음.
// 경고 표시가 붙은 메시지마다 앞뒤 CONTEXT개씩을 보여 주고, 겹치는 구간은 합친다. 메시지 단위 표시가 없는 경고(세션 안전 상태 등)면 대화 전체(최대 MAX_WHOLE개, 넘으면 마지막 부분)를 보여 준다.
// 열람은 약관·방침 예고문의 "위기·폭력·주의 대화는 권한 직원이 안전 확인 목적으로 열람" 범위이고, 부르는 API가 열람 기록을 먼저 남긴다.
import { assessMessage, type AlertLevel, type MessageForAlert } from "./alerts.ts";

export const CONTEXT = 4;
export const MAX_WHOLE = 30;

export type CtxMessage = MessageForAlert & { role: string; content: string; created_at: string };
export type Segment = { from: number; to: number; items: (CtxMessage & { idx: number; level: AlertLevel | null })[] };

export function alertSegments(msgs: CtxMessage[], context = CONTEXT): { segments: Segment[]; total: number; whole: boolean } {
  const levels = msgs.map((m) => assessMessage(m));
  const hits = levels.map((l, i) => (l ? i : -1)).filter((i) => i >= 0);
  const ranges: [number, number][] = [];
  if (!hits.length) {
    const start = Math.max(0, msgs.length - MAX_WHOLE);
    if (msgs.length) ranges.push([start, msgs.length - 1]);
  } else {
    for (const i of hits) {
      const r: [number, number] = [Math.max(0, i - context), Math.min(msgs.length - 1, i + context)];
      const last = ranges[ranges.length - 1];
      if (last && r[0] <= last[1] + 1) last[1] = Math.max(last[1], r[1]);
      else ranges.push(r);
    }
  }
  const segments = ranges.map(([from, to]) => ({ from, to, items: msgs.slice(from, to + 1).map((m, k) => ({ ...m, idx: from + k, level: levels[from + k] })) }));
  return { segments, total: msgs.length, whole: !hits.length };
}
