import Script from "next/script";

// X(트위터) 전환 추적 기본 코드(대표님 2026-12-03, 픽셀 ID rlp5b — 쏠 사주 하우스 전용). X가 준 코드 그대로,
// 안내대로 루트 레이아웃에서 next/script afterInteractive로 모든 화면에 한 번 싣는다. 방문 정보만 가고 고민 글·닉네임·생년월일은 보내지 않는다.
export default function XPixel() {
  return (
    <Script id="x-pixel" strategy="afterInteractive">
      {`!function(e,t,n,s,u,a){e.twq||(s=e.twq=function(){s.exe?s.exe.apply(s,arguments):s.queue.push(arguments);
},s.version='1.1',s.queue=[],u=t.createElement(n),u.async=!0,u.src='https://static.ads-twitter.com/uwt.js',
a=t.getElementsByTagName(n)[0],a.parentNode.insertBefore(u,a))}(window,document,'script');
twq('config','rlp5b');`}
    </Script>
  );
}
