import { slugFrom } from "@/lib/route";
import AgainForm from "@/components/flow/AgainForm";
import { artFor } from "@/lib/pageArt";

// /{type}/again — 다른 사주를 이미 본 사람의 환영 화면(대표님 2026-12-02). 닉네임·'사주를 본 적이 있나요?' 대신 여기로 온다.
export default async function AgainPage({ params }: { params: Promise<{ type: string }> }) {
  const { slug } = await slugFrom(params);
  return <AgainForm slug={slug} art={artFor(slug, "welcome")} />;
}
