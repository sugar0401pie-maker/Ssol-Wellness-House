import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { uiCopy, fill, priceNow } from "@/lib/engine";
import { shareMessage } from "@/lib/shareText";
import { getResult, isResultId } from "@/lib/store";
import { testName, flowPath, KAKAO_SHARE_FILE, KAKAO_SHARE_SIZE } from "@/lib/tests";
import type { StoredResult } from "@/lib/types";
import ShareActions from "@/components/common/ShareActions";

// /share/{결과 번호} — 공유받은 사람이 여는 화면. 친구 정보는 살 이름만(닉네임·고민·생년월일·달력 없음, ui_copy.share.image_rule).
// 결제 전 결과는 1위 살이 유료라 2위 살을 보여 준다.
function salOf(r: StoredResult): { name: string; easy: string } | null {
  const cards = (r.page.cards ?? []) as { name: string }[];
  const card = r.paid ? cards[0] : cards[1];
  if (!card) return null;
  return { name: card.name, easy: r.page.sals?.[card.name]?.easy ?? "" };
}

type P = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { id } = await params;
  const r = isResultId(id) ? await getResult(id) : null;
  const s = r && salOf(r);
  const c = uiCopy().share;
  const m = shareMessage(priceNow(), { title: s ? fill(c.kakao_title, { sal: s.name }) : "살로 풀어보는 2027년", description: c.kakao_desc });
  // 링크 미리보기(카카오톡 등)도 공유 문구와 같게(대표님 2026-11-30)
  return { title: m.title, description: m.description, openGraph: { title: m.title, description: m.description, ...(r ? { images: [{ url: KAKAO_SHARE_FILE[r.slug], ...KAKAO_SHARE_SIZE }] } : {}) }, robots: { index: false } };
}

export default async function SharePage({ params }: P) {
  const { id } = await params;
  const r = isResultId(id) ? await getResult(id) : null;
  if (!r) notFound();
  const s = salOf(r);
  const c = uiCopy();
  const site = process.env.NEXT_PUBLIC_SITE_URL || "https://saju.ssolwellnesshouse.com";
  return (
    <div className="pg center" style={{ paddingTop: 32 }}>
      <p className="sub">{c.tests[testName(r.slug)].title}</p>
      {s && (
        <div className="bigsal flip">
          <span>{s.name}</span>
          <small>{s.easy}</small>
        </div>
      )}
      <p className="pre">{c.share.kakao_desc}</p>
      <Link className="btn" href={flowPath(r.slug)} style={{ textDecoration: "none" }}>
        {c.share.kakao_button}
      </Link>
      <div className="mt">
        <ShareActions
          url={`${site}/share/${r.id}`}
          {...shareMessage(priceNow(), { title: s ? fill(c.share.kakao_title, { sal: s.name }) : c.tests[testName(r.slug)].title, description: c.share.kakao_desc })}
          imageUrl={`${site}${KAKAO_SHARE_FILE[r.slug]}`}
          buttonTitle={c.share.kakao_button}
          label={c.share.button}
          note={c.share.sheet_note}
        />
      </div>
    </div>
  );
}
