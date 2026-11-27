import { uiCopy } from "@/lib/engine";
import { TEST_SLUGS, testName, type TestSlug } from "@/lib/tests";
import MyResults from "@/components/common/MyResults";
import PageFoot from "@/components/common/PageFoot";

// /results — 내 결과(이전 결과 보기). 예전 /history는 여기로 보낸다(next.config.ts).
export const metadata = { title: "내 결과 | 쏠 웰니스 하우스", robots: { index: false } };

export default function Results() {
  const c = uiCopy();
  const titles = Object.fromEntries(TEST_SLUGS.map((s) => [s, c.tests[testName(s)].title])) as Record<TestSlug, string>;
  return (
    <>
      <div className="pg">
        <h2>내 사주 결과</h2>
        <p className="sub">지금까지 본 사주를 다시 볼 수 있어요.</p>
        <MyResults titles={titles} startHref="/" />
      </div>
      <PageFoot />
    </>
  );
}
