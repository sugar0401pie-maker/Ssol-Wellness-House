import { Suspense } from "react";
import AccessGate from "@/components/chat/AccessGate";
import AuthGate from "@/components/auth/AuthGate";
import CommunityShell from "@/components/community/CommunityShell";
import SearchResults from "@/components/community/SearchResults";

// 쏠마을 안 검색(로그인 회원만, 검색 노출 안 함 — robots로 막음).
export const metadata = { title: "검색 | 쏠마을 - 쏘웰라 AI", robots: { index: false, follow: false } };

export default function CommunitySearchPage() {
  return (
    <AccessGate>
      <AuthGate initialMode="signin">
        <CommunityShell>
          <Suspense fallback={null}>
            <SearchResults />
          </Suspense>
        </CommunityShell>
      </AuthGate>
    </AccessGate>
  );
}
