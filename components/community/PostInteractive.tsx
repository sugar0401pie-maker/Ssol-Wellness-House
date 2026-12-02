"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { communityFetch } from "./api";
import LoginPrompt, { type LoginReason } from "./LoginPrompt";
import Modal from "./Modal";
import ReportModal from "./ReportModal";
import PostImages from "./PostImages";
import type { CommentView } from "@/lib/community/read";
import { COMMENT_MAX, kstDate } from "@/lib/community/rules";
import { HELP_NOTICE, STATUS_TEXT } from "@/lib/community/copy";

type Me = {
  loggedIn: boolean;
  isAuthor: boolean;
  likedPost: boolean;
  likedComments: string[];
  reportedPost: boolean;
  reportedComments: string[];
  myComments: { id: string; status: string; body?: string }[];
  crisisNotice: boolean;
  postStatus?: string;
  own: { title: string; body: string; images: string[] } | null;
};

// 글 화면의 움직이는 부분: 따봉·신고·수정/삭제·댓글. 공개 본문은 서버가 그려서 children으로 받는다(검색엔진용).
export default function PostInteractive({ postId, n, isPublic, likes, comments, children }: { postId: string; n: number; isPublic: boolean; likes: number; comments: CommentView[]; children?: React.ReactNode }) {
  const router = useRouter();
  const [me, setMe] = useState<Me | null>(null);
  const [postLikes, setPostLikes] = useState(likes);
  const [commentLikes, setCommentLikes] = useState<Record<string, number>>(() => Object.fromEntries(comments.map((c) => [c.id, c.likes])));
  const [prompt, setPrompt] = useState<LoginReason | null>(null);
  const [report, setReport] = useState<{ kind: "post" | "comment"; id: string } | null>(null);
  const [toast, setToast] = useState("");
  const [showReported, setShowReported] = useState<Record<string, boolean>>({});
  const [confirmDelete, setConfirmDelete] = useState<{ kind: "post" | "comment"; id: string } | null>(null);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [editing, setEditing] = useState<{ id: string; body: string } | null>(null);
  const [replyTo, setReplyTo] = useState<string | null>(null);
  const [replyText, setReplyText] = useState("");

  const loadMe = useCallback(async () => {
    const res = await communityFetch(`/api/community/posts/${postId}/me`);
    if (res.ok) setMe((await res.json()) as Me);
  }, [postId]);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- 처음 한 번 "나" 정보 불러오기(표준 데이터 패칭)
  useEffect(() => { void loadMe(); }, [loadMe]);

  const flash = (m: string) => { setToast(m); setTimeout(() => setToast(""), 3000); };

  async function like(kind: "post" | "comment", id: string) {
    if (!me?.loggedIn) { setPrompt("like"); return; }
    const res = await communityFetch("/api/community/likes", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ targetKind: kind, targetId: id }) });
    if (res.status === 401) { setPrompt("like"); return; }
    if (!res.ok) return;
    const b = (await res.json()) as { liked: boolean; likes: number };
    if (kind === "post") { setPostLikes(b.likes); setMe((m) => (m ? { ...m, likedPost: b.liked } : m)); }
    else {
      setCommentLikes((s) => ({ ...s, [id]: b.likes }));
      setMe((m) => (m ? { ...m, likedComments: b.liked ? [...m.likedComments, id] : m.likedComments.filter((x) => x !== id) } : m));
    }
  }

  // 댓글·답글 올리기. parentId가 있으면 그 댓글의 답글(대댓글, 대표님 12-02)
  async function sendComment(parentId: string | null = null) {
    if (!me?.loggedIn) { setPrompt("comment"); return; }
    const body = parentId ? replyText : text;
    if (!body.trim() || busy) return;
    setBusy(true);
    setErr("");
    const res = await communityFetch(`/api/community/posts/${postId}/comments`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ body, parentId }) });
    setBusy(false);
    if (res.status === 401) { setPrompt("comment"); return; }
    const b = (await res.json().catch(() => ({}))) as { error?: string; status?: string };
    if (!res.ok) { (parentId ? flash : setErr)(b.error ?? "댓글을 올리지 못했어요."); return; }
    if (parentId) { setReplyText(""); setReplyTo(null); } else setText("");
    if (b.status === "held") flash("운영진이 확인한 뒤에 보여요.");
    await loadMe();
    router.refresh();
  }

  async function saveEdit() {
    if (!editing) return;
    const res = await communityFetch(`/api/community/comments/${editing.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ body: editing.body }) });
    const b = (await res.json().catch(() => ({}))) as { error?: string };
    if (!res.ok) { flash(b.error ?? "수정하지 못했어요."); return; }
    setEditing(null);
    router.refresh();
  }

  async function doDelete() {
    if (!confirmDelete) return;
    const path = confirmDelete.kind === "post" ? `/api/community/posts/${confirmDelete.id}` : `/api/community/comments/${confirmDelete.id}`;
    const res = await communityFetch(path, { method: "DELETE" });
    setConfirmDelete(null);
    if (!res.ok) { flash("삭제하지 못했어요."); return; }
    if (confirmDelete.kind === "post") router.push("/community");
    else router.refresh();
  }

  const reportedPost = !!me?.reportedPost && !showReported[postId];
  const myIds = new Set(me?.myComments.map((c) => c.id) ?? []);
  const heldMine = me?.myComments.filter((c) => c.status === "held") ?? [];

  return (
    <>
      {me?.crisisNotice && (
        <div className="mx-5 mt-4 rounded-xl border border-night-amber bg-night-panel p-3 text-[13.5px] leading-6 text-night-text">
          {HELP_NOTICE}
          <a href="/help" className="mt-2 block font-bold text-night-amber underline">
            도움받을 곳 보기 →
          </a>
        </div>
      )}

      {!isPublic && (
        <div className="px-5 pt-4">
          <p className="rounded-xl border border-night-line p-3 text-[13.5px] text-night-sub">{me?.isAuthor ? STATUS_TEXT.heldMine : STATUS_TEXT.heldOthers}</p>
          {me?.isAuthor && me.own && (
            <article className="mt-4">
              <h1 className="text-[19px] font-bold">{me.own.title}</h1>
              <p className="mt-3 whitespace-pre-wrap text-[15px] leading-7 text-night-text">{me.own.body}</p>
              <PostImages urls={me.own.images} />
            </article>
          )}
        </div>
      )}

      {isPublic && (
        <>
          {reportedPost ? (
            <p className="mx-5 mt-4 rounded-xl border border-night-line p-3 text-[13.5px] text-night-sub">
              신고한 글이에요. 운영진이 확인하고 있어요.{" "}
              <button type="button" onClick={() => setShowReported((s) => ({ ...s, [postId]: true }))} className="underline">
                다시 보기
              </button>
            </p>
          ) : (
            children
          )}

          <div className="mt-5 flex items-center justify-between px-5">
            <button type="button" onClick={() => like("post", postId)} aria-pressed={!!me?.likedPost} className={`rounded-full border px-4 py-1.5 text-[14px] ${me?.likedPost ? "border-night-amber bg-night-amber text-night-on-amber" : "border-night-border text-night-text"}`}>
              👍 {postLikes}
            </button>
            {me?.isAuthor ? (
              <span className="flex gap-3 text-[13px] text-night-sub">
                <Link href={`/community/write?edit=${n}`} className="underline">수정</Link>
                <button type="button" onClick={() => setConfirmDelete({ kind: "post", id: postId })} className="underline">삭제</button>
              </span>
            ) : (
              <button type="button" onClick={() => (me?.loggedIn ? setReport({ kind: "post", id: postId }) : setPrompt("report"))} className="text-[13px] text-night-sub underline">
                신고
              </button>
            )}
          </div>

          <section aria-label="댓글" className="mt-6 border-t border-night-line">
            <h2 className="px-5 pt-4 text-[15px] font-bold">댓글 {comments.length}</h2>
            <ul className="mt-2 divide-y divide-night-line">
              {comments.filter((c) => !c.parentId).map((top) => {
                const thread = [top, ...comments.filter((c) => c.parentId === top.id)];
                return thread.map((c) => {
                const reported = me?.reportedComments.includes(c.id) && !showReported[c.id];
                const mine = myIds.has(c.id);
                const isReply = !!c.parentId;
                const last = c.id === thread[thread.length - 1].id;
                return (
                  <li key={c.id} className={`py-3 pr-5 ${isReply ? "border-t-0 pl-10" : "pl-5"}`}>
                    <p className="text-[12.5px] text-night-sub">
                      {isReply && <span aria-hidden className="mr-1 text-night-dim">ㄴ</span>}
                      <span className="font-bold text-night-text">{c.label}</span>
                      {c.isPostAuthor && <span className="ml-1 rounded bg-night-panel px-1.5 py-0.5 text-[11px]">글쓴이</span>}
                      <span className="ml-2">{kstDate(c.createdAt)}</span>
                      {c.edited && <span className="ml-1">(수정됨)</span>}
                    </p>
                    {reported ? (
                      <p className="mt-1 text-[13px] text-night-dim">
                        신고한 댓글이에요. 운영진이 확인하고 있어요.{" "}
                        <button type="button" onClick={() => setShowReported((s) => ({ ...s, [c.id]: true }))} className="underline">다시 보기</button>
                      </p>
                    ) : editing?.id === c.id ? (
                      <div className="mt-1">
                        <textarea value={editing.body} onChange={(e) => setEditing({ id: c.id, body: e.target.value.slice(0, COMMENT_MAX) })} rows={3} className="w-full rounded-lg border border-night-border bg-night-input p-2 text-[14px]" />
                        <div className="mt-1 flex justify-end gap-2 text-[13px]">
                          <button type="button" onClick={() => setEditing(null)} className="text-night-sub">취소</button>
                          <button type="button" onClick={saveEdit} className="font-bold text-night-amber">저장</button>
                        </div>
                      </div>
                    ) : (
                      <p className="mt-1 whitespace-pre-wrap text-[14px] leading-6 text-night-text">{c.body}</p>
                    )}
                    <div className="mt-1 flex items-center gap-3 text-[12.5px] text-night-sub">
                      <button type="button" onClick={() => like("comment", c.id)} aria-pressed={me?.likedComments.includes(c.id)} className={me?.likedComments.includes(c.id) ? "font-bold text-night-amber" : ""}>
                        👍 {commentLikes[c.id] ?? c.likes}
                      </button>
                      {!isReply && (
                        <button type="button" onClick={() => (me?.loggedIn ? setReplyTo((r) => (r === top.id ? null : top.id)) : setPrompt("comment"))} className="underline">답글</button>
                      )}
                      {mine ? (
                        <>
                          <button type="button" onClick={() => setEditing({ id: c.id, body: c.body })} className="underline">수정</button>
                          <button type="button" onClick={() => setConfirmDelete({ kind: "comment", id: c.id })} className="underline">삭제</button>
                        </>
                      ) : (
                        <button type="button" onClick={() => (me?.loggedIn ? setReport({ kind: "comment", id: c.id }) : setPrompt("report"))} className="underline">신고</button>
                      )}
                    </div>
                    {last && replyTo === top.id && (
                      <div className={`mt-2 ${isReply ? "" : "pl-5"}`}>
                        <textarea value={replyText} onChange={(e) => setReplyText(e.target.value.slice(0, COMMENT_MAX))} placeholder="답글을 남겨 주세요" rows={2} autoFocus className="w-full rounded-lg border border-night-border bg-night-input p-2 text-[14px]" />
                        <div className="mt-1 flex justify-end gap-2 text-[13px]">
                          <button type="button" onClick={() => { setReplyTo(null); setReplyText(""); }} className="text-night-sub">취소</button>
                          <button type="button" onClick={() => void sendComment(top.id)} disabled={busy || !replyText.trim()} className="font-bold text-night-amber disabled:opacity-50">답글 등록</button>
                        </div>
                      </div>
                    )}
                  </li>
                );
                });
              })}
              {heldMine.map((c) => (
                <li key={c.id} className="px-5 py-3 text-[13px] text-night-dim">
                  운영진이 확인하고 있는 댓글이에요. 확인이 끝나면 다른 분들에게도 보여요.
                  {c.body && <p className="mt-1 whitespace-pre-wrap text-night-sub">{c.body}</p>}
                </li>
              ))}
            </ul>

            <div className="px-5 pt-3">
              <textarea
                value={text}
                onChange={(e) => setText(e.target.value.slice(0, COMMENT_MAX))}
                onFocus={() => { if (me && !me.loggedIn) setPrompt("comment"); }}
                placeholder="따뜻한 댓글을 남겨 주세요"
                rows={3}
                className="w-full rounded-xl border border-night-border bg-night-input p-3 text-[14px]"
              />
              {err && <p className="mt-1 text-[13px] text-night-error">{err}</p>}
              <div className="mt-2 flex justify-end">
                <button type="button" onClick={() => void sendComment()} disabled={busy || !text.trim()} className="rounded-xl bg-night-amber px-4 py-2 text-[14px] font-bold text-night-on-amber disabled:opacity-50">
                  댓글 등록
                </button>
              </div>
            </div>
          </section>
        </>
      )}

      {toast && <p role="status" className="fixed inset-x-0 bottom-6 mx-auto w-fit rounded-full bg-night-banner px-4 py-2 text-[13px] text-night-text shadow">{toast}</p>}
      {prompt && <LoginPrompt reason={prompt} onClose={() => setPrompt(null)} />}
      {report && <ReportModal kind={report.kind} targetId={report.id} onClose={() => setReport(null)} onLogin={() => { setReport(null); setPrompt("report"); }} onDone={(m) => { setReport(null); flash(m); void loadMe(); }} />}
      {confirmDelete && (
        <Modal title={confirmDelete.kind === "post" ? "이 글을 삭제할까요?" : "이 댓글을 삭제할까요?"} onClose={() => setConfirmDelete(null)}>
          {confirmDelete.kind === "post" && <p className="text-[14px] text-night-soft">삭제하면 되돌릴 수 없어요.</p>}
          <div className="mt-4 flex justify-end gap-2">
            <button type="button" onClick={() => setConfirmDelete(null)} className="px-4 py-2 text-[14px] text-night-sub">취소</button>
            <button type="button" onClick={doDelete} className="rounded-lg bg-night-amber px-4 py-2 text-[14px] font-bold text-night-on-amber">삭제</button>
          </div>
        </Modal>
      )}
    </>
  );
}
