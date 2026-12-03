"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { readDraft, saveDraft } from "./draft";
import { flowPath, type TestSlug } from "@/lib/tests";
import { getRealSession } from "@/lib/supabase/browser";
import { authFetch } from "@/components/auth/authFetch";
import { pingCount } from "@/lib/admin/ping";

type Copy = {
  title: string;
  sub: string;
  placeholder: string;
  button: string;
  empty_error: string;
  max_len: number;
};

// /{type}/welcome — 닉네임. '사주를 본 적이 있나요?'는 다음 화면(/experience)에서 따로 묻는다(owner 2026-11-28, 타로와 같음).
export default function WelcomeForm({ slug, copy }: { slug: TestSlug; copy: Copy }) {
  const router = useRouter();
  const [nick, setNick] = useState("");
  const [err, setErr] = useState("");

  useEffect(() => {
    pingCount(slug, "started"); // 관리자 화면 '테스트 시작' 숫자(탭마다 테스트별 한 번)
    const d = readDraft();
    // 다른 테스트를 이미 본 사람은 닉네임·'사주를 본 적이 있나요?'를 건너뛰고 환영 화면(/again)으로(대표님 2026-11-30 · 2026-12-02):
    // 거기서 내 사주인지 다른 분 사주인지 고른다. 같은 탭이면 이 탭에 남은 값으로, 아니면 이 계정의 지난 사주 결과로 판단한다.
    if (d.nickname && d.birth) return router.replace(flowPath(slug, "again"));
    // 브라우저 저장값을 처음 한 번 화면에 채운다(서버 렌더에는 없는 값이라 effect에서)
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (d.nickname) return setNick(d.nickname);
    void authFetch("/api/me/birth", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j: { nickname: string | null; last: unknown } | null) => {
        if (!j?.nickname || !j.last) return;
        saveDraft({ nickname: [...j.nickname].slice(0, copy.max_len).join(""), firstTimer: "본 적 있어요" });
        router.replace(flowPath(slug, "again"));
      })
      .catch(() => {});
    // 카카오로 로그인했으면 카카오 닉네임을 미리 채운다(owner 2026-11-29). 고쳐 쓸 수 있고, 10자를 넘으면 앞부분만.
    void getRealSession().then((s) => {
      const u = s?.user;
      if (!u || u.app_metadata?.provider !== "kakao") return;
      const m = (u.user_metadata ?? {}) as Record<string, unknown>;
      const name = [m.nickname, m.name, m.full_name, m.preferred_username, m.user_name].find((v) => typeof v === "string" && v.trim()) as string | undefined;
      if (name) setNick((cur) => cur || [...name.trim()].slice(0, copy.max_len).join(""));
    });
  }, [copy.max_len, router, slug]);

  function next() {
    const n = nick.replace(/\s+/g, " ").trim();
    if (!n) return setErr(copy.empty_error);
    saveDraft({ nickname: [...n].slice(0, copy.max_len).join("") });
    router.push(flowPath(slug, "experience"));
  }

  return (
    <div className="pg">
      <h2 className="pre">{copy.title}</h2>
      <p className="sub">{copy.sub}</p>
      <div className="field">
        <input
          className="inp"
          value={nick}
          maxLength={copy.max_len}
          placeholder={copy.placeholder}
          onChange={(e) => {
            setNick(e.target.value);
            setErr("");
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.nativeEvent.isComposing) next();
          }}
        />
        {err && <p className="err">{err}</p>}
      </div>
      <button className="btn mt" onClick={next}>
        {copy.button}
      </button>
    </div>
  );
}
