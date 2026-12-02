"use client";

import { useEffect, useState } from "react";
import { getAccessToken, getBrowserClient } from "@/lib/supabase/browser";

// 관리자 계정으로 로그인했으면 글 화면에 "관리자 수정" 링크(대표님 2026-12-02: 관리자는 어떤 글이든 수정).
// 관리자인지는 서버(/api/admin/me)가 정한다 — 여기서는 보여 줄지만 고른다. 실제 수정은 관리자 화면(암호 확인 뒤)에서.
export default function AdminEditLink({ n }: { n: number }) {
  const [admin, setAdmin] = useState(false);
  useEffect(() => {
    let live = true;
    void (async () => {
      const { data } = (await getBrowserClient()?.auth.getSession()) ?? { data: { session: null } };
      if (!data.session || data.session.user.is_anonymous === true) return;
      const token = await getAccessToken();
      const res = await fetch("/api/admin/me", { headers: token ? { Authorization: `Bearer ${token}` } : {}, cache: "no-store" }).catch(() => null);
      if (live && res?.ok) setAdmin(true);
    })();
    return () => { live = false; };
  }, []);
  if (!admin) return null;
  return (
    <p className="mx-5 mt-3 text-right">
      <a href={`/admin/community?edit=${n}`} className="text-[12px] text-night-sub underline underline-offset-2">관리자 수정</a>
    </p>
  );
}
