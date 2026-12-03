"use client";
import { useState } from "react";
import { loadKakao } from "@/lib/kakaoSdk";
import { track } from "@/lib/events/track";
import { isTestSlug } from "@/lib/tests";

// 결과 공유하기(대표님 2026-11-30): 누르면 공유 화면을 거치지 않고 바로 카카오톡 공유 창. 카카오톡 말풍선 표시 + 카카오 노란색.
// 함께 가는 그림은 테스트마다 정해진 공유 배너(대표님 2026-12-02, lib/tests KAKAO_SHARE_FILE). 여러 장을 넘기면 누를 때마다 무작위 하나. 닉네임·고민·생년월일은 넣지 않는다(살 이름만).
// 카카오가 안 열리면(키 없음·도메인 미등록) 기기 공유 창, 그것도 안 되면 링크 복사.
export function KakaoSymbol() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <path fill="#191919" d="M12 3C6.48 3 2 6.58 2 11c0 2.85 1.86 5.35 4.67 6.77l-.95 3.48c-.08.3.26.54.52.37l4.15-2.75c.53.07 1.07.11 1.61.11 5.52 0 10-3.58 10-8S17.52 3 12 3z" />
    </svg>
  );
}

type Props = {
  url: string;
  title: string;
  description: string;
  images: string[];
  buttonTitle: string;
  label: string;
  imageSize?: { width: number; height: number };
  ev?: { page_key: string; paid: boolean; test: string; resultId: string }; // 이벤트 기록(개발 요청서 ②)
};

export default function KakaoShareButton({ url, title, description, images, buttonTitle, label, imageSize = { width: 720, height: 720 }, ev }: Props) {
  const [copied, setCopied] = useState(false);
  // 실제로 나간 길(카카오톡 · 기기 공유 창/링크 복사)을 남긴다
  const record = (channel: "kakao" | "link") => {
    if (ev) track("share_click", { page_key: ev.page_key, channel }, { test: isTestSlug(ev.test) ? ev.test : null, paid: ev.paid, resultId: ev.resultId });
  };
  async function share() {
    const imageUrl = images[Math.floor(Math.random() * images.length)] ?? images[0];
    const K = await loadKakao().catch(() => null);
    if (K) {
      try {
        K.Share.sendDefault({
          objectType: "feed",
          content: { title, description, imageUrl, imageWidth: imageSize.width, imageHeight: imageSize.height, link: { mobileWebUrl: url, webUrl: url } },
          buttons: [{ title: buttonTitle, link: { mobileWebUrl: url, webUrl: url } }],
        });
        record("kakao");
        return;
      } catch {
        /* 아래 기기 공유 창으로 */
      }
    }
    record("link");
    try {
      if (navigator.share) return void (await navigator.share({ title, text: description, url }));
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      /* 공유 창을 닫은 경우 */
    }
  }
  return (
    <button type="button" className="kakao" onClick={share}>
      <KakaoSymbol />
      {copied ? "링크를 복사했어요" : label}
    </button>
  );
}
