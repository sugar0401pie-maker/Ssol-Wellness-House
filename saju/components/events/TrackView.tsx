"use client";
import { useEffect } from "react";
import { firstTime, markResultStart, track } from "@/lib/events/track";
import type { EventName, EventProps } from "@/lib/events/spec";
import type { TestSlug } from "@/lib/tests";

// 화면이 보였을 때 이벤트 한 번(개발 요청서 ②). 화면에는 아무것도 그리지 않는다.
// once = 같은 방문(탭)에서 이 열쇠로는 한 번만(새로고침·뒤로 가기로 다시 보여도 다시 세지 않음).
export default function TrackView({
  name,
  props = {},
  test = null,
  paid,
  resultId,
  once,
  resultStart = false,
}: {
  name: EventName;
  props?: EventProps;
  test?: TestSlug | null;
  paid?: boolean;
  resultId?: string;
  once?: string;
  resultStart?: boolean;
}) {
  const key = JSON.stringify([name, props, test, paid, resultId, once]);
  useEffect(() => {
    if (resultStart && resultId) markResultStart(resultId);
    if (once && !firstTime(once)) return;
    track(name, props, { test, paid, resultId });
    // key가 같으면 다시 보내지 않는다
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return null;
}
