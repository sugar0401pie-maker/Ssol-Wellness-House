"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { readDraft, saveDraft } from "./draft";
import { flowPath, type TestSlug } from "@/lib/tests";

// /{type}/experience — '사주를 본 적이 있나요?'를 자기 화면으로(owner 2026-11-28, 타로의 /experience와 같은 자리).
// 문구는 ui_copy.sal_intro.ask 그대로. '처음이에요'를 누르면 바로 살 소개 3장(/about-sal/1 → 3)을 보여 주고, 다 읽으면 생년월일 입력으로(owner 2026-11-30).
export default function ExperienceForm({ slug, copy }: { slug: TestSlug; copy: { question: string; options: string[] } }) {
  const router = useRouter();
  const [nick, setNick] = useState("");

  useEffect(() => {
    const d = readDraft();
    if (!d.nickname) return router.replace(flowPath(slug, "welcome")); // 닉네임 없이 바로 들어온 경우
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setNick(d.nickname);
  }, [router, slug]);

  function pick(o: string) {
    saveDraft({ firstTimer: o });
    const birth = flowPath(slug, "birth");
    router.push(o === "처음이에요" ? `/about-sal/1?next=${encodeURIComponent(birth)}&test=${slug}` : birth);
  }

  if (!nick) return null;
  return (
    <div className="pg">
      <h2 className="pre">{`${nick}님,\n${copy.question}`}</h2>
      {copy.options.map((o, i) => (
        <button key={o} type="button" className={i === 0 ? "btn ghost" : "btn"} onClick={() => pick(o)}>
          {o}
        </button>
      ))}
    </div>
  );
}
