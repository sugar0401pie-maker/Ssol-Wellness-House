import type { Metadata } from "next";
import AdminApp from "@/components/admin/AdminApp";

// 2026-12-02 쏠마을 관리(대표님: 관리자 화면에서 쏠마을 부분을 별도 페이지로).
// /admin과 같은 확인(관리자 카카오 계정 + 관리자 암호)을 거치고, 자료는 /api/admin/community가 서버에서 확인한 뒤에만 준다.
export const metadata: Metadata = {
  title: "쏠마을 관리 | 쏠 웰니스 하우스",
  robots: { index: false, follow: false, nocache: true },
};

export default function AdminCommunityPage() {
  return <AdminApp view="community" />;
}
