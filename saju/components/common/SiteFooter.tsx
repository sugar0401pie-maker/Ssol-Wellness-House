// 하단 사업자 정보 — 쏠 타로 하우스 SiteFooter와 같은 문구·배치(owner 2026-11-28 "첫 화면 밑에 개인정보 보호방침, 정책 등등").
// 타로에만 있는 링크(이 테스트 자세히 보기 · 카드 22장 뜻)는 사주에 해당 화면이 없어 넣지 않았다.
import Link from "next/link";
import { PRIVACY_URL, TERMS_URL } from "@/lib/legal/urls";

export default function SiteFooter() {
  return (
    <footer className="site-foot">
      <p className="ln">
        <a href="https://ssolwellnesshouse.com" target="_blank" rel="noopener">
          by 쏠 웰니스 하우스
        </a>
      </p>
      <p className="ln">
        <Link href={PRIVACY_URL} prefetch={false}>개인정보처리방침</Link> · <Link href={TERMS_URL} prefetch={false}>이용약관</Link>
      </p>
      <p>쏠 웰니스 하우스 · 대표 김준석 · 사업자등록번호 572-07-03549 · 통신판매업신고번호 2026-서울마포-2770</p>
      <p>서울시 마포구 독막로 100 4층 408호</p>
      <p>010-2835-2263 · contact@ssolwellness.com</p>
    </footer>
  );
}
