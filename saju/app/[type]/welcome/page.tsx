import { uiCopy } from "@/lib/engine";
import { slugFrom } from "@/lib/route";
import WelcomeForm from "@/components/flow/WelcomeForm";
import StepArt from "@/components/flow/StepArt";
import { artFor } from "@/lib/pageArt";

// 환영 문구의 이름은 '쏠 사주 하우스'로(owner 2026-11-29). 엔진 문구 파일(ui_copy.json)은 그대로 두고 여기서만 바꾼다.
export default async function WelcomePage({ params }: { params: Promise<{ type: string }> }) {
  const { slug } = await slugFrom(params);
  const c = uiCopy();
  return (
    <>
      <StepArt src={artFor(slug, "welcome")} />
      <WelcomeForm slug={slug} copy={{ ...c.welcome, title: c.welcome.title.replace("쏠 웰니스 하우스", "쏠 사주 하우스") }} />
    </>
  );
}
