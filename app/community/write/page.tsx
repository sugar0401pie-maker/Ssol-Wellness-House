import { Suspense } from "react";
import AccessGate from "@/components/chat/AccessGate";
import AuthGate from "@/components/auth/AuthGate";
import CommunityShell from "@/components/community/CommunityShell";
import WriteForm from "@/components/community/WriteForm";

// 쏠마을 글쓰기·수정(로그인 회원만, 검색 노출 안 함 — robots로 막음).
export const metadata = { title: "글쓰기 | 쏠마을 - 쏘웰라 AI", robots: { index: false, follow: false } };

export default function CommunityWritePage() {
  return (
    <AccessGate>
      <AuthGate initialMode="signin">
        <CommunityShell>
          <Suspense fallback={null}>
            <WriteForm />
          </Suspense>
        </CommunityShell>
      </AuthGate>
    </AccessGate>
  );
}
