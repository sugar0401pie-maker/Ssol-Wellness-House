"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { readDraft, saveDraft } from "./draft";
import { fill } from "@/lib/text";
import type { BirthInput } from "@/lib/types";
import { flowPath, type TestSlug } from "@/lib/tests";
import { authFetch } from "@/components/auth/authFetch";
import { track } from "@/lib/events/track";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Copy = Record<string, any>;

const thisYear = new Date().getFullYear();
const YEARS = Array.from({ length: thisYear - 14 - 1900 + 1 }, (_, i) => thisYear - 14 - i);
const range = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => a + i);

// /{type}/birth — 만 14세 체크 한 줄(팝업 없음) · 양력/음력/윤달 · 시간(모르면 시간대) · 시·도 · 성별
export default function BirthForm({ slug, copy, regions }: { slug: TestSlug; copy: Copy; regions: string[] }) {
  const router = useRouter();
  const [nick, setNick] = useState("");
  const [b, setB] = useState<BirthInput>({
    calendar: "양력",
    year: 1995,
    month: 1,
    day: 1,
    timeKnown: true,
    hour: 12,
    minute: 0,
    timeSlot: null,
    region: null,
    gender: "선택 안 함",
  });
  const [ageOk, setAgeOk] = useState(false);

  useEffect(() => {
    const d = readDraft();
    if (!d.nickname) {
      router.replace(flowPath(slug, "welcome"));
      return;
    }
    // 브라우저 저장값을 처음 한 번 화면에 채운다
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setNick(d.nickname);
    if (d.birth) setB(d.birth);
    if (d.ageOk) setAgeOk(true);
    // 이번에 아직 입력한 적이 없으면: 이 계정의 지난 사주 입력 전부(다른 테스트로 넘어갈 때, 대표님 2026-11-30),
    // 없으면 쏘웰라 프로필의 생년월일(양력, 대표님 2026-11-30)을 미리 채운다. 만 14세·약관 동의는 매번 직접 체크.
    if (!d.birth) {
      authFetch("/api/me/birth", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((j: { birth: { year: number; month: number; day: number } | null; last: BirthInput | null } | null) => {
          if (j?.last) return setB(j.last);
          const p = j?.birth;
          if (p) setB((x) => ({ ...x, calendar: "양력", year: p.year, month: p.month, day: p.day }));
        })
        .catch(() => {});
    }
  }, [router, slug]);

  const set = <K extends keyof BirthInput>(k: K, v: BirthInput[K]) => setB((x) => ({ ...x, [k]: v }));
  const slots: string[] = copy.time_slots;
  const ready = ageOk && (b.timeKnown || b.timeSlot);

  function next() {
    if (!ready) return;
    saveDraft({ birth: b, ageOk });
    // 이벤트 기록(개발 요청서 ②): 태어난 시각을 아는지만(값은 보내지 않음)
    track("birth_submit", { has_hour: Boolean(b.timeKnown) }, { test: slug });
    // 입력 확인 화면 없이 바로 고민 쓰기로(owner 2026-11-30 hard rule: 작성한 정보를 확인하는 페이지를 만들지 않는다).
    // 살 소개는 '처음이에요'를 누른 바로 뒤에 이미 보여 줬다(ExperienceForm).
    router.push(flowPath(slug, "worry"));
  }

  return (
    <div className="pg">
      <h2>{fill(copy.title, { nickname: nick })}</h2>
      <p className="sub">{copy.sub}</p>

      <div className="field">
        <div className="chips">
          {(copy.calendar as BirthInput["calendar"][]).map((c) => (
            <button key={c} type="button" className="chip" aria-pressed={b.calendar === c} onClick={() => set("calendar", c)}>
              {c}
            </button>
          ))}
        </div>
      </div>

      <div className="field row3">
        <select className="inp" aria-label="년" value={b.year} onChange={(e) => set("year", Number(e.target.value))}>
          {YEARS.map((y) => (
            <option key={y} value={y}>
              {y}년
            </option>
          ))}
        </select>
        <select className="inp" aria-label="월" value={b.month} onChange={(e) => set("month", Number(e.target.value))}>
          {range(1, 12).map((m) => (
            <option key={m} value={m}>
              {m}월
            </option>
          ))}
        </select>
        <select className="inp" aria-label="일" value={b.day} onChange={(e) => set("day", Number(e.target.value))}>
          {range(1, 31).map((d) => (
            <option key={d} value={d}>
              {d}일
            </option>
          ))}
        </select>
      </div>

      <div className="field">
        <span className="lb">{copy.time_label}</span>
        {b.timeKnown && (
          <div className="row2">
            <select className="inp" aria-label="시" value={b.hour} onChange={(e) => set("hour", Number(e.target.value))}>
              {range(0, 23).map((h) => (
                <option key={h} value={h}>
                  {h}시
                </option>
              ))}
            </select>
            <select className="inp" aria-label="분" value={b.minute} onChange={(e) => set("minute", Number(e.target.value))}>
              {range(0, 59).map((m) => (
                <option key={m} value={m}>
                  {m}분
                </option>
              ))}
            </select>
          </div>
        )}
        <label className="check">
          <input
            type="checkbox"
            checked={!b.timeKnown}
            onChange={(e) => setB((x) => ({ ...x, timeKnown: !e.target.checked, timeSlot: e.target.checked ? x.timeSlot : null }))}
          />
          {copy.time_unknown}
        </label>
        {!b.timeKnown && (
          <>
            <div className="chips">
              {slots.map((s) => (
                <button key={s} type="button" className="chip" aria-pressed={b.timeSlot === s} onClick={() => set("timeSlot", s)}>
                  {s}
                </button>
              ))}
            </div>
            <p className="hint">{copy.time_note}</p>
          </>
        )}
      </div>

      <div className="field">
        <span className="lb">{copy.place_label}</span>
        <select className="inp" value={b.region ?? ""} onChange={(e) => set("region", e.target.value || null)}>
          <option value="">-</option>
          {regions.map((r) => (
            <option key={r} value={r}>
              {r}
            </option>
          ))}
        </select>
      </div>

      <div className="field">
        <span className="lb">{copy.gender_label}</span>
        <div className="chips">
          {(copy.gender as BirthInput["gender"][]).map((g) => (
            <button key={g} type="button" className="chip" aria-pressed={b.gender === g} onClick={() => set("gender", g)}>
              {g}
            </button>
          ))}
        </div>
        {b.gender === "선택 안 함" && <p className="hint">{copy.gender_note}</p>}
      </div>

      <label className="check">
        <input type="checkbox" checked={ageOk} onChange={(e) => setAgeOk(e.target.checked)} />
        {/* 문구는 대표님 지정(2026-11-30). 엔진 문구(age_check)와 그 아래 생년월일 안내 한 줄(privacy)은 쓰지 않는다 */}
        <span>
          [필수] 만 14세 이상이고, 사이트의{" "}
          {/* 새 창으로 열어 입력하던 내용이 그대로 남게(대표님 2026-11-30: 처리방침·이용약관 링크) */}
          <a href="/legal#privacy" target="_blank" rel="noreferrer" style={{ textDecoration: "underline", color: "inherit" }}>
            개인정보처리방침
          </a>
          과{" "}
          <a href="/legal#terms" target="_blank" rel="noreferrer" style={{ textDecoration: "underline", color: "inherit" }}>
            이용약관
          </a>
          에 동의합니다
        </span>
      </label>

      <button className="btn" disabled={!ready} onClick={next}>
        {copy.button}
      </button>
    </div>
  );
}
