import { SITE_URL } from "./paths.ts";
import { ABOUT_INTRO, AT_A_GLANCE } from "../about/content.ts";

// 검색 결과(네이버 등)와 링크 미리보기에 보이는 제목·설명. 문구는 모두 대표님이 정한 것이다(바꿀 때도 대표님 확인).
// 2026-10-21 대표님이 직접 정한 소개 문구로 바꿈(이전 설명에는 "의료서비스가 아니며 진단·치료를 대신하지 않습니다"가 들어 있었다 — 서비스 안의 안내·약관에는 그대로 있다).
// 2026-11-04 · 2026-11-16 대표님이 다시 정함. 링크 공유 미리보기(og)는 검색용과 문구가 달라서 따로 둔다.
// 2026-11-21 대표님이 검색용 제목·설명을 다시 정함(타로 사이트 검색 문구 개편과 같은 방향 — "AI 심리상담" 대신 "나만의 비밀친구": 일상 고민을 나누는 채팅이라서).
// og 문구는 이번에 바꾸지 않았다. 검색 결과 반영은 검색엔진이 다시 읽어 가야 해서 며칠 걸린다.
// 2026-11-30 대표님: 검색 결과와 링크 미리보기에 같은 문구("프로 갓생러들의 비밀, 쏘웰라 AI")가 나오게. 설명의 가격(3개월 결제 시 월 2,900원)은
// lib/billing/pricing.ts와 맞아야 한다 — 가격을 바꾸면 이 문구도 같이 고칠 것. 만 14세 이상은 개인정보처리방침 기준.
export const SITE_TITLE = "프로 갓생러들의 비밀, 쏘웰라 AI";
export const SITE_DESCRIPTION =
  "쏠 웰니스 하우스가 만든 AI 심리상담. 상담심리 전문가가 설계·검수했어요. 가입하면 3일 무료, 이후 3개월 결제 시 월 2,900원. 카카오·네이버·이메일 로그인, 만 14세 이상.";
export const OG_TITLE = SITE_TITLE;
export const OG_DESCRIPTION = SITE_DESCRIPTION;

// 홈("/")은 로그인 확인이 끝나야 화면이 그려져서, 서버 HTML에는 "불러오고 있어요"뿐이다. 자바스크립트를 실행하지 않는 크롤러(네이버·AI 검색 등)가
// 설명문의 근거를 페이지 안에서 찾을 수 있게, 자바스크립트가 꺼진 환경에서만 보이는 소개 글을 둔다(일반 사용자 화면은 그대로).
// 새 문구를 만들지 않고 /about에 이미 있는 소개·"만든 사람" 문장을 그대로 쓴다.
const MADE_BY = AT_A_GLANCE.find(([k]) => k === "만든 사람")?.[1] ?? "";
export const HOME_CRAWLER_INTRO: string[] = [ABOUT_INTRO, `${MADE_BY}해요.`];

// 홈 구조화 데이터(JSON-LD). 날짜·가격은 넣지 않는다 — 화면 문구와 어긋날 일을 만들지 않으려는 것(타로 요청문과 같은 기준).
// 운영사(@id)는 메인 사이트가 정의한 것과 같은 id를 써서 같은 회사로 묶이게 한다.
// 대표님 12-02(검색 의견 4·5번): 이름은 '쏘웰라 AI', 다른 이름 'Ssowella AI', 같은 서비스임을 알리는 sameAs = X @ssowella_ai · 앱 주소.
// Sola·Sowell 같은 비슷한 이름과 검색엔진이 구분하기 쉽게. 운영사(@id)는 메인 사이트가 정의한 것과 같은 id.
export const BRAND_SAME_AS = ["https://x.com/ssowella_ai", SITE_URL] as const;
const ORG_ID = "https://www.ssolwellnesshouse.com/#org";

export function homeJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    "@id": `${SITE_URL}/#app`,
    name: "쏘웰라 AI",
    alternateName: ["Ssowella AI", "쏘웰라"],
    description: SITE_DESCRIPTION,
    url: SITE_URL,
    applicationCategory: "LifestyleApplication",
    operatingSystem: "Web",
    inLanguage: "ko-KR",
    sameAs: [...BRAND_SAME_AS],
    publisher: { "@id": ORG_ID },
  };
}

export function orgJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    "@id": ORG_ID,
    name: "쏠 웰니스 하우스",
    url: "https://www.ssolwellnesshouse.com",
    logo: `${SITE_URL}/icon.png`,
    email: "contact@ssolwellness.com",
    brand: { "@id": `${SITE_URL}/#app` },
  };
}
