import { uiCopy } from "@/lib/engine";
import { slugFrom } from "@/lib/route";
import ExperienceForm from "@/components/flow/ExperienceForm";
import StepArt from "@/components/flow/StepArt";
import { artFor } from "@/lib/pageArt";

export default async function ExperiencePage({ params }: { params: Promise<{ type: string }> }) {
  const { slug } = await slugFrom(params);
  return (
    <>
      <StepArt src={artFor(slug, "experience")} />
      <ExperienceForm slug={slug} copy={uiCopy().sal_intro.ask} />
    </>
  );
}
