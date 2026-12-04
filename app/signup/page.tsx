import AccessGate from "@/components/chat/AccessGate";
import AuthGate from "@/components/auth/AuthGate";
import RedirectToHome from "@/components/app/RedirectToHome";
import { shareMetadata } from "@/lib/seo/share";

// 2026-12-04 대표님(Bing 권고 대응 문구표 v1.1): 홈 설명을 물려받아 설명이 겹치던 것을 이 페이지만의 문구로.
const TITLE = "회원가입 | 쏘웰라 AI 3일 무료로 시작하기";
const DESCRIPTION = "카카오·네이버·이메일로 가입하고 쏘웰라 AI를 3일 동안 무료로 써 보세요. 상담심리 전문가가 설계한 AI 심리상담, 이후 3개월 결제 시 월 2,900원. 만 14세 이상 이용할 수 있어요.";
export const metadata = { title: TITLE, description: DESCRIPTION, ...shareMetadata("friends", { title: TITLE, description: DESCRIPTION }) };

export default function SignupPage() {
  return (
    <AccessGate>
      <AuthGate initialMode="signup">
        <RedirectToHome />
      </AuthGate>
    </AccessGate>
  );
}
