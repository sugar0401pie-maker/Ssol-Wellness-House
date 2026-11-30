import { redirect } from "next/navigation";

// 예전 주소 /about-sal?next=… 는 살 소개 1장(/about-sal/1)으로(대표님 2026-11-30 "패키지대로 3장").
export default async function AboutSal({ searchParams }: { searchParams: Promise<{ next?: string; test?: string }> }) {
  const { next, test } = await searchParams;
  const q = new URLSearchParams();
  if (next) q.set("next", next);
  if (test) q.set("test", test);
  const s = q.toString();
  redirect(`/about-sal/1${s ? `?${s}` : ""}`);
}
