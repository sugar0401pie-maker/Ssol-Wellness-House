import AccessGate from "@/components/chat/AccessGate";
import AuthGate from "@/components/auth/AuthGate";
import RedirectToHome from "@/components/app/RedirectToHome";
import HomeIntro from "@/components/about/HomeIntro";
import XAdsTracker from "@/components/ads/XAdsTracker";
import { lanternPeriod } from "@/lib/lantern/config";
import { homeJsonLd, orgJsonLd } from "@/lib/seo/siteCopy";

// 첫 화면("/"). 2026-11-30 대표님: 로그인 전 첫 화면 아래에 접힌 소개를 두어 검색에 쏘웰라 전반이 잡히게 —
// 예전에는 app/(app)/page.tsx가 로그인된 사람만 /home으로 보냈고, 서버 HTML에는 로딩 화면뿐이었다.
// 이제 로그인 확인(AccessGate·AuthGate)은 위쪽만 맡고, 그 아래 소개(HomeIntro)는 서버가 처음부터 글자로 내려보낸다.
// 로그인된 사람은 예전처럼 "/home?entry=1"로 간다(요청문 v1.9.4 8-3장: "/"로 들어온 것만 표시해 풍등으로 먼저 보낼 수 있게).
export default function RootPage() {
  const intro = <HomeIntro lanternEnd={lanternPeriod(process.env as { SW_LANTERN_START?: string; SW_LANTERN_END?: string }).end} />;
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(homeJsonLd()).replace(/</g, "\\u003c") }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(orgJsonLd()).replace(/</g, "\\u003c") }} />
      {/* 2026-11-30 대표님: 소개는 랜딩의 주소·연락처 바로 밑에 한 줄("쏘웰라 AI 알아보기")로 접어 두고, 눌러야 펼쳐진다.
          로그인 확인이 끝나기 전(서버가 보내는 첫 HTML)에도 같이 그려서 검색엔진이 글자로 읽는다. 로그인된 사람에게는 안 보인다. */}
      {/* 2026-12-03 대표님: X 광고 "랜딩페이지 접속" 전환 */}
      <XAdsTracker landing />
      <AccessGate loadingExtra={intro}>
        <AuthGate landingExtra={intro}>
          <RedirectToHome to="/home?entry=1" />
        </AuthGate>
      </AccessGate>
    </>
  );
}
