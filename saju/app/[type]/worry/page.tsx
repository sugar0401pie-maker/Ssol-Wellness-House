import { uiCopy } from "@/lib/engine";
import { slugFrom } from "@/lib/route";
import WorryForm from "@/components/flow/WorryForm";
import StepArt from "@/components/flow/StepArt";
import { artFor } from "@/lib/pageArt";
import { WORRY_EXAMPLES, WORRY_EXAMPLE_FIXED } from "@/lib/worryExamples";

export default async function WorryPage({ params }: { params: Promise<{ type: string }> }) {
  const { slug, name } = await slugFrom(params);
  const c = uiCopy();
  const w = c.worry;
  return (
    <>
    <StepArt src={artFor(slug, "worry")} />
    <WorryForm
      slug={slug}
      copy={{
        title: w.title,
        sub: w.sub,
        hint: w.hint,
        min_len: w.min_len,
        max_len: w.max_len,
        too_short: w.too_short,
        button_submit: w.button_submit,
        footnote: w.footnote,
        rotate_seconds: w.rotate_seconds,
        short: c.tests[name].short,
        examples: WORRY_EXAMPLES[slug] ?? w.examples?.[name]?.A ?? [],
        example_variant: WORRY_EXAMPLES[slug] ? "site" : "A", // 이벤트 기록용: 사이트가 정한 예시인지, 엔진 A안인지
        examples_fixed: WORRY_EXAMPLE_FIXED[slug] ?? null,
      }}
    />
    </>
  );
}
