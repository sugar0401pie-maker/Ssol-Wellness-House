"use client";
import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { getRealSession } from "@/lib/supabase/browser";

// 테스트 화면(닉네임부터)은 로그인해야 연다(owner 2026-11-28, 타로와 같음). 첫 화면(open)은 누구나.
// 로그인 안 돼 있으면 로그인 화면으로 보내고, 로그인 뒤 이 주소로 돌아온다. 서버(/api/results)도 따로 막는다.
// Supabase 설정이 없는 로컬 개발에서는 로그인을 쓸 수 없으므로 막지 않는다.
export default function RequireLogin({ open, children }: { open: string; children: React.ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  const free = path === open || !process.env.NEXT_PUBLIC_SUPABASE_URL;
  const [ok, setOk] = useState(false);
  useEffect(() => {
    if (free) return;
    void getRealSession().then((s) => {
      if (s) setOk(true);
      else router.replace(`/login?next=${encodeURIComponent(path)}`);
    });
  }, [free, path, router]);
  return free || ok ? <>{children}</> : null;
}
