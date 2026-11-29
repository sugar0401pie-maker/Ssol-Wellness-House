"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { readDraft, saveDraft } from "./draft";
import { flowPath, type TestSlug } from "@/lib/tests";
import { getRealSession } from "@/lib/supabase/browser";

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
    const d = readDraft();
    // 브라우저 저장값을 처음 한 번 화면에 채운다(서버 렌더에는 없는 값이라 effect에서)
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (d.nickname) return setNick(d.nickname);
    // 카카오로 로그인했으면 카카오 닉네임을 미리 채운다(owner 2026-11-29). 고쳐 쓸 수 있고, 10자를 넘으면 앞부분만.
    void getRealSession().then((s) => {
      const u = s?.user;
      if (!u || u.app_metadata?.provider !== "kakao") return;
      const m = (u.user_metadata ?? {}) as Record<string, unknown>;
      const name = [m.nickname, m.name, m.full_name, m.preferred_username, m.user_name].find((v) => typeof v === "string" && v.trim()) as string | undefined;
      if (name) setNick((cur) => cur || [...name.trim()].slice(0, copy.max_len).join(""));
    });
  }, [copy.max_len]);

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
