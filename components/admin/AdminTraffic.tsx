"use client";

import { useCallback, useEffect, useState } from "react";
import { getAccessToken } from "@/lib/supabase/browser";
import type { Traffic } from "@/lib/analytics/summary";

// 관리자 대시보드 "방문·유입"(2026-12-04 대표님). 앱(app.ssolwellnesshouse.com)에 들어온 기기 수·로그인한 사람·어디서 왔는지.
// 숫자는 서버(/api/admin/traffic)가 세어 준다. 이 화면은 보여 주기만 한다.
type Resp = Traffic & { days: number; since: string; asOf: string };

const nf = (n: number) => n.toLocaleString("ko-KR");

export default function AdminTraffic({ onNeedPassword }: { onNeedPassword: () => void }) {
  const [days, setDays] = useState(30);
  const [data, setData] = useState<Resp | null>(null);
  const [err, setErr] = useState("");

  const load = useCallback(async (n: number) => {
    setErr("");
    try {
      const token = await getAccessToken();
      const res = await fetch(`/api/admin/traffic?days=${n}`, { headers: token ? { Authorization: `Bearer ${token}` } : {}, cache: "no-store" });
      if (res.status === 401) { onNeedPassword(); return; }
      const body = await res.json();
      if (!res.ok) { setErr(body.error ?? "불러오지 못했어요."); return; }
      setData(body as Resp);
    } catch {
      setErr("네트워크 오류로 불러오지 못했어요.");
    }
  }, [onNeedPassword]);

  // eslint-disable-next-line react-hooks/set-state-in-effect -- 기간을 바꿀 때마다 다시 불러오기(표준 데이터 패칭 패턴)
  useEffect(() => { void load(days); }, [load, days]);

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="text-[16px] font-medium text-navy">방문·유입</h2>
          <p className="mt-1 text-[12px] leading-5 text-slate-400">앱(app.ssolwellnesshouse.com) 화면을 연 기기 기준이에요. 방문자 = 그날 들어온 기기 수(같은 사람이 휴대폰·PC로 오면 2). 검색엔진·봇은 빼고 세요. 메인·사주·타로·점성술 사이트 안의 방문은 들어 있지 않아요(그쪽에서 앱으로 넘어온 것만 유입으로 보여요). 2026-12-04부터 쌓여요.</p>
        </div>
        <div className="flex gap-1">
          {[7, 30, 90].map((n) => (
            <button key={n} type="button" onClick={() => setDays(n)} className={`rounded-full border px-3 py-1 text-[12px] ${days === n ? "border-navy bg-navy text-white" : "border-line text-slate-600"}`}>{n}일</button>
          ))}
        </div>
      </div>

      {err && <p className="text-[13px] text-red-600">{err} <button type="button" onClick={() => void load(days)} className="underline">다시 불러오기</button></p>}
      {!err && !data && <p className="py-6 text-center text-[13px] text-slate-500">불러오고 있어요…</p>}
      {data && <TrafficBody t={data} />}
    </section>
  );
}

function Box({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="rounded-2xl border border-line bg-white p-4">
      <p className="text-[12px] text-slate-500">{label}</p>
      <p className="mt-1 text-[24px] font-medium text-navy">{value}</p>
      {sub && <p className="mt-1 text-[11px] leading-4 text-slate-400">{sub}</p>}
    </div>
  );
}

function Table({ title, note, head, rows }: { title: string; note?: string; head: string[]; rows: (string | number)[][] }) {
  return (
    <div className="rounded-2xl border border-line bg-white p-4">
      <h3 className="text-[14px] font-medium text-slate-700">{title}</h3>
      {note && <p className="mt-1 text-[11px] leading-4 text-slate-400">{note}</p>}
      {rows.length === 0 ? (
        <p className="mt-3 text-[12px] text-slate-400">아직 기록이 없어요.</p>
      ) : (
        <table className="mt-2 w-full text-[12px]">
          <thead>
            <tr className="text-slate-400">{head.map((h, i) => <th key={h} className={`py-1 font-normal ${i ? "text-right" : "text-left"}`}>{h}</th>)}</tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map((r) => (
              <tr key={String(r[0])}>{r.map((c, i) => <td key={i} className={`py-1.5 ${i ? "text-right tabular-nums text-slate-700" : "text-slate-700"}`}>{typeof c === "number" ? nf(c) : c}</td>)}</tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

function TrafficBody({ t }: { t: Resp }) {
  const { totals: s, daily } = t;
  const maxBar = Math.max(1, ...daily.map((d) => d.visitors));
  const shown = daily.length > 31 ? daily.slice(-31) : daily;
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Box label={`방문자(${t.days}일)`} value={nf(s.visitors)} sub={`화면 열람 ${nf(s.views)}회`} />
        <Box label="로그인한 방문자" value={nf(s.loggedInVisitors)} sub="로그인 상태로 화면을 연 기기" />
        <Box label={`새 계정(${t.days}일)`} value={nf(s.newAccounts)} sub={`쏘웰라 시작(약관 동의) ${nf(s.ssowellaStarts)}`} />
        <Box label="유입 경로가 남은 새 계정" value={nf(s.tracked)} sub="앱에서 가입한 사람만 남아요(사주 등 다른 사이트에서 만든 계정은 '기록 없음')" />
      </div>

      <div className="rounded-2xl border border-line bg-white p-4">
        <h3 className="mb-3 text-[14px] font-medium text-slate-700">날짜별 방문자{daily.length > shown.length ? " (최근 31일)" : ""}</h3>
        <div className="flex items-end gap-1" style={{ height: 96 }}>
          {shown.map((d) => (
            <div key={d.day} className="flex flex-1 flex-col items-center justify-end gap-0.5" title={`${d.day} 방문자 ${d.visitors} · 로그인 ${d.loggedIn} · 쏠마을 ${d.community} · 열람 ${d.views}`}>
              <div className="flex w-full items-end gap-px" style={{ height: 72 }}>
                <div className="flex-1 rounded-t bg-navy" style={{ height: `${(d.visitors / maxBar) * 100}%`, minHeight: d.visitors ? 2 : 0 }} />
                <div className="flex-1 rounded-t bg-emerald-400" style={{ height: `${(d.loggedIn / maxBar) * 100}%`, minHeight: d.loggedIn ? 2 : 0 }} />
                <div className="flex-1 rounded-t bg-amber-400" style={{ height: `${(d.community / maxBar) * 100}%`, minHeight: d.community ? 2 : 0 }} />
              </div>
              <span className="text-[9px] text-slate-400">{d.day.slice(8)}</span>
            </div>
          ))}
        </div>
        <p className="mt-2 text-[11px] text-slate-400">
          <span className="mr-1 inline-block h-2 w-2 rounded-sm bg-navy" />방문자
          <span className="ml-2 mr-1 inline-block h-2 w-2 rounded-sm bg-emerald-400" />로그인
          <span className="ml-2 mr-1 inline-block h-2 w-2 rounded-sm bg-amber-400" />쏠마을 방문 · 막대에 손을 올리면 숫자가 보여요
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <Table title="어디서 왔나(유입 경로)" note="처음 들어온 화면 기준. 사이트 안 이동은 빼요." head={["경로", "기기", "들어온 횟수"]} rows={t.sources.slice(0, 15).map((r) => [r.label, r.visitors, r.count])} />
        <Table title="많이 본 화면" head={["화면", "기기", "열람"]} rows={t.pages.slice(0, 15).map((r) => [r.label, r.visitors, r.count])} />
        <Table title="새 계정 — 처음 들어온 경로" note="가입한 사람이 앱에 처음 들어왔을 때의 경로." head={["경로", "새 계정", "쏘웰라 시작"]} rows={t.signupsBySource.slice(0, 15).map((r) => [r.label, r.all, r.ssowella])} />
        <Table title="새 계정 — 처음 본 화면" note="예: 쏠마을 글을 보고 가입했는지." head={["화면", "새 계정", "쏘웰라 시작"]} rows={t.signupsByLanding.slice(0, 15).map((r) => [r.label, r.all, r.ssowella])} />
      </div>
    </div>
  );
}
