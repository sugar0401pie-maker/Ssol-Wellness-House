"use client";

// 관리자 화면(/admin, 대표님 2026-12-03 "타로 테스트 애드민처럼"): 쏠 타로 하우스 관리자와 같은 구성 —
// 날짜를 고르면 그 날 하루·처음부터 그 날까지의 단계 표(전 단계 대비 전환율), 최근 7일, 참가자 데이터 엑셀.
// 사주는 테스트가 넷이라 '테스트' 고르기를 더했다. 관리자 이메일·암호 확인은 서버가 한다 — 이 화면은 결과만 보여 준다.
import "./admin.css";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { getAccessToken, getRealSession } from "@/lib/supabase/browser";
import { kstToday } from "@/lib/admin/kstDay";
import type { FunnelRow, TestFilter } from "@/lib/admin/funnel";
import PageFoot from "@/components/common/PageFoot";

type Summary = { day: string; funnel: FunnelRow[]; recent: { day: string; values: Record<string, number> }[]; firstVisitDay: string | null; countsReady: boolean };
type Range = "day" | "until" | "paid" | "utm" | "events";

const TESTS: { v: TestFilter; label: string }[] = [
  { v: "all", label: "전체" },
  { v: "total", label: "종합사주" },
  { v: "love", label: "연애운" },
  { v: "career", label: "직장운" },
  { v: "money", label: "재물운" },
];

const fmt = (n: number) => n.toLocaleString("ko-KR");
const pct = (r: number | null) => (r === null ? "–" : `${r.toFixed(1)}%`);

// 입장 암호는 이 화면의 메모리에만 둔다(브라우저 저장소에 넣지 않음 — 새로고침하면 다시 입력). 서버가 요청마다 확인한다.
async function authed(path: string, pass: string): Promise<Response> {
  const token = await getAccessToken();
  const headers: Record<string, string> = { "x-admin-pass": pass };
  if (token) headers.Authorization = `Bearer ${token}`;
  return fetch(path, { headers, cache: "no-store" });
}

export default function AdminDashboard() {
  const router = useRouter();
  const [day, setDay] = useState(() => kstToday());
  const [test, setTest] = useState<TestFilter>("all");
  const [data, setData] = useState<Summary | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState<"" | Range>("");
  const [pass, setPass] = useState<string | null>(null);
  const [passInput, setPassInput] = useState("");
  const [loggedIn, setLoggedIn] = useState(false);

  // 로그인 확인 → 안 돼 있으면 로그인 화면으로(로그인 뒤 여기로 돌아옴). 로그인돼 있으면 입장 암호를 묻는다.
  useEffect(() => {
    void getRealSession().then((s) => {
      if (!s) router.replace("/login?next=/admin");
      else setLoggedIn(true);
    });
  }, [router]);

  const load = useCallback(async (d: string, t: TestFilter, p: string) => {
    setErr(null);
    const res = await authed(`/api/admin/summary?day=${d}&test=${t}`, p);
    const j = await res.json().catch(() => ({}));
    if (!res.ok) {
      setData(null);
      if (res.status === 423) setPass(null); // 암호가 틀리면 다시 묻는다
      setErr(j.error ?? "불러오지 못했어요.");
      return;
    }
    setData(j as Summary);
  }, []);

  useEffect(() => {
    if (!pass) return;
    const t = setTimeout(() => void load(day, test, pass), 0);
    return () => clearTimeout(t);
  }, [day, test, pass, load]);

  const download = async (range: Range) => {
    if (!pass) return;
    setBusy(range);
    setErr(null);
    try {
      const res = await authed(`/api/admin/export?day=${day}&range=${range}`, pass);
      if (res.status === 423) setPass(null);
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        throw new Error(j.error ?? "내려받지 못했어요.");
      }
      const name = /filename="([^"]+)"/.exec(res.headers.get("content-disposition") ?? "")?.[1] ?? `ssol-saju_${day}.xlsx`;
      const url = URL.createObjectURL(await res.blob());
      const a = document.createElement("a");
      a.href = url;
      a.download = name;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "내려받지 못했어요.");
    } finally {
      setBusy("");
    }
  };

  return (
    <>
      <main className="adm">
        <header className="head">
          <div>
            <h1>쏠 사주 하우스 · 관리자</h1>
            <p className="note">날짜는 한국 시간 기준이에요.</p>
          </div>
          <div className="ctrl">
            <label>
              테스트{" "}
              <select value={test} onChange={(e) => setTest(e.target.value as TestFilter)}>
                {TESTS.map((t) => (
                  <option key={t.v} value={t.v}>
                    {t.label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              기준 날짜{" "}
              <input type="date" value={day} max={kstToday()} onChange={(e) => e.target.value && setDay(e.target.value)} />
            </label>
          </div>
        </header>

        {err && <p className="err">{err}</p>}

        {loggedIn && !pass && (
          <section className="card pass">
            <h2>관리자 암호</h2>
            <p className="note" style={{ marginBottom: 10 }}>
              관리자 계정으로 로그인했어도 암호를 한 번 더 넣어야 볼 수 있어요. 쏠 타로 하우스 관리자와 같은 암호예요.
            </p>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (passInput) setPass(passInput);
                setPassInput("");
              }}
            >
              <input type="password" autoComplete="current-password" value={passInput} onChange={(e) => setPassInput(e.target.value)} aria-label="관리자 암호" />
              <button type="submit" className="main">
                들어가기
              </button>
            </form>
          </section>
        )}

        {data && (
          <section className="card">
            <h2>
              단계별 숫자 ({data.day} · {TESTS.find((t) => t.v === test)?.label})
            </h2>
            <div className="scroll">
              <table>
                <thead>
                  <tr>
                    <th>단계</th>
                    <th>그 날</th>
                    <th>전 단계 대비</th>
                    <th>누적(그 날까지)</th>
                    <th>전 단계 대비</th>
                  </tr>
                </thead>
                <tbody>
                  {data.funnel.map((r) => (
                    <tr key={r.metric}>
                      <td>{r.label}</td>
                      <td>{fmt(r.day)}</td>
                      <td className="dim">{pct(r.dayRate)}</td>
                      <td>{fmt(r.total)}</td>
                      <td className="dim">{pct(r.totalRate)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="note">
              {data.countsReady
                ? `방문은 테스트 첫 화면을 연 횟수(같은 탭에서는 테스트마다 한 번), 시작은 닉네임 화면까지 온 횟수예요${data.firstVisitDay ? ` — ${data.firstVisitDay}부터 셌어요. 그 전 날짜가 들어간 누적은 방문·시작보다 결과가 많을 수 있어요` : ""}. `
                : "방문·시작 숫자 표가 아직 없어요(supabase/saju_admin.sql 실행 필요). 결과·결제 숫자는 그대로 보여요. "}
              결과·결제는 처음부터 저장된 결과에서 세요. 결제는 실제 카카오페이 결제만(마스터 계정 무료 열람 제외).
            </p>
          </section>
        )}

        {data && (
          <section className="card">
            <h2>최근 7일</h2>
            <div className="scroll">
              <table>
                <thead>
                  <tr>
                    <th>날짜</th>
                    <th>방문</th>
                    <th>시작</th>
                    <th>결과</th>
                    <th>결제</th>
                    <th>결제/결과</th>
                    <th>안전 안내</th>
                  </tr>
                </thead>
                <tbody>
                  {data.recent.map((r) => (
                    <tr key={r.day}>
                      <td>{r.day}</td>
                      <td>{fmt(r.values.visit)}</td>
                      <td>{fmt(r.values.started)}</td>
                      <td>{fmt(r.values.result)}</td>
                      <td>{fmt(r.values.paid)}</td>
                      <td className="dim">{r.values.result ? pct(Math.round((r.values.paid / r.values.result) * 1000) / 10) : "–"}</td>
                      <td>{fmt(r.values.safety)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {data && (
          <section className="card">
            <h2>참가자 데이터 엑셀</h2>
            <p className="note" style={{ marginBottom: 10 }}>
              만든 시각·테스트·닉네임·이메일·로그인 수단·고민 글·안전 단계·생년월일·태어난 시간·태어난 곳·성별·결제·광고 소재(utm)가 들어 있어요. 고객의 민감한 정보가 담긴 파일이니 공유·보관에 주의해 주세요. 네 테스트가 모두 들어가요(위 테스트 고르기와 상관없음). ‘광고 소재별 집계’는 utm 주소로 들어온 방문·시작·결과·결제(건수·금액)를 날짜 × 테스트 × utm_source × utm_campaign × utm_content로 묶어요. ‘방문별 기록’은 방문(브라우저 탭) 하나를 한 줄로 — 본 쪽, 마지막 쪽, 결제 상자를 본 쪽, 결제, 공유, 챌린지·쏘웰라 AI 이동, 로그인 수단, utm(생년월일·고민 글·닉네임은 없음).
            </p>
            <div className="btns">
              <button type="button" className="main" disabled={busy !== ""} onClick={() => void download("day")}>
                {busy === "day" ? "만드는 중…" : `${day} 하루 내려받기`}
              </button>
              <button type="button" disabled={busy !== ""} onClick={() => void download("until")}>
                {busy === "until" ? "만드는 중…" : `처음부터 ${day}까지 내려받기`}
              </button>
              <button type="button" disabled={busy !== ""} onClick={() => void download("paid")}>
                {busy === "paid" ? "만드는 중…" : `${day}까지 결제분 내려받기`}
              </button>
              <button type="button" disabled={busy !== ""} onClick={() => void download("utm")}>
                {busy === "utm" ? "만드는 중…" : `${day}까지 광고 소재별 집계 내려받기`}
              </button>
              <button type="button" disabled={busy !== ""} onClick={() => void download("events")}>
                {busy === "events" ? "만드는 중…" : `${day}까지 방문별 기록 내려받기`}
              </button>
            </div>
          </section>
        )}
      </main>
      <PageFoot />
    </>
  );
}
