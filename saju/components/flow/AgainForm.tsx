"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { readDraft, saveDraft } from "./draft";
import { flowPath, isTestSlug, testName, type TestSlug } from "@/lib/tests";
import type { BirthInput } from "@/lib/types";
import { authFetch } from "@/components/auth/authFetch";

// 받침이 있으면 '을', 없으면 '를'(연애운을 · 종합사주를)
const eulReul = (w: string) => {
  const c = w.charCodeAt(w.length - 1) - 0xac00;
  return c >= 0 && c <= 11171 && c % 28 !== 0 ? "을" : "를";
};

// 다른 사주를 이미 본 사람의 환영 화면(대표님 2026-12-02):
// "{테스트}에 오신 {닉네임}님을 환영합니다." (+ 다른 사주를 보고 왔으면 "{그 사주}를 보고 와주셨네요.") → 그림 →
// "{닉네임}님의 사주를 보시는건가요? 아니면 다른 분의 사주를 대신 봐주시나요?"
// · 내 사주 → 지난번 생년월일·시간·태어난 곳을 그대로 쓰고 바로 고민 쓰기로
// · 다른 분 사주 → 생년월일 화면(지난 값이 미리 채워져 있고 바꿀 수 있음)
export default function AgainForm({ slug, art }: { slug: TestSlug; art: string }) {
  const router = useRouter();
  const [nick, setNick] = useState("");
  const [fromTest, setFromTest] = useState<TestSlug | null>(null);
  const [last, setLast] = useState<BirthInput | null>(null);

  useEffect(() => {
    const d = readDraft();
    if (!d.nickname) return router.replace(flowPath(slug, "welcome"));
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setNick(d.nickname);
    if (d.birth) setLast(d.birth);
    void authFetch("/api/me/birth", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j: { last: BirthInput | null; lastTest: string | null } | null) => {
        if (j?.last) setLast(j.last);
        if (j?.lastTest && isTestSlug(j.lastTest) && j.lastTest !== slug) setFromTest(j.lastTest);
      })
      .catch(() => {});
  }, [router, slug]);

  function mine() {
    if (!last) return router.push(flowPath(slug, "birth"));
    // 지난 결과를 만들 때 이 계정이 이미 만 14세·약관 동의를 했다(서버가 ageOk 없이는 결과를 만들지 않음).
    saveDraft({ birth: last, ageOk: true, firstTimer: "본 적 있어요" });
    router.push(flowPath(slug, "worry"));
  }

  function other() {
    // 다른 분 사주: 생년월일 화면에서 바꿀 수 있게. 만 14세·약관 동의는 그 화면에서 다시 체크한다.
    saveDraft({ ageOk: false, firstTimer: "본 적 있어요", ...(last ? { birth: last } : {}) });
    router.push(flowPath(slug, "birth"));
  }

  if (!nick) return null;
  const name = testName(slug);
  const from = fromTest ? testName(fromTest) : null;
  return (
    <div className="pg">
      <h2 className="pre">{`${name}에 오신\n${nick}님을 환영합니다.`}</h2>
      {from && <p className="sub">{`${from}${eulReul(from)} 보고 와주셨네요.`}</p>}
      <div className="step-art" style={{ padding: "6px 0 4px" }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="feed" alt="" src={art} width={720} height={720} />
      </div>
      <p className="sub pre">{`${nick}님의 사주를 보시는 건가요?\n아니면 다른 분의 사주를 대신 봐주시나요?`}</p>
      <button type="button" className="btn" onClick={mine}>
        내 사주를 볼게요
      </button>
      <button type="button" className="btn ghost" onClick={other}>
        다른 분의 사주를 봐 드릴게요
      </button>
    </div>
  );
}
