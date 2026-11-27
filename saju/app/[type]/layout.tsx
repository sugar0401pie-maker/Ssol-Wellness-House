import { slugFrom } from "@/lib/route";
import { flowPath } from "@/lib/tests";
import RequireLogin from "@/components/auth/RequireLogin";

// 테스트별 화면 묶음(/ = 종합사주, /love · /career · /money). 다른 이름이면 404.
// 첫 화면만 누구나 보고, 닉네임부터는 로그인해야 연다(RequireLogin).
export default async function TestLayout({ children, params }: { children: React.ReactNode; params: Promise<{ type: string }> }) {
  const { slug } = await slugFrom(params);
  return <RequireLogin open={flowPath(slug)}>{children}</RequireLogin>;
}
