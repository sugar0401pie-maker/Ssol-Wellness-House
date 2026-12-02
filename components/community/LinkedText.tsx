import Link from "next/link";

// 글 본문 속 쏠마을 글 주소만 눌러서 갈 수 있게(대표님 12-02: 후기 글 첫 줄의 원래 글 링크). 다른 주소는 글자 그대로 둔다.
const COMMUNITY_URL = /(?:https:\/\/app\.ssolwellnesshouse\.com)?\/community\/(\d{1,12})(?![\w/])/g;

export default function LinkedText({ text }: { text: string }) {
  const out: React.ReactNode[] = [];
  let last = 0;
  for (const m of text.matchAll(COMMUNITY_URL)) {
    const i = m.index ?? 0;
    if (i > 0 && /\S/.test(text[i - 1]) && !m[0].startsWith("http")) continue; // 낱말 중간의 "/community/…"는 건너뜀
    out.push(text.slice(last, i));
    out.push(
      <Link key={i} href={`/community/${m[1]}`} className="break-all text-night-amber underline">
        {m[0]}
      </Link>,
    );
    last = i + m[0].length;
  }
  out.push(text.slice(last));
  return <>{out}</>;
}
