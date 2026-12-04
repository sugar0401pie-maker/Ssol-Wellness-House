"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { readDraft, saveDraft } from "./draft";
import { fill } from "@/lib/text";
import { flowPath, type TestSlug } from "@/lib/tests";
import { track } from "@/lib/events/track";
import { lenBucket } from "@/lib/events/spec";
import { shuffled } from "@/lib/worryExamples";

type Copy = {
  title: string;
  sub: string;
  hint: string;
  min_len: number;
  max_len: number;
  too_short: string;
  button_submit: string;
  footnote: string;
  rotate_seconds: number;
  short: string;
  examples: string[]; // 테스트별 예시 6개(A안 — 짧은 한 문장 순환)
  example_variant: "A" | "B" | "site";
  examples_fixed: number | null; // 앞에서부터 이만큼은 순서대로, 그 뒤는 무작위(없으면 목록 순서)
};

// /{type}/worry — 예시 3초 순환, 10자 미만 보충 안내, 비워 두고 제출하면 고민 없이 넘어간다.
// 제출하면 서버가 안전 확인을 먼저 하고(위기 → /safety), 짧은 고민이면 다시 묻기(/{type}/worry/followup)로 보낸다.
export default function WorryForm({ slug, copy }: { slug: TestSlug; copy: Copy }) {
  const router = useRouter();
  const [nick, setNick] = useState("");
  const [text, setText] = useState("");
  const [ex, setEx] = useState(0);
  const [list, setList] = useState<string[]>(copy.examples); // 화면에 돌릴 예시 순서
  const [warn, setWarn] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [askSkip, setAskSkip] = useState(false); // 비워 두고 제출할 때 한 번 묻는 팝업

  useEffect(() => {
    const d = readDraft();
    if (!d.nickname || !d.birth) {
      router.replace(flowPath(slug, "birth"));
      return;
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setNick(d.nickname);
    if (d.worry) setText(d.worry);
  }, [router, slug]);

  // 예시 돌리기. examples_fixed가 있으면 앞의 그 개수는 순서대로 한 번, 그 뒤는 무작위 —
  // 나머지를 여러 번 새로 섞어 이어 붙여 두고, 끝까지 가면 앞부분을 건너뛰고 나머지부터 다시(대표님 2026-12-04, 종합사주).
  // 첫 예시는 서버 화면과 같아야 해서 섞기는 화면이 뜬 뒤에 한다.
  useEffect(() => {
    const n = copy.examples.length;
    if (!n) return;
    const fixed = copy.examples_fixed && copy.examples_fixed < n ? copy.examples_fixed : 0;
    const seq = fixed
      ? [...copy.examples.slice(0, fixed), ...Array.from({ length: 8 }, () => shuffled(copy.examples.slice(fixed))).flat()]
      : copy.examples;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setList(seq);
    const t = window.setInterval(() => setEx((i) => (i + 1 < seq.length ? i + 1 : fixed)), copy.rotate_seconds * 1000);
    return () => window.clearInterval(t);
  }, [copy.examples, copy.examples_fixed, copy.rotate_seconds]);

  async function go(worry: string) {
    // 이벤트 기록(개발 요청서 ②): 고민 글은 보내지 않고 글자 수 구간만
    track("worry_submit", { len_bucket: lenBucket(worry), skipped: worry.trim() === "", example_variant: copy.example_variant }, { test: slug });
    setBusy(true);
    setErr("");
    saveDraft({ worry, answers: [], followup: null, safetyToken: null });
    try {
      const res = await fetch("/api/worry", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ slug, text: worry, nickname: nick }),
      });
      const j = await res.json();
      if (j.next === "safety") return router.push("/safety");
      if (typeof j.safetyToken === "string") saveDraft({ safetyToken: j.safetyToken });
      if (j.next === "followup") {
        saveDraft({ followup: { intro: j.intro, question: j.question } });
        return router.push(flowPath(slug, "worry/followup"));
      }
      router.push(flowPath(slug, "calc"));
    } catch {
      setErr("잠시 연결이 끊겼어요. 다시 눌러 주세요.");
      setBusy(false);
    }
  }

  function submit() {
    const t = text.trim();
    // 고민을 비워 두고 누르면 팝업으로 한 번 묻고, '그냥 넘어갈게요'면 고민 없이 넘어간다(owner 2026-11-30)
    if (!t) return setAskSkip(true);
    if ([...t].length < copy.min_len && !warn) {
      setWarn(true); // 한 번 안내하고, 그래도 누르면 그대로 넘어간다
      return;
    }
    go(t);
  }

  return (
    <div className="pg">
      <h2 className="pre">{fill(copy.title, { nickname: nick, short: copy.short })}</h2>
      <div className="field">
        <textarea
          className="inp"
          value={text}
          maxLength={copy.max_len}
          placeholder={list[ex] ?? ""}
          onChange={(e) => {
            setText(e.target.value);
            setWarn(false);
          }}
        />
        <p className="sub" style={{ textAlign: "right", margin: "4px 0 0" }}>
          {[...text].length}/{copy.max_len}
        </p>
        {/* 대표님 지정 문구(2026-11-30). 엔진의 sub·hint·footnote 안내 줄은 쓰지 않는다 */}
        <p className="hint">상황이나 고민에 대해 더 자세하게 적을수록 명확한 사주 풀이에 도움이 돼요.</p>
        {warn && <p className="err">{copy.too_short}</p>}
        {err && <p className="err">{err}</p>}
      </div>
      <button className="btn" disabled={busy} onClick={submit}>
        {copy.button_submit}
      </button>
      {askSkip && (
        <div className="pop-back" role="dialog" aria-modal="true" aria-labelledby="skip-q" onClick={() => setAskSkip(false)}>
          <div className="pop" onClick={(e) => e.stopPropagation()}>
            <button type="button" className="pop-x" aria-label="닫기" onClick={() => setAskSkip(false)}>
              ×
            </button>
            {/* 문구는 대표님이 준 그대로(owner 2026-11-30) */}
            <p id="skip-q" className="pop-msg">
              {`${nick}님이 고민을 써주시면 더 정확한 사주풀이를 보실 수 있어요~! ଘ(੭ˊᵕˋ)੭* ੈ✩‧₊˚\n정말로 안쓰고 제출하실 건가요?!`}
            </p>
            <div className="pop-btns">
              <button type="button" className="btn" onClick={() => setAskSkip(false)}>
                고민 작성할게요
              </button>
              <button
                type="button"
                className="btn white"
                disabled={busy}
                onClick={() => {
                  setAskSkip(false);
                  go("");
                }}
              >
                그냥 넘어갈게요
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
