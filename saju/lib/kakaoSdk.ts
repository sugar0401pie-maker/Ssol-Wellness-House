// 카카오 JavaScript SDK 불러오기(카카오톡 공유 버튼용). 키 = NEXT_PUBLIC_KAKAO_JS_KEY(쏘웰라와 같은 이름),
// Kakao Developers에 saju 도메인이 등록돼 있어야 한다. 키가 없거나 못 불러오면 null.
const KAKAO_SDK = "https://t1.kakaocdn.net/kakao_js_sdk/2.7.2/kakao.min.js"; // 쏘웰라(메인 앱)와 같은 판

type KakaoSDK = { isInitialized: () => boolean; init: (key: string) => void; Share: { sendDefault: (o: unknown) => void } };

export function loadKakao(): Promise<KakaoSDK | null> {
  const key = process.env.NEXT_PUBLIC_KAKAO_JS_KEY;
  if (!key) return Promise.resolve(null);
  const w = window as unknown as { Kakao?: KakaoSDK };
  const ready = () => {
    if (w.Kakao && !w.Kakao.isInitialized()) w.Kakao.init(key);
    return w.Kakao ?? null;
  };
  if (w.Kakao) return Promise.resolve(ready());
  return new Promise((resolve) => {
    const s = document.createElement("script");
    s.src = KAKAO_SDK;
    s.crossOrigin = "anonymous";
    s.onload = () => resolve(ready());
    s.onerror = () => resolve(null);
    document.head.appendChild(s);
  });
}
