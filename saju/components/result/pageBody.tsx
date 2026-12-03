import "server-only";
import { fill } from "@/lib/text";
import type { TestName } from "@/lib/tests";
import type { StoredResult } from "@/lib/types";
import { areaPagesFor, moneySmallPrint, type AreaPage } from "@/lib/engine";
import { P1, P2, P3, P3b, P3c, P7, SalPage, P5, P8, P8b, P9, P10, PA, type Ctx } from "./pages";

/* eslint-disable @typescript-eslint/no-explicit-any */

// 열린 쪽(무료 쪽 또는 결제한 결과)의 본문. 결과 화면(ResultPage)과 관리자 엑셀의 리포트 전문(lib/admin/reportText)이
// 같은 조립을 쓰도록 여기 한 곳에 둔다(고객이 본 글과 엑셀 글이 어긋나지 않게).
export async function unlockedBody(a: { id: string; n: number; r: StoredResult; ui: any; test: TestName; nick: string; opened: boolean; key: string }): Promise<React.ReactNode> {
  const { id, n, r, ui, test, nick, opened, key } = a;
  const c: Ctx = { id, n, r, page: r.page, ui, test, nick, opened };

  const trait = fill(ui.pages?.find((p: any) => p.key === "p2")?.trait_title ?? "", { nickname: nick });
  // 영역 쪽: 저장된 결과의 areaPages, 없으면(v1.19 전 결과) 저장된 입력으로 지금 만든다
  let area: AreaPage | null = null;
  if (key.startsWith("pa_")) {
    const list: AreaPage[] = Array.isArray(r.page?.areaPages) ? r.page.areaPages : await areaPagesFor(r.page?.input, test, nick);
    area = list.find((x) => x.key === key) ?? null;
  }
  const pa = <PA c={c} area={area} moneyNote={key === "pa_money" ? moneySmallPrint() : ""} />;
  return {
    p1: <P1 c={c} />,
    p2: <P2 c={c} traitTitle={trait} />,
    p3: <P3 c={c} />,
    p3b: <P3b c={c} />,
    p3c: <P3c c={c} />,
    p7: <P7 c={c} />,
    p4: <SalPage c={c} rank={0} />,
    sal2: <SalPage c={c} rank={1} />,
    sal3: <SalPage c={c} rank={2} />,
    p5: <P5 c={c} />,
    p8: <P8 c={c} />,
    p8b: <P8b c={c} />,
    p9: <P9 c={c} />,
    p10: <P10 c={c} />,
    pa_love: pa,
    pa_work: pa,
    pa_money: pa,
    pa_rel: pa,
  }[key];
}
