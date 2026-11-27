import { uiCopy } from "@/lib/engine";
import { slugFrom } from "@/lib/route";
import ExperienceForm from "@/components/flow/ExperienceForm";

export default async function ExperiencePage({ params }: { params: Promise<{ type: string }> }) {
  const { slug } = await slugFrom(params);
  return <ExperienceForm slug={slug} copy={uiCopy().sal_intro.ask} />;
}
