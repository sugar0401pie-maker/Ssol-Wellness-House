"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { getRealSession } from "@/lib/supabase/browser";
import { authFetch } from "@/components/auth/authFetch";
import type { TestSlug } from "@/lib/tests";

type Item = { id: string; slug: TestSlug; createdAt: string; nickname: string; paid: boolean };

// 내 결과(/results) — 로그인한 계정에 저장된 사주 결과 목록. 문구는 타로 '내 결과'(lib/i18n/ui.ts results)에서 타로 → 사주.
// 로그인 안 돼 있으면 로그인으로.
export default function MyResults({ titles, startHref }: { titles: Record<TestSlug, string>; startHref: string }) {
  const router = useRouter();
  const [items, setItems] = useState<Item[] | null>(null);
  const [err, setErr] = useState("");

  useEffect(() => {
    void (async () => {
      if (process.env.NEXT_PUBLIC_SUPABASE_URL && !(await getRealSession())) return router.replace("/login?next=%2Fresults");
      const r = await authFetch("/api/results/mine");
      const j = await r.json().catch(() => ({}));
      if (r.status === 401) return router.replace("/login?next=%2Fresults");
      if (!r.ok) return setErr(j.error || "결과를 불러오지 못했어요.");
      setItems(j.items ?? []);
    })();
  }, [router]);

  if (err) return <p className="err">{err}</p>;
  if (!items) return <p className="sub">불러오는 중…</p>;
  if (!items.length)
    return (
      <>
        <p>아직 저장된 결과가 없어요.</p>
        <Link className="btn" href={startHref} style={{ textAlign: "center", textDecoration: "none" }}>
          지금 보러 갈까요?
        </Link>
      </>
    );
  return (
    <>
      {items.map((x) => (
        <Link key={x.id} className="box" href={`/result/${x.id}/1`} style={{ display: "block", textDecoration: "none", color: "inherit" }}>
          <b style={{ color: "var(--navy)" }}>{titles[x.slug]}</b>
          <span className="sub" style={{ display: "block" }}>
            {new Date(x.createdAt).toLocaleDateString("ko-KR")} · {x.nickname}님 · {x.paid ? "전체 열람 가능" : "결제 후 열려요"}
          </span>
        </Link>
      ))}
    </>
  );
}
