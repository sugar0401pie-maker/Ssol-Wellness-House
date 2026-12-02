import Link from "next/link";

// 글 아래 "나도 고민 남기기" 밑 슬림 배너(대표님 2026-12-02): 쏘웰라 AI · 쏠 타로 하우스 · 쏠 사주 하우스.
// 글 바로 아래에 큰 사주 배너가 이미 있어서, 여기는 글쓰기 버튼을 가리지 않게 한 줄짜리로 둔다(그림 없이 글자만 — 타로 배너 그림이 아직 없음).
// 문구는 개발 초안 — 대표님이 바꾸면 이 배열만 고친다.
type Slim = { key: string; href: string; name: string; text: string; external?: boolean };
const ITEMS: Slim[] = [
  { key: "ssowella", href: "/chat", name: "쏘웰라 AI", text: "고민을 바로 이야기해 보기" },
  { key: "tarot", href: "https://tarot.ssolwellnesshouse.com/", name: "쏠 타로 하우스", text: "카드 세 장으로 고민 들여다보기", external: true },
  { key: "saju", href: "https://saju.ssolwellnesshouse.com/", name: "쏠 사주 하우스", text: "2027 신년운세 보러 가기", external: true },
];

export default function SlimBanners() {
  return (
    <ul className="mx-5 mt-3 space-y-2" aria-label="쏠 웰니스 하우스 서비스">
      {ITEMS.map((b) => {
        const inner = (
          <>
            <span className="shrink-0 text-[13px] font-bold text-night-amber">{b.name}</span>
            <span className="min-w-0 flex-1 truncate text-[12.5px] text-night-sub">{b.text}</span>
            <span aria-hidden className="shrink-0 text-[13px] text-night-sub">›</span>
          </>
        );
        const cls = "flex items-center gap-2 rounded-xl border border-night-line bg-night-panel px-3.5 py-2.5";
        return (
          <li key={b.key}>
            {b.external ? (
              <a href={b.href} target="_blank" rel="noopener" className={cls}>{inner}</a>
            ) : (
              <Link href={b.href} className={cls}>{inner}</Link>
            )}
          </li>
        );
      })}
    </ul>
  );
}
