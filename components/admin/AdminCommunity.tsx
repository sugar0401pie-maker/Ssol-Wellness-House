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
type Draft = { id: string; post_id: string; role: Role; branch_code: string | null; draft_body: string; postN: number | null; postTitle: string; postBody: string };
type PostRow = { id: string; n: number; head: string; topic: string; title: string; status: string; safety_flag: string | null; author_kind: string; author_ip: string | null; authorCode: string | null; report_count: number; like_count: number; like_adjust: number; comment_count: number; pinned_until: string | null; crowned_at: string | null; crown_locked: boolean; created_at: string };
type Data = {
  flags: Flag[];
  drafts: Draft[];
  posts: PostRow[];
  bans: { code: string; userId: string; until_at: string | null; reason: string | null }[];
  examples: { id: string; kind: string; role: string | null; body: string; note: string | null; source: string }[];
  metrics: { pending: number; approved: number; edited: number; deleted: number; approvalRate: number | null; editRate: number | null };
  settings: { captureMode: boolean; aiAutoPublish: boolean; wordlist: string[]; toneGuide: string };
};

const box = "rounded-2xl border border-line bg-white p-5";
const btn = "rounded-lg border border-line px-2.5 py-1 text-[12.5px] text-slate-700";
const primary = "rounded-lg bg-navy px-3 py-1.5 text-[13px] text-white disabled:opacity-50";
const STATUS_KO: Record<string, string> = { public: "공개", held: "보류", hidden: "숨김", deleted: "삭제" };
const headLabel = (k: string) => HEADS.find((h) => h.key === k)?.label ?? k;

export default function AdminCommunity({ onNeedPassword }: { onNeedPassword: () => void }) {
  const [data, setData] = useState<Data | null>(null);
  const [err, setErr] = useState("");
  const [msg, setMsg] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [edits, setEdits] = useState<Record<string, string>>({});
  const [revealed, setRevealed] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    setErr("");
    const res = await api(undefined, statusFilter ? `?status=${statusFilter}` : "");
    if (res.status === 401) { onNeedPassword(); return; }
    const b = await res.json().catch(() => ({}));
    if (!res.ok) { setErr((b as { error?: string }).error ?? "불러오지 못했어요. 쏠마을 SQL이 실행됐는지 확인해 주세요."); return; }
    setData(b as Data);
  }, [statusFilter, onNeedPassword]);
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
                <button className={btn} onClick={async () => { const r = await act({ action: "reveal_author", id: f.target_id, kind: f.target_kind }, "작성자를 확인했어요(열람 기록에 남아요)."); if (r) setRevealed((s) => ({ ...s, [f.target_id]: `${r.email ?? "(이메일 없음)"} · IP ${r.ip ?? "-"} · ${r.code ?? ""}` })); }}>작성자 확인</button>
                <button className={btn} onClick={() => act({ action: "ban_post_author", id: f.target_id, kind: f.target_kind, days: 7, reason: CATEGORY_LABEL[f.category] }, "7일 글쓰기 제한을 걸었어요.")}>7일 제한</button>
              </div>
            </li>
          ))}
          {!data.flags.length && <li className="text-[13px] text-slate-500">확인할 알림이 없어요.</li>}
        </ul>
      </div>

      <div className={box}>
        <div className="flex items-center justify-between">
          <h3 className="text-[14px] font-medium text-slate-800">AI 댓글 검토함 ({data.drafts.length})</h3>
          {data.drafts.length > 0 && <button className={primary} onClick={async () => { for (const d of data.drafts) await api({ method: "POST", body: JSON.stringify({ action: "ai_approve", id: d.id }) }); setMsg("모두 승인했어요."); await load(); }}>모두 승인</button>}
        </div>
        <ul className="mt-2 space-y-3">
          {data.drafts.map((d) => (
            <li key={d.id} className="rounded-xl border border-line p-3 text-[13px]">
              <p className="text-slate-500">{d.postN && <a href={`/community/${d.postN}`} target="_blank" rel="noreferrer" className="underline">#{d.postN} {d.postTitle}</a>} · {ROLE_LABELS[d.role]}{d.branch_code ? ` · ${d.branch_code}` : ""}</p>
              <p className="mt-1 line-clamp-3 text-[12px] text-slate-400">{d.postBody}</p>
              <textarea value={edits[d.id] ?? d.draft_body} onChange={(e) => setEdits((s) => ({ ...s, [d.id]: e.target.value }))} rows={2} className="mt-2 w-full rounded-lg border border-line p-2" />
              <div className="mt-1 flex gap-1.5">
                <button className={primary} onClick={() => act({ action: "ai_approve", id: d.id, body: edits[d.id] && edits[d.id] !== d.draft_body ? edits[d.id] : undefined }, "게재했어요.")}>{edits[d.id] && edits[d.id] !== d.draft_body ? "수정 후 승인" : "승인"}</button>
                <button className={btn} onClick={() => { const note = window.prompt("지우는 이유(피할 예시로 쌓여요, 비워도 돼요)") ?? ""; void act({ action: "ai_delete", id: d.id, note }, "지웠어요."); }}>삭제</button>
              </div>
            </li>
          ))}
          {!data.drafts.length && <li className="text-[13px] text-slate-500">검토할 초안이 없어요.</li>}
        </ul>
      </div>

      <div className={box}>
        <div className="flex items-center justify-between">
          <h3 className="text-[14px] font-medium text-slate-800">글 목록</h3>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="rounded-lg border border-line px-2 py-1 text-[12.5px]">
            <option value="">전체</option><option value="public">공개</option><option value="held">보류</option><option value="hidden">숨김</option><option value="deleted">삭제</option>
          </select>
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
                {p.status !== "public" && <button className={btn} onClick={() => act({ action: "post_status", id: p.id, status: "public" })}>게재</button>}
                {p.status !== "hidden" && <button className={btn} onClick={() => act({ action: "post_status", id: p.id, status: "hidden" })}>숨김</button>}
                {p.status !== "deleted" && <button className={btn} onClick={() => act({ action: "post_status", id: p.id, status: "deleted" })}>삭제</button>}
                <button className={btn} onClick={() => act({ action: "pin", id: p.id, on: !(p.pinned_until && new Date(p.pinned_until) > new Date()) })}>{p.pinned_until && new Date(p.pinned_until) > new Date() ? "고정 해제" : "오늘 하루 고정"}</button>
                <button className={btn} onClick={() => act({ action: "crown", id: p.id, on: !p.crowned_at }, p.crowned_at ? "#오늘의쏠톡에서 내렸어요." : "#오늘의쏠톡으로 올렸어요.")}>{p.crowned_at ? "오늘의쏠톡 내리기" : "오늘의쏠톡 올리기"}</button>
                <button className={btn} onClick={() => { const d = window.prompt("따봉 조절 수(예: 5 또는 -2)"); if (!d) return; const reason = window.prompt("사유(선택)") ?? ""; void act({ action: "like_adjust", id: p.id, kind: "post", delta: Number(d), reason }, "조절했어요(기록에 남아요)."); }}>따봉 조절</button>
                {p.author_kind === "member" && <button className={btn} onClick={async () => { const r = await act({ action: "reveal_author", id: p.id, kind: "post" }, "작성자를 확인했어요(열람 기록에 남아요)."); if (r) setRevealed((s) => ({ ...s, [p.id]: `${r.email ?? "(이메일 없음)"} · IP ${r.ip ?? "-"}` })); }}>작성자 확인</button>}
                {p.author_kind === "member" && <button className={btn} onClick={() => { const d = window.prompt("글쓰기 제한 일수(0 = 무기한)", "7"); if (d === null) return; void act({ action: "ban_post_author", id: p.id, kind: "post", days: Number(d) }, "글쓰기 제한을 걸었어요."); }}>글쓰기 제한</button>}
              </div>
            </li>
          ))}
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
      <h3 className="text-[14px] font-medium text-slate-800">운영진으로 쓰기 (🌟)</h3>
      <div className="mt-2 flex gap-2 text-[13px]">
        <label><input type="radio" checked={mode === "post"} onChange={() => setMode("post")} /> 글</label>
        <label><input type="radio" checked={mode === "comment"} onChange={() => setMode("comment")} /> 댓글</label>
      </div>
      <div className="mt-2 grid gap-1.5">
        <select value={character} onChange={(e) => setCharacter(e.target.value)} className={field}>
          <option value="">캐릭터 자동</option>
          {CHARACTERS.map((c) => <option key={c.key} value={c.key}>{c.name}{c.emoji}🌟</option>)}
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
