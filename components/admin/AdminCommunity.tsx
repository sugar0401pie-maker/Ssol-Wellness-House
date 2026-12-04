"use client";

import { useCallback, useEffect, useState } from "react";
import { getAccessToken } from "@/lib/supabase/browser";
import { CHARACTERS } from "@/lib/community/characters";
import { HEADS, TOPICS } from "@/lib/community/topics";
import { ROLE_LABELS, type Role } from "@/lib/community/aiRules";
import { LEVEL_LABEL, CATEGORY_LABEL } from "@/lib/community/alerts";

// 관리자 화면 "쏠마을" 칸(2026-11-30). 보여 주기만 하고, 권한·기록은 서버(/api/admin/community)가 맡는다.
async function api(init?: RequestInit, query = ""): Promise<Response> {
  const token = await getAccessToken();
  return fetch(`/api/admin/community${query}`, { ...init, headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) }, cache: "no-store" });
}

type Flag = { id: string; target_kind: string; target_id: string; post_id: string; source: string; category: string; level: "low" | "mid" | "high" | "crisis"; created_at: string; postN: number | null; postTitle: string; postStatus: string | null; excerpt: string };
type Draft = { id: string; post_id: string; reply_to_comment_id?: string | null; role: Role; branch_code: string | null; draft_body: string; postN: number | null; postTitle: string; postBody: string; replyTo: string | null };
type PostRow = { id: string; n: number; head: string; topic: string; title: string; status: string; safety_flag: string | null; author_kind: string; author_ip: string | null; authorCode: string | null; report_count: number; like_count: number; like_adjust: number; comment_count: number; pinned_until: string | null; crowned_at: string | null; crown_locked: boolean; is_notice?: boolean; created_at: string };
type Data = {
  flags: Flag[];
  drafts: Draft[];
  posts: PostRow[];
  postsTotal: number;
  postsPage: number;
  postsPageSize: number;
  bans: { code: string; userId: string; until_at: string | null; reason: string | null }[];
  examples: { id: string; kind: string; role: string | null; body: string; note: string | null; source: string }[];
  metrics: { pending: number; approved: number; edited: number; deleted: number; approvalRate: number | null; editRate: number | null };
  settings: { captureMode: boolean; aiAutoPublish: boolean; wordlist: string[]; toneGuide: string };
  schedule: Schedule;
  inbox: Inbox;
  memberComments: MemberComment[];
  activity: Record<"today" | "d7" | "d30" | "all", { posts: number; comments: number; people: number }> | null;
};
type MemberComment = { id: string; postN: number | null; postTitle: string; reply: boolean; excerpt: string; status: string; at: string; authorCode: string | null };
type Inbox = {
  posts: { id: string; n: number; title: string; excerpt: string; at: string; aiPending: number; authorCode: string | null }[];
  comments: { id: string; postId: string; postN: number | null; postTitle: string; excerpt: string; at: string; aiPending: number; authorCode: string | null }[];
  totalPosts: number;
  totalComments: number;
};
type Schedule = {
  now: string;
  posted: number;
  scheduled: number;
  commentsPosted: number;
  commentsScheduled: number;
  notShown: { id: string; n: number; title: string; status: string; at: string }[];
  upcoming: { id: string; n: number; title: string; status: string; at: string; comments: number }[];
  byDay: { day: string; posted: number; scheduled: number }[];
};
type EditPost = { id: string; n: number; head: string | null; topic: string | null; title: string; body: string; tags: string[]; status: string; is_notice: boolean; created_at: string };
const kstTime = (iso: string) => new Date(iso).toLocaleString("ko-KR", { timeZone: "Asia/Seoul", month: "numeric", day: "numeric", weekday: "short", hour: "2-digit", minute: "2-digit" });

const box = "rounded-2xl border border-line bg-white p-5";
const btn = "rounded-lg border border-line px-2.5 py-1 text-[12.5px] text-slate-700";
const primary = "rounded-lg bg-navy px-3 py-1.5 text-[13px] text-white disabled:opacity-50";
const sel = "rounded-lg border border-line px-2 py-1 text-[12.5px]";
const STATUS_KO: Record<string, string> = { public: "공개", held: "보류", hidden: "숨김", deleted: "삭제" };
const headLabel = (k: string) => HEADS.find((h) => h.key === k)?.label ?? k;

export default function AdminCommunity({ onNeedPassword }: { onNeedPassword: () => void }) {
  const [data, setData] = useState<Data | null>(null);
  const [err, setErr] = useState("");
  const [msg, setMsg] = useState("");
  // 글 목록 필터·쪽(대표님 2026-12-04)
  const [pf, setPf] = useState({ status: "", from: "", to: "", kind: "", topic: "", head: "", author: "", page: 1 });
  const setFilter = (k: keyof typeof pf, v: string) => setPf((f) => ({ ...f, [k]: v, page: 1 }));
  const [revealed, setRevealed] = useState<Record<string, string>>({});
  // 글 수정(대표님 12-02: 관리자는 어떤 글이든). 글 화면의 "관리자 수정"은 /admin/community?edit=<번호>로 온다.
  const [editN, setEditN] = useState<number | null>(() => {
    if (typeof window === "undefined") return null;
    const n = Number(new URLSearchParams(window.location.search).get("edit"));
    return Number.isInteger(n) && n > 0 ? n : null;
  });
  const openEdit = (n: number) => { setEditN(n); setTimeout(() => document.getElementById("post-edit")?.scrollIntoView({ behavior: "smooth", block: "start" }), 50); };

  const load = useCallback(async () => {
    setErr("");
    const qs = new URLSearchParams(Object.entries(pf).filter(([k, v]) => v !== "" && !(k === "page" && v === 1)).map(([k, v]) => [k, String(v)])).toString();
    const res = await api(undefined, qs ? `?${qs}` : "");
    if (res.status === 401) { onNeedPassword(); return; }
    const b = await res.json().catch(() => ({}));
    if (!res.ok) { setErr((b as { error?: string }).error ?? "불러오지 못했어요. 쏠마을 SQL이 실행됐는지 확인해 주세요."); return; }
    setData(b as Data);
  }, [pf, onNeedPassword]);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- 열 때·필터 바꿀 때 불러오기(표준 데이터 패칭)
  useEffect(() => { void load(); }, [load]);

  async function act(body: Record<string, unknown>, ok = "처리했어요.") {
    setMsg("");
    const res = await api({ method: "POST", body: JSON.stringify(body) });
    if (res.status === 401) { onNeedPassword(); return null; }
    const b = await res.json().catch(() => ({}));
    if (!res.ok) { setMsg((b as { error?: string }).error ?? "처리하지 못했어요."); return null; }
    setMsg(ok);
    await load();
    return b as Record<string, unknown>;
  }

  // 실제 작성자 확인(위반 확인·신고 처리용) — 누를 때마다 열람 기록에 남는다(약관 제19조의2 ③).
  async function reveal(kind: "post" | "comment", id: string) {
    const r = await act({ action: "reveal_author", id, kind }, "작성자를 확인했어요(열람 기록에 남아요).");
    if (r) setRevealed((s) => ({ ...s, [id]: `${r.email ?? "(이메일 없음)"} · IP ${r.ip ?? "-"}${r.code ? ` · ${r.code}` : ""}` }));
  }

  if (err) return <section className={box} id="community"><h2 className="text-[15px] font-medium">쏠마을</h2><p className="mt-2 text-[13px] text-red-600">{err}</p></section>;
  if (!data) return <section className={box} id="community"><h2 className="text-[15px] font-medium">쏠마을</h2><p className="mt-2 text-[13px] text-slate-500">불러오는 중…</p></section>;

  return (
    <section className="space-y-4" id="community">
      <div className={box}>
        <h2 className="text-[15px] font-medium text-slate-800">쏠마을</h2>
        <p className="mt-1 text-[12.5px] text-slate-500">글 보기: <a href="/community" target="_blank" rel="noreferrer" className="underline">/community</a> · AI 댓글 승인율 {data.metrics.approvalRate ?? "-"}% · 수정률 {data.metrics.editRate ?? "-"}% · 검토 대기 {data.metrics.pending}개</p>
        {msg && <p className="mt-2 text-[13px] text-navy">{msg}</p>}
        <div className="mt-3 flex flex-wrap gap-4 text-[13px]">
          <label className="flex items-center gap-2"><input type="checkbox" checked={data.settings.captureMode} onChange={(e) => act({ action: "settings", captureMode: e.target.checked })} />광고 캡처 모드(조정 따봉 빼고 실제 수만)</label>
          <label className="flex items-center gap-2"><input type="checkbox" checked={data.settings.aiAutoPublish} onChange={(e) => act({ action: "settings", aiAutoPublish: e.target.checked })} />AI 댓글 자동 게재(문제 없는 글만)</label>
        </div>
      </div>

      <ActivityView a={data.activity} />

      <InboxView inbox={data.inbox} drafts={data.drafts} revealed={revealed} onReveal={reveal} onReply={(b) => act({ action: "staff_reply", ...b }, "답했어요.")} onSkip={(kind, id) => act({ action: "reply_skip", kind, id }, "목록에서 뺐어요.")}
        onApprove={(id, body) => act({ action: "ai_approve", id, body }, "게재했어요.")} onDelete={(id, note) => act({ action: "ai_delete", id, note }, "지웠어요.")}
        onApproveAll={async () => { if (!window.confirm(`AI 초안 ${data.drafts.length}개를 모두 승인할까요? 한 글에 초안이 여러 개면 셋째부터 5~20분 간격으로 나눠 올라가요.`)) return; for (const d of data.drafts) await api({ method: "POST", body: JSON.stringify({ action: "ai_approve", id: d.id }) }); setMsg("AI 초안을 모두 승인했어요."); await load(); }} />

      <ScheduleView s={data.schedule} onShow={(id) => act({ action: "post_status", id, status: "public" }, "게재했어요.")} onEdit={openEdit} />

      <PostEditor n={editN} onPick={openEdit} onClose={() => setEditN(null)} onSave={(b) => act(b, "수정했어요.")} onNeedPassword={onNeedPassword} />

      <div className={box}>
        <h3 className="text-[14px] font-medium text-slate-800">알림함 ({data.flags.length})</h3>
        <ul className="mt-2 space-y-3">
          {data.flags.map((f) => (
            <li key={f.id} className={`rounded-xl border p-3 text-[13px] ${f.level === "crisis" || f.level === "high" ? "border-red-300 bg-red-50" : f.level === "mid" ? "border-amber-300 bg-amber-50" : "border-line"}`}>
              <p><b>{LEVEL_LABEL[f.level]}</b> · {CATEGORY_LABEL[f.category] ?? f.category} · {f.target_kind === "post" ? "글" : "댓글"} · {new Date(f.created_at).toLocaleString("ko-KR")}</p>
              {f.postN && <p className="mt-1"><a href={`/community/${f.postN}`} target="_blank" rel="noreferrer" className="underline">#{f.postN} {f.postTitle}</a> ({STATUS_KO[f.postStatus ?? ""] ?? "-"})</p>}
              {f.excerpt && <p className="mt-1 whitespace-pre-wrap text-slate-600">{f.excerpt}</p>}
              {revealed[f.target_id] && <p className="mt-1 text-slate-700">작성자: {revealed[f.target_id]}</p>}
              <div className="mt-2 flex flex-wrap gap-1.5">
                <button className={btn} onClick={() => act({ action: "flag_keep", id: f.id }, "유지로 처리했어요.")}>유지</button>
                <button className={btn} onClick={() => act({ action: f.target_kind === "post" ? "post_status" : "comment_status", id: f.target_id, status: "public" })}>게재</button>
                <button className={btn} onClick={() => act({ action: f.target_kind === "post" ? "post_status" : "comment_status", id: f.target_id, status: "hidden" })}>숨김</button>
                <button className={btn} onClick={() => act({ action: f.target_kind === "post" ? "post_status" : "comment_status", id: f.target_id, status: "deleted" })}>삭제</button>
                <button className={btn} onClick={() => reveal(f.target_kind === "comment" ? "comment" : "post", f.target_id)}>작성자 확인</button>
                <button className={btn} onClick={() => act({ action: "ban_post_author", id: f.target_id, kind: f.target_kind, days: 7, reason: CATEGORY_LABEL[f.category] }, "7일 글쓰기 제한을 걸었어요.")}>7일 제한</button>
              </div>
            </li>
          ))}
          {!data.flags.length && <li className="text-[13px] text-slate-500">확인할 알림이 없어요.</li>}
        </ul>
      </div>

      <div className={box}>
        <div className="flex items-center justify-between">
          <h3 className="text-[14px] font-medium text-slate-800">글 목록 ({data.postsTotal}개)</h3>
        </div>
        {/* 필터(대표님 2026-12-04): 기간 · 상태 · 구분(공지·오늘의쏠톡) · 말머리 · 소주제 · 작성자(회원/운영진) */}
        <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[12.5px]">
          <input type="date" value={pf.from} onChange={(e) => setFilter("from", e.target.value)} className={sel} aria-label="시작 날짜" />
          <span className="text-slate-400">~</span>
          <input type="date" value={pf.to} onChange={(e) => setFilter("to", e.target.value)} className={sel} aria-label="끝 날짜" />
          <select value={pf.status} onChange={(e) => setFilter("status", e.target.value)} className={sel} aria-label="상태">
            <option value="">상태 전체</option><option value="public">공개</option><option value="held">보류</option><option value="hidden">숨김</option><option value="deleted">삭제</option>
          </select>
          <select value={pf.kind} onChange={(e) => setFilter("kind", e.target.value)} className={sel} aria-label="구분">
            <option value="">구분 전체</option><option value="crowned">🔥 오늘의쏠톡</option><option value="notice">공지</option><option value="plain">일반 글</option>
          </select>
          <select value={pf.topic} onChange={(e) => setFilter("topic", e.target.value)} className={sel} aria-label="말머리">
            <option value="">말머리 전체</option>{TOPICS.map((t) => <option key={t.key} value={t.key}>{t.label}</option>)}<option value="none">말머리 없음</option>
          </select>
          <select value={pf.head} onChange={(e) => setFilter("head", e.target.value)} className={sel} aria-label="소주제">
            <option value="">소주제 전체</option>{HEADS.map((h) => <option key={h.key} value={h.key}>{h.label}</option>)}<option value="none">소주제 없음</option>
          </select>
          <select value={pf.author} onChange={(e) => setFilter("author", e.target.value)} className={sel} aria-label="작성자">
            <option value="">작성자 전체</option><option value="member">회원이 쓴 글</option><option value="staff">운영진이 쓴 글</option>
          </select>
          {(pf.from || pf.to || pf.status || pf.kind || pf.topic || pf.head || pf.author) && <button className={btn} onClick={() => setPf({ status: "", from: "", to: "", kind: "", topic: "", head: "", author: "", page: 1 })}>필터 지우기</button>}
        </div>
        <ul className="mt-2 divide-y divide-line">
          {data.posts.map((p) => (
            <li key={p.id} className="py-2.5 text-[13px]">
              <p><a href={`/community/${p.n}`} target="_blank" rel="noreferrer" className="underline">#{p.n} {p.title}</a></p>
              <p className="text-[12px] text-slate-500">
                {headLabel(p.head)} · {STATUS_KO[p.status]}{p.safety_flag ? " · 위기 표현(검색 제외)" : ""} · {p.author_kind === "staff" ? "운영진" : p.authorCode ?? "-"} · 신고 {p.report_count} · 따봉 {p.like_count}{p.like_adjust ? `(+조정 ${p.like_adjust})` : ""} · 댓글 {p.comment_count}{p.pinned_until && new Date(p.pinned_until) > new Date() ? " · 📌고정" : ""}{p.crowned_at ? (new Date(p.crowned_at) > new Date() ? ` · 🔥오늘의쏠톡 예정(${new Date(p.crowned_at).toLocaleString("ko-KR", { timeZone: "Asia/Seoul", month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" })})` : " · 🔥오늘의쏠톡") : ""}{p.crown_locked ? "(직접)" : ""}{new Date(p.created_at) > new Date() ? " · ⏰예약 글" : ""}
              </p>
              {revealed[p.id] && <p className="text-[12px] text-slate-700">작성자: {revealed[p.id]}</p>}
              <div className="mt-1 flex flex-wrap gap-1.5">
                <button className={btn} onClick={() => openEdit(p.n)}>수정</button>
                {p.status !== "public" && <button className={btn} onClick={() => act({ action: "post_status", id: p.id, status: "public" })}>게재</button>}
                {p.status !== "hidden" && <button className={btn} onClick={() => act({ action: "post_status", id: p.id, status: "hidden" })}>숨김</button>}
                {p.status !== "deleted" && <button className={btn} onClick={() => act({ action: "post_status", id: p.id, status: "deleted" })}>삭제</button>}
                <button className={btn} onClick={() => act({ action: "pin", id: p.id, on: !(p.pinned_until && new Date(p.pinned_until) > new Date()) })}>{p.pinned_until && new Date(p.pinned_until) > new Date() ? "고정 해제" : "오늘 하루 고정"}</button>
                <button className={btn} onClick={() => act({ action: "crown", id: p.id, on: !p.crowned_at }, p.crowned_at ? "#오늘의쏠톡에서 내렸어요." : "#오늘의쏠톡으로 올렸어요.")}>{p.crowned_at ? "오늘의쏠톡 내리기" : "오늘의쏠톡 올리기"}</button>
                <button className={btn} onClick={() => { const d = window.prompt("따봉 조절 수(예: 5 또는 -2)"); if (!d) return; const reason = window.prompt("사유(선택)") ?? ""; void act({ action: "like_adjust", id: p.id, kind: "post", delta: Number(d), reason }, "조절했어요(기록에 남아요)."); }}>따봉 조절</button>
                {p.author_kind === "member" && <button className={btn} onClick={() => reveal("post", p.id)}>작성자 확인</button>}
                {p.author_kind === "member" && <button className={btn} onClick={() => { const d = window.prompt("글쓰기 제한 일수(0 = 무기한)", "7"); if (d === null) return; void act({ action: "ban_post_author", id: p.id, kind: "post", days: Number(d) }, "글쓰기 제한을 걸었어요."); }}>글쓰기 제한</button>}
              </div>
            </li>
          ))}
        </ul>
        {!data.posts.length && <p className="mt-2 text-[13px] text-slate-500">조건에 맞는 글이 없어요.</p>}
        <Pager page={data.postsPage} total={data.postsTotal} size={data.postsPageSize} onPage={(n) => setPf((f) => ({ ...f, page: n }))} />
      </div>

      <div className={box}>
        <h3 className="text-[14px] font-medium text-slate-800">회원 댓글 ({data.memberComments.length})</h3>
        <p className="mt-1 text-[12px] text-slate-500">회원이 쓴 댓글 전체(최근 300개). 작성자 확인은 위반 확인·신고 처리 때만 — 누를 때마다 열람 기록에 남아요.</p>
        <ul className="mt-2 divide-y divide-line">
          {data.memberComments.map((c) => (
            <li key={c.id} className="py-2.5 text-[13px]">
              <p className="text-[12px] text-slate-500">{c.postN ? <a href={`/community/${c.postN}`} target="_blank" rel="noreferrer" className="underline">#{c.postN} {c.postTitle}</a> : "(글 없음)"} · {c.reply ? "답글" : "댓글"} · {STATUS_KO[c.status] ?? c.status} · {kstTime(c.at)}{c.authorCode ? ` · ${c.authorCode}` : ""}</p>
              <p className="mt-1 whitespace-pre-wrap text-slate-700">{c.excerpt}</p>
              {revealed[c.id] && <p className="text-[12px] text-slate-700">작성자: {revealed[c.id]}</p>}
              <div className="mt-1 flex flex-wrap gap-1.5">
                {c.status !== "public" && <button className={btn} onClick={() => act({ action: "comment_status", id: c.id, status: "public" })}>게재</button>}
                {c.status !== "hidden" && <button className={btn} onClick={() => act({ action: "comment_status", id: c.id, status: "hidden" })}>숨김</button>}
                {c.status !== "deleted" && <button className={btn} onClick={() => act({ action: "comment_status", id: c.id, status: "deleted" })}>삭제</button>}
                <button className={btn} onClick={() => reveal("comment", c.id)}>작성자 확인</button>
                <button className={btn} onClick={() => { const d = window.prompt("글쓰기 제한 일수(0 = 무기한)", "7"); if (d === null) return; void act({ action: "ban_post_author", id: c.id, kind: "comment", days: Number(d) }, "글쓰기 제한을 걸었어요."); }}>글쓰기 제한</button>
              </div>
            </li>
          ))}
          {!data.memberComments.length && <li className="text-[13px] text-slate-500">회원이 쓴 댓글이 아직 없어요.</li>}
        </ul>
      </div>

      <StaffWrite onSubmit={(b) => act(b, "올렸어요.")} />

      <div className={box}>
        <h3 className="text-[14px] font-medium text-slate-800">글쓰기 제한 ({data.bans.length})</h3>
        <ul className="mt-2 space-y-1 text-[13px]">
          {data.bans.map((b) => (
            <li key={b.userId} className="flex items-center justify-between gap-2">
              <span>{b.code} · {b.until_at ? `${new Date(b.until_at).toLocaleDateString("ko-KR")}까지` : "무기한"}{b.reason ? ` · ${b.reason}` : ""}</span>
              <button className={btn} onClick={() => act({ action: "ban", userId: b.userId, on: false }, "제한을 풀었어요.")}>해제</button>
            </li>
          ))}
        </ul>
      </div>

      <TextSetting title="금지어(한 줄에 하나) — 있으면 글·댓글을 올릴 수 없고 걸린 낱말을 알려 줘요. 띄어쓰기·특수문자는 빼고 비교해요" initial={data.settings.wordlist.join("\n")} onSave={(v) => act({ action: "settings", wordlist: v.split("\n") }, "저장했어요.")} rows={4} />
      <TextSetting title="AI 댓글 톤 가이드" initial={data.settings.toneGuide} onSave={(v) => act({ action: "settings", toneGuide: v }, "저장했어요.")} rows={12} />

      <div className={box}>
        <h3 className="text-[14px] font-medium text-slate-800">예시 댓글 ({data.examples.length})</h3>
        <ExampleAdd onAdd={(b) => act({ action: "example_add", ...b }, "추가했어요.")} />
        <ul className="mt-2 divide-y divide-line text-[13px]">
          {data.examples.map((e) => (
            <li key={e.id} className="flex items-start justify-between gap-2 py-1.5">
              <span><b className={e.kind === "good" ? "text-navy" : "text-red-600"}>{e.kind === "good" ? "좋은 예" : "피할 예"}</b>{e.role ? ` · ${ROLE_LABELS[e.role as Role] ?? e.role}` : ""} · {e.body}{e.note ? ` (${e.note})` : ""}</span>
              <button className={btn} onClick={() => act({ action: "example_delete", id: e.id }, "지웠어요.")}>삭제</button>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function TextSetting({ title, initial, onSave, rows }: { title: string; initial: string; onSave: (v: string) => void; rows: number }) {
  const [v, setV] = useState(initial);
  return (
    <div className={box}>
      <h3 className="text-[14px] font-medium text-slate-800">{title}</h3>
      <textarea value={v} onChange={(e) => setV(e.target.value)} rows={rows} className="mt-2 w-full rounded-lg border border-line p-2 text-[13px]" />
      <button className={`${primary} mt-2`} onClick={() => onSave(v)}>저장</button>
    </div>
  );
}

function ExampleAdd({ onAdd }: { onAdd: (b: Record<string, unknown>) => void }) {
  const [kind, setKind] = useState("good");
  const [role, setRole] = useState("empathy");
  const [body, setBody] = useState("");
  const [note, setNote] = useState("");
  return (
    <div className="mt-2 grid gap-1.5 text-[13px]">
      <div className="flex gap-1.5">
        <select value={kind} onChange={(e) => setKind(e.target.value)} className="rounded-lg border border-line px-2"><option value="good">좋은 예</option><option value="bad">피할 예</option></select>
        <select value={role} onChange={(e) => setRole(e.target.value)} className="rounded-lg border border-line px-2">{Object.entries(ROLE_LABELS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
      </div>
      <input value={body} onChange={(e) => setBody(e.target.value)} placeholder="예시 댓글(반말)" className="rounded-lg border border-line px-2 py-1.5" />
      <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="이유(선택)" className="rounded-lg border border-line px-2 py-1.5" />
      <button className={primary} onClick={() => { if (body.trim()) { onAdd({ kind, role, body, note }); setBody(""); setNote(""); } }}>추가</button>
    </div>
  );
}

function StaffWrite({ onSubmit }: { onSubmit: (b: Record<string, unknown>) => Promise<unknown> }) {
  const [mode, setMode] = useState<"post" | "comment">("post");
  const [head, setHead] = useState("saju");
  const [topic, setTopic] = useState(TOPICS[0].key);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [tags, setTags] = useState("");
  const [character, setCharacter] = useState("");
  const [pin, setPin] = useState(true);
  const [postN, setPostN] = useState("");
  const [busy, setBusy] = useState(false);
  const field = "rounded-lg border border-line px-2 py-1.5 text-[13px]";
  return (
    <div className={box}>
      <h3 className="text-[14px] font-medium text-slate-800">운영진으로 쓰기(표시 없이 캐릭터로)</h3>
      <div className="mt-2 flex gap-2 text-[13px]">
        <label><input type="radio" checked={mode === "post"} onChange={() => setMode("post")} /> 글</label>
        <label><input type="radio" checked={mode === "comment"} onChange={() => setMode("comment")} /> 댓글</label>
      </div>
      <div className="mt-2 grid gap-1.5">
        <select value={character} onChange={(e) => setCharacter(e.target.value)} className={field}>
          <option value="">캐릭터 자동</option>
          {CHARACTERS.map((c) => <option key={c.key} value={c.key}>{c.name}{c.emoji}</option>)}
        </select>
        {mode === "post" ? (
          <>
            <div className="flex gap-1.5">
              <select value={head} onChange={(e) => setHead(e.target.value)} className={field}>{HEADS.map((h) => <option key={h.key} value={h.key}>{h.label}</option>)}</select>
              <select value={topic} onChange={(e) => setTopic(e.target.value)} className={field}>{TOPICS.map((t) => <option key={t.key} value={t.key}>{t.label}</option>)}</select>
            </div>
            <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="제목(50자)" maxLength={50} className={field} />
            <textarea value={body} onChange={(e) => setBody(e.target.value)} placeholder="본문" rows={6} className={field} />
            <input value={tags} onChange={(e) => setTags(e.target.value)} placeholder="태그(쉼표로 나눔, 10개까지)" className={field} />
            <label className="text-[13px]"><input type="checkbox" checked={pin} onChange={(e) => setPin(e.target.checked)} /> 오늘 하루 맨 위 고정</label>
          </>
        ) : (
          <>
            <input value={postN} onChange={(e) => setPostN(e.target.value)} placeholder="글 번호" className={field} />
            <textarea value={body} onChange={(e) => setBody(e.target.value)} placeholder="댓글" rows={3} className={field} />
          </>
        )}
        <button className={primary} disabled={busy} onClick={async () => {
          setBusy(true);
          const ok = mode === "post"
            ? await onSubmit({ action: "staff_post", head, topic, title, body, tags: tags.split(",").map((t) => t.trim()).filter(Boolean), character: character || null, pin })
            : await onSubmit({ action: "staff_comment", postN: Number(postN), body, character: character || null });
          setBusy(false);
          if (ok) { setTitle(""); setBody(""); setTags(""); }
        }}>올리기</button>
      </div>
    </div>
  );
}

// ───── 예약 현황(대표님 12-02) ─────
// 글·댓글은 게시 시각이 되면 저절로 보인다(따로 도는 작업이 없어 "올리다 실패"가 생기지 않는다).
// 시각이 지났는데 공개가 아닌 글(보류·숨김·삭제)만 따로 모아 "게재"로 다시 올릴 수 있게 한다.
function ScheduleView({ s, onShow, onEdit }: { s: Schedule; onShow: (id: string) => void; onEdit: (n: number) => void }) {
  const next = s.upcoming[0];
  return (
    <div className={box}>
      <h3 className="text-[14px] font-medium text-slate-800">예약 현황</h3>
      <p className="mt-1 text-[12px] text-slate-500">게시 시각이 되면 저절로 보여요. 따로 돌아가는 작업이 없어서 “올리다 실패”는 생기지 않아요. 시각이 지났는데 안 보이는 글은 아래 빨간 칸에 모여요.</p>
      <div className="mt-3 grid grid-cols-2 gap-2 text-[13px] sm:grid-cols-4">
        <Stat label="올라간 글" value={s.posted} />
        <Stat label="예약된 글" value={s.scheduled} />
        <Stat label="올라간 댓글" value={s.commentsPosted} />
        <Stat label="예약된 댓글" value={s.commentsScheduled} />
      </div>
      {next && <p className="mt-2 text-[12.5px] text-slate-600">다음 글: <b>#{next.n}</b> {next.title} · {kstTime(next.at)}</p>}
      {s.notShown.length > 0 && (
        <div className="mt-3 rounded-xl border border-red-200 bg-red-50 p-3">
          <p className="text-[13px] font-medium text-red-700">시각이 지났는데 안 보이는 글 {s.notShown.length}개</p>
          <ul className="mt-1 space-y-1 text-[12.5px]">
            {s.notShown.map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-2">
                <span className="min-w-0 truncate">#{p.n} {p.title} · {STATUS_KO[p.status] ?? p.status} · {kstTime(p.at)}</span>
                <span className="flex shrink-0 gap-1">
                  <button className={btn} onClick={() => onEdit(p.n)}>수정</button>
                  <button className={btn} onClick={() => onShow(p.id)}>게재(다시 올리기)</button>
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
      <table className="mt-3 w-full text-left text-[12.5px]">
        <thead className="text-slate-500"><tr><th className="py-1 font-normal">날짜</th><th className="py-1 font-normal">올라감</th><th className="py-1 font-normal">예약</th></tr></thead>
        <tbody>
          {s.byDay.map((d) => (
            <tr key={d.day} className="border-t border-line"><td className="py-1">{d.day.slice(5).replace("-", "/")}</td><td className="py-1">{d.posted}</td><td className={`py-1 ${d.scheduled ? "font-medium text-navy" : "text-slate-400"}`}>{d.scheduled}</td></tr>
          ))}
        </tbody>
      </table>
      <details className="mt-3">
        <summary className="cursor-pointer text-[13px] text-navy">예약된 글 전체 보기 ({s.upcoming.length})</summary>
        <ul className="mt-2 max-h-96 divide-y divide-line overflow-y-auto text-[12.5px]">
          {s.upcoming.map((p) => (
            <li key={p.id} className="flex items-center justify-between gap-2 py-1.5">
              <span className="min-w-0 truncate"><span className="text-slate-500">{kstTime(p.at)}</span> · #{p.n} {p.title} · 댓글 {p.comments}{p.status !== "public" ? ` · ${STATUS_KO[p.status] ?? p.status}` : ""}</span>
              <button className={btn} onClick={() => onEdit(p.n)}>수정</button>
            </li>
          ))}
        </ul>
      </details>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-xl border border-line p-2.5">
      <p className="text-[11.5px] text-slate-500">{label}</p>
      <p className="text-[18px] font-medium text-navy">{value.toLocaleString("ko-KR")}</p>
    </div>
  );
}

// ───── 글 수정(대표님 12-02: 관리자는 어떤 글이든) ─────
// 제목·본문·말머리·소주제·태그만 바꾼다. 글쓴이·게시 시각·상태·사진은 그대로. 바꾸면 열람 기록에 남는다.
function PostEditor({ n, onPick, onClose, onSave, onNeedPassword }: { n: number | null; onPick: (n: number) => void; onClose: () => void; onSave: (b: Record<string, unknown>) => Promise<Record<string, unknown> | null>; onNeedPassword: () => void }) {
  const [input, setInput] = useState("");
  const [post, setPost] = useState<EditPost | null>(null);
  const [form, setForm] = useState({ title: "", body: "", topic: "", head: "", tags: "" });
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const field = "w-full rounded-lg border border-line px-2 py-1.5 text-[13px]";

  useEffect(() => {
    if (!n) return;
    let live = true;
    void (async () => {
      setErr("");
      const res = await api(undefined, `?edit=${n}`);
      if (res.status === 401) { onNeedPassword(); return; }
      const b = await res.json().catch(() => ({}));
      if (!live) return;
      if (!res.ok) { setPost(null); setErr((b as { error?: string }).error ?? "불러오지 못했어요."); return; }
      const p = (b as { post: EditPost }).post;
      setPost(p);
      setForm({ title: p.title, body: p.body, topic: p.topic ?? "", head: p.head ?? "", tags: (p.tags ?? []).join(", ") });
    })();
    return () => { live = false; };
  }, [n, onNeedPassword]);

  return (
    <div className={box} id="post-edit">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-[14px] font-medium text-slate-800">글 수정</h3>
        {n && <button className={btn} onClick={() => { setPost(null); onClose(); }}>닫기</button>}
      </div>
      <form className="mt-2 flex gap-1.5" onSubmit={(e) => { e.preventDefault(); const v = Math.trunc(Number(input)); if (v > 0) onPick(v); }}>
        <input value={input} onChange={(e) => setInput(e.target.value)} inputMode="numeric" placeholder="글 번호" className="w-28 rounded-lg border border-line px-2 py-1.5 text-[13px]" />
        <button className={btn}>불러오기</button>
        <span className="self-center text-[12px] text-slate-500">글 목록·예약 현황의 “수정” 버튼으로도 열려요.</span>
      </form>
      {err && <p className="mt-2 text-[13px] text-red-600">{err}</p>}
      {n && post && post.n === n && (
        <div className="mt-3 grid gap-1.5">
          <p className="text-[12.5px] text-slate-500">
            <a href={`/community/${post.n}`} target="_blank" rel="noreferrer" className="underline">#{post.n}</a> · {STATUS_KO[post.status] ?? post.status}{post.is_notice ? " · 공지" : ""} · 게시 {kstTime(post.created_at)}{new Date(post.created_at) > new Date() ? " (예약)" : ""}
          </p>
          <div className="flex gap-1.5">
            <select value={form.topic} onChange={(e) => setForm({ ...form, topic: e.target.value })} className={field}>
              <option value="">말머리 없음</option>
              {TOPICS.map((t) => <option key={t.key} value={t.key}>{t.label}</option>)}
            </select>
            <select value={form.head} onChange={(e) => setForm({ ...form, head: e.target.value })} className={field}>
              <option value="">소주제 없음</option>
              {HEADS.map((h) => <option key={h.key} value={h.key}>{h.label}</option>)}
            </select>
          </div>
          <input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} maxLength={50} placeholder="제목(50자)" className={field} />
          <textarea value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} rows={12} placeholder="본문" className={field} />
          <input value={form.tags} onChange={(e) => setForm({ ...form, tags: e.target.value })} placeholder="태그(쉼표로 나눔, 10개까지)" className={field} />
          <button className={primary} disabled={busy} onClick={async () => {
            setBusy(true);
            await onSave({ action: "edit_post", id: post.id, title: form.title, body: form.body, topic: form.topic || null, head: form.head || null, tags: form.tags.split(",").map((t) => t.trim()).filter(Boolean) });
            setBusy(false);
          }}>저장</button>
        </div>
      )}
    </div>
  );
}

// ───── 회원 활동(대표님 12-03) ─────
// 회원이 쓴 글·댓글 수와 그 기간에 글이나 댓글을 하나라도 쓴 사람 수. 운영진·쏘웰라 AI가 쓴 것은 빼고, 숨김·삭제된 것도 "쓴 것"으로 센다.
function ActivityView({ a }: { a: Data["activity"] }) {
  const rows = [["오늘", "today"], ["최근 7일", "d7"], ["최근 30일", "d30"], ["전체", "all"]] as const;
  return (
    <div className={box}>
      <h3 className="text-[14px] font-medium text-slate-800">회원 활동</h3>
      <p className="mt-1 text-[12px] text-slate-500">회원이 쓴 글·댓글 수와, 그 기간에 글이나 댓글을 하나라도 쓴 회원 수예요(운영진·쏘웰라 AI 제외, 숨김·삭제 포함, 한국 시간 기준).</p>
      {!a ? <p className="mt-2 text-[13px] text-slate-500">숫자를 불러오지 못했어요.</p> : (
        <table className="mt-2 w-full text-[13px]">
          <thead><tr className="text-left text-slate-500"><th className="py-1 font-normal">기간</th><th className="font-normal">활동한 회원</th><th className="font-normal">글</th><th className="font-normal">댓글</th></tr></thead>
          <tbody>
            {rows.map(([label, k]) => (
              <tr key={k} className="border-t border-line"><td className="py-1.5">{label}</td><td>{a[k].people}명</td><td>{a[k].posts}개</td><td>{a[k].comments}개</td></tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

// 쪽 번호(게시판처럼 1, 2, 3… 한 번에 10쪽까지 보이고 ‹ › 로 넘김). 대표님 2026-12-04
function Pager({ page, total, size, onPage }: { page: number; total: number; size: number; onPage: (n: number) => void }) {
  const pages = Math.max(1, Math.ceil(total / size));
  if (pages <= 1) return null;
  const start = Math.floor((page - 1) / 10) * 10 + 1;
  const nums = Array.from({ length: Math.min(10, pages - start + 1) }, (_, i) => start + i);
  const b = (active: boolean) => `min-w-7 rounded-md px-2 py-1 text-[12.5px] ${active ? "bg-navy text-white" : "text-slate-600"}`;
  return (
    <nav aria-label="글 목록 쪽" className="mt-3 flex flex-wrap items-center justify-center gap-1">
      {start > 1 && <button className={b(false)} onClick={() => onPage(start - 1)}>‹</button>}
      {nums.map((n) => <button key={n} className={b(n === page)} aria-current={n === page ? "page" : undefined} onClick={() => onPage(n)}>{n}</button>)}
      {start + 10 <= pages && <button className={b(false)} onClick={() => onPage(start + 10)}>›</button>}
    </nav>
  );
}

// ───── 답 안 한 글·댓글 + AI 초안(대표님 12-02, 12-04 합침) ─────
// 회원이 쓴 글·댓글 중 운영진·쏘웰라 AI가 아직 답하지 않은 것. 쏘웰라 AI 초안이 있으면 그 글·댓글 바로 아래에서 보고 승인·수정·삭제한다.
// 직접 답하면 표시 없이 캐릭터로 올라가고, 댓글에 답하면 그 댓글 아래 답글이 된다. 어느 글에도 안 붙는 초안은 맨 아래 "그 밖의 AI 초안"에.
type DraftActs = { onApprove: (id: string, body?: string) => void; onDelete: (id: string, note: string) => void };
function InboxView({ inbox, drafts, revealed, onReveal, onReply, onSkip, onApprove, onDelete, onApproveAll }: { inbox: Inbox; drafts: Draft[]; revealed: Record<string, string>; onReveal: (kind: "post" | "comment", id: string) => void; onReply: (b: Record<string, unknown>) => Promise<Record<string, unknown> | null>; onSkip: (kind: "post" | "comment", id: string) => void; onApproveAll: () => void } & DraftActs) {
  const total = inbox.totalPosts + inbox.totalComments;
  const forPost = (id: string) => drafts.filter((d) => d.post_id === id && !d.reply_to_comment_id);
  const forComment = (id: string) => drafts.filter((d) => d.reply_to_comment_id === id);
  const shown = new Set([...inbox.posts.flatMap((p) => forPost(p.id)), ...inbox.comments.flatMap((c) => forComment(c.id))].map((d) => d.id));
  const others = drafts.filter((d) => !shown.has(d.id));
  const acts = { onApprove, onDelete };
  return (
    <div className={box} id="inbox">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-[14px] font-medium text-slate-800">답 안 한 글·댓글 ({total}) · AI 초안 {drafts.length}개</h3>
        {drafts.length > 0 && <button className={primary} onClick={onApproveAll}>AI 초안 모두 승인</button>}
      </div>
      <p className="mt-1 text-[12px] text-slate-500">회원이 쓴 글·댓글 중 아직 운영진·쏘웰라 AI가 답하지 않은 것(최근 30일). 쏘웰라 AI 초안이 있으면 바로 아래에서 승인하거나 고쳐서 올려요. 직접 답하면 운영진 표시 없이 캐릭터로 올라가요. 초안이 10개를 넘으면 메일로 알려 드려요(하루 한 번).</p>
      <ul className="mt-2 space-y-3">
        {inbox.posts.map((p) => (
          <InboxItem key={p.id} kind="post" label={`글 · #${p.n} ${p.title}`} href={`/community/${p.n}`} excerpt={p.excerpt} at={p.at} authorCode={p.authorCode} revealed={revealed[p.id]} onReveal={() => onReveal("post", p.id)}
            drafts={forPost(p.id)} acts={acts} onReply={(body, character) => onReply({ postId: p.id, body, character })} onSkip={() => onSkip("post", p.id)} />
        ))}
        {inbox.comments.map((c) => (
          <InboxItem key={c.id} kind="comment" label={`댓글 · #${c.postN ?? "?"} ${c.postTitle}`} href={c.postN ? `/community/${c.postN}` : "/community"} excerpt={c.excerpt} at={c.at} authorCode={c.authorCode} revealed={revealed[c.id]} onReveal={() => onReveal("comment", c.id)}
            drafts={forComment(c.id)} acts={acts} onReply={(body, character) => onReply({ postId: c.postId, parentId: c.id, body, character })} onSkip={() => onSkip("comment", c.id)} />
        ))}
        {!total && <li className="text-[13px] text-slate-500">지금은 답을 기다리는 글·댓글이 없어요.</li>}
      </ul>
      {others.length > 0 && (
        <>
          <h4 className="mt-4 text-[13px] font-medium text-slate-700">그 밖의 AI 초안 ({others.length})</h4>
          <ul className="mt-2 space-y-2">
            {others.map((d) => (
              <li key={d.id} className="rounded-xl border border-line p-3 text-[13px]">
                <p className="text-slate-500">{d.postN && <a href={`/community/${d.postN}`} target="_blank" rel="noreferrer" className="underline">#{d.postN} {d.postTitle}</a>}</p>
                {d.replyTo ? <p className="mt-1 rounded-lg bg-slate-50 p-2 text-[12px] text-slate-600">↳ 회원 댓글에 다는 답글: “{d.replyTo}”</p> : <p className="mt-1 line-clamp-3 text-[12px] text-slate-400">{d.postBody}</p>}
                <DraftCard d={d} {...acts} />
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

// AI 초안 한 개: 고치면 "수정 후 승인", 지우면 이유(선택)를 피할 예시로 쌓는다.
function DraftCard({ d, onApprove, onDelete }: { d: Draft } & DraftActs) {
  const [text, setText] = useState(d.draft_body);
  const changed = text.trim() !== d.draft_body.trim();
  return (
    <div className="mt-2 rounded-lg border border-amber-200 bg-amber-50 p-2.5">
      <p className="text-[11.5px] text-amber-700">쏘웰라 AI 초안 · {ROLE_LABELS[d.role]}{d.branch_code ? ` · ${d.branch_code}` : ""}</p>
      <textarea value={text} onChange={(e) => setText(e.target.value)} rows={2} className="mt-1 w-full rounded-lg border border-line bg-white p-2 text-[13px]" />
      <div className="mt-1 flex gap-1.5">
        <button className={primary} onClick={() => onApprove(d.id, changed ? text : undefined)}>{changed ? "수정 후 승인" : "승인"}</button>
        <button className={btn} onClick={() => { const note = window.prompt("지우는 이유(피할 예시로 쌓여요, 비워도 돼요)") ?? ""; onDelete(d.id, note); }}>삭제</button>
      </div>
    </div>
  );
}

function InboxItem({ kind, label, href, excerpt, at, authorCode, revealed, onReveal, drafts, acts, onReply, onSkip }: { kind: "post" | "comment"; label: string; href: string; excerpt: string; at: string; authorCode: string | null; revealed?: string; onReveal: () => void; drafts: Draft[]; acts: DraftActs; onReply: (body: string, character: string | null) => Promise<Record<string, unknown> | null>; onSkip: () => void }) {
  const [body, setBody] = useState("");
  const [character, setCharacter] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <li className="rounded-xl border border-line p-3 text-[13px]">
      <p className="text-slate-500"><a href={href} target="_blank" rel="noreferrer" className="underline">{label}</a> · {kstTime(at)}{authorCode ? ` · 작성 회원 ${authorCode}` : ""}</p>
      <p className="mt-1 whitespace-pre-wrap rounded-lg bg-slate-50 p-2 text-[12.5px] text-slate-700">{excerpt}</p>
      {revealed && <p className="mt-1 text-[12.5px] text-slate-700">작성자: {revealed}</p>}
      {drafts.map((d) => <DraftCard key={d.id} d={d} {...acts} />)}
      <textarea value={body} onChange={(e) => setBody(e.target.value)} rows={2} placeholder={kind === "comment" ? "이 댓글에 답글 쓰기" : "이 글에 댓글 쓰기"} className="mt-2 w-full rounded-lg border border-line p-2" />
      <div className="mt-1 flex flex-wrap items-center gap-1.5">
        <select value={character} onChange={(e) => setCharacter(e.target.value)} className="rounded-lg border border-line px-2 py-1 text-[12.5px]">
          <option value="">캐릭터 자동</option>
          {CHARACTERS.map((c) => <option key={c.key} value={c.key}>{c.name}{c.emoji}</option>)}
        </select>
        <button className={primary} disabled={busy || !body.trim()} onClick={async () => { setBusy(true); const ok = await onReply(body, character || null); setBusy(false); if (ok) setBody(""); }}>답하기</button>
        <button className={btn} onClick={onSkip}>답 안 해도 됨</button>
        <button className={btn} onClick={onReveal}>작성자 확인</button>
      </div>
    </li>
  );
}
