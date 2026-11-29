import { uiCopy } from "@/lib/engine";
import { slugFrom } from "@/lib/route";
import { REGIONS } from "@/lib/regions";
import BirthForm from "@/components/flow/BirthForm";
import StepArt from "@/components/flow/StepArt";
import { artFor } from "@/lib/pageArt";

export default async function BirthPage({ params }: { params: Promise<{ type: string }> }) {
  const { slug } = await slugFrom(params);
  return (
    <>
      <StepArt src={artFor(slug, "birth")} />
      <BirthForm slug={slug} copy={uiCopy().birth} regions={REGIONS.map((r) => r.name)} />
    </>
  );
}
