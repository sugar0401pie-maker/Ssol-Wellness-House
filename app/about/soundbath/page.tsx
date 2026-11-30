import FeatureAboutPage, { featureMetadata } from "@/components/about/FeatureAboutPage";
import { featurePage } from "@/lib/about/features";
import { lanternPeriod } from "@/lib/lantern/config";

// 로그인 전 기능 소개(대표님 2026-11-30). 글은 lib/about/features.ts.
const page = () => featurePage("soundbath", lanternPeriod(process.env as { SW_LANTERN_START?: string; SW_LANTERN_END?: string }).end);

export function generateMetadata() {
  return featureMetadata(page());
}

export default function Page() {
  return <FeatureAboutPage page={page()} />;
}
