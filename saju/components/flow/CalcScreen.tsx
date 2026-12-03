"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { readDraft } from "./draft";
import { fill } from "@/lib/text";
import { flowPath, type TestSlug } from "@/lib/tests";
import { authFetch } from "@/components/auth/authFetch";
import { currentUtm } from "@/lib/admin/ping";

type Copy = { guide: string; messages: string[] };

// /{type}/calc — 서버에서 결과를 만드는 동안만 보이는 화면(3초마다 문장이 바뀜). 끝나면 바로 결과 1쪽으로, 위기면 /safety.
// 대표님 2026-11-30: 최소 기다림(6초)·계산 끝 화면(네 기둥)·결과 기다림 화면 없이 바로 결과.
export default function CalcScreen({ slug, copy }: { slug: TestSlug; copy: Copy }) {
  const router = useRouter();
  const [nick, setNick] = useState("");
  const [i, setI] = useState(0);
  const [err, setErr] = useState("");
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const d = readDraft();
    if (!d.nickname || !d.birth) {
      router.replace(flowPath(slug, "birth"));
      return;
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setNick(d.nickname);
    authFetch("/api/results", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ slug, nickname: d.nickname, birth: d.birth, ageOk: d.ageOk, worry: d.worry ?? "", answers: d.answers ?? [], safetyToken: d.safetyToken ?? null, utm: currentUtm() }),
    })
      .then((r) => r.json())
      .then((j) => {
        if (j.next === "safety") return router.replace("/safety");
        if (j.next === "login") return router.replace(`/login?next=${encodeURIComponent(flowPath(slug, "calc"))}`);
        if (j.next === "result" && j.id) {
          return router.replace(`/result/${j.id}/1`);
        }
        setErr(j.error || "사주를 계산하지 못했어요.");
      })
      .catch(() => setErr("잠시 연결이 끊겼어요. 새로고침해 주세요."));
  }, [router, slug]);

  useEffect(() => {
    const t = window.setInterval(() => setI((x) => (x + 1) % copy.messages.length), 3000);
    return () => window.clearInterval(t);
  }, [copy.messages.length]);

  return (
    <div className="pg center" style={{ paddingTop: 48 }}>
      <p className="pre" style={{ fontFamily: "var(--font-gowun)", fontSize: 17, color: "var(--navy)" }}>
        {fill(copy.guide, { nickname: nick })}
      </p>
      <div className="dots" aria-hidden>
        <i className="bg-목" />
        <i className="bg-화" />
        <i className="bg-토" />
        <i className="bg-금" />
        <i className="bg-수" />
      </div>
      <p key={i} className="fade sub">
        {fill(copy.messages[i] ?? "", { nickname: nick })}
      </p>
      {err && (
        <>
          <p className="err">{err}</p>
          <a className="btn ghost" href={flowPath(slug, "birth")} style={{ textAlign: "center", textDecoration: "none" }}>
            ←
          </a>
        </>
      )}
    </div>
  );
}
