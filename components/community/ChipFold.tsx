"use client";

import { useState } from "react";

// 칩 줄의 "더보기 ▾ / 접기 ▴"(대표님 12-02: 더보기가 있으면 접기도 있어야). 접힌 칩도 HTML에는 남아 검색엔진이 링크를 읽는다.
// 고른 칩이 접힌 쪽에 있으면 펼친 채로 시작한다.
export default function ChipFold({ initialOpen, moreClass, children }: { initialOpen: boolean; moreClass: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(initialOpen);
  return (
    <>
      {!open && (
        <button type="button" aria-expanded={false} onClick={() => setOpen(true)} className={moreClass}>
          더보기 ▾
        </button>
      )}
      <span className={open ? "contents" : "hidden"}>{children}</span>
      {open && (
        <button type="button" aria-expanded onClick={() => setOpen(false)} className={moreClass}>
          접기 ▴
        </button>
      )}
    </>
  );
}
