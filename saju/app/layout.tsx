import type { Metadata, Viewport } from "next";
import { Noto_Sans_KR, Gowun_Batang } from "next/font/google";
import "./globals.css";
import "./auth.css";
import "./legal.css";

// 사주 화면 서체: 제목 Gowun Batang, 본문 Noto Sans KR(설계 패키지 '새벽 한지 + 오행 다섯 색').
const noto = Noto_Sans_KR({ variable: "--font-noto", subsets: ["latin"], weight: ["400", "500", "700"] });
const gowun = Gowun_Batang({ variable: "--font-gowun", subsets: ["latin"], weight: ["400", "700"] });

import { KAKAO_SHARE_FILE, KAKAO_SHARE_SIZE } from "@/lib/tests";
import GoogleAdsTag from "@/components/common/GoogleAdsTag";
import XPixel from "@/components/common/XPixel";
import { seoDescription, seoTitle } from "@/lib/seo";
import ClickTracker from "@/components/events/ClickTracker";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "https://saju.ssolwellnesshouse.com"),
  title: seoTitle("total"), // 검색 결과 문구(대표님 2026-12-04): lib/seo.ts
  description: seoDescription("total"),
  // 네이버 서치어드바이저 사이트 소유 확인(대표님 2026-12-03) — 확인 뒤에도 지우면 확인이 풀린다
  verification: { other: { "naver-site-verification": "f3decaf71826ef801b495d107d7797cf31d952a2" } },
  // 링크를 밖에 공유할 때 미리보기 그림(대표님 2026-12-02): 기본은 종합사주 배너, 테스트 화면은 각자 배너([type]/page.tsx)
  openGraph: { images: [{ url: KAKAO_SHARE_FILE.total, ...KAKAO_SHARE_SIZE }] },
  twitter: { card: "summary_large_image", images: [KAKAO_SHARE_FILE.total] },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#FBF6EC" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko" className={`${noto.variable} ${gowun.variable}`}>
      <head>
        <GoogleAdsTag />
      </head>
      <body>
        <div className="app">{children}</div>
        <XPixel />
        <ClickTracker />
      </body>
    </html>
  );
}
