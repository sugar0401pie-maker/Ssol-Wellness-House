// 구글 광고 태그(대표님 2026-12-03, 받은 코드 그대로). 쏠 타로 하우스와 같은 광고 계정(AW-18592628933).
// 구글 안내대로 페이지 맨 앞(<head>)에 둔다 — 늦게 붙으면 광고로 들어와 금방 나간 사람이 안 잡힌다(타로 메타 픽셀 2026-12-02와 같은 이유).
// gtag.js는 async라 화면 그리기를 막지 않는다. 방문 정보만 가고 고민 글·닉네임·생년월일은 보내지 않는다.
export const GOOGLE_ADS_ID = "AW-18592628933";
// 구글 애널리틱스 4(대표님 2026-12-04) — 앱·www와 같은 속성. 같은 gtag.js에 config 한 줄만 더한다.
export const GA4_ID = "G-52X1FT58GN";

export default function GoogleAdsTag() {
  return (
    <>
      <script async src={`https://www.googletagmanager.com/gtag/js?id=${GOOGLE_ADS_ID}`} />
      <script
        id="google-ads"
        dangerouslySetInnerHTML={{
          __html: `window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${GOOGLE_ADS_ID}');gtag('config','${GA4_ID}');`,
        }}
      />
    </>
  );
}
