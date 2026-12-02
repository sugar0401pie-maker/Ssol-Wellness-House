"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { communityFetch } from "./api";
import { prepareImage } from "./imageProcess";
import { DISPLAY_TOPICS, HEADS, displayTopicOf, isTopicKey } from "@/lib/community/topics";
import { BODY_MAX, IMAGE_MAX, TITLE_MAX } from "@/lib/community/rules";
import { WRITE_PLACEHOLDER } from "@/lib/community/copy";

type Photo = { key: string; preview: string; path: string | null; error?: string };

// 글쓰기·수정(로그인 회원). 본문을 쓰고 나면 쏘웰라 AI가 말머리를 미리 고른다(글쓴이가 바꿀 수 있음).
// 대표님 12-01: 글쓴이가 태그를 달지 않는다 — 올린 뒤 AI가 글을 보고 태그를 붙인다. 화면 이름은 말머리(고민 주제)·소주제(사주·타로…), 두 칸을 합쳐 제목 칸의 반 너비로.
// 사진 안내 문구와 아래 이용 안내는 뺐다(안내는 본문 칸 흐린 글씨로 한 번만).
export default function WriteForm() {
  const router = useRouter();
  const sp = useSearchParams();
  const editN = sp.get("edit");
  const [editId, setEditId] = useState<string | null>(null);
  const [head, setHead] = useState("");
  const [topic, setTopic] = useState("");
  const [topicTouched, setTopicTouched] = useState(false);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [tags, setTags] = useState<string[]>([]); // 수정할 때 원래 태그를 그대로 보냄(화면에는 안 보임)
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [existingImages, setExistingImages] = useState(0);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [suggesting, setSuggesting] = useState(false);
  const lastSuggested = useRef("");
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!editN) return;
    void (async () => {
      const res = await communityFetch(`/api/community/posts/${encodeURIComponent(editN)}`);
      const b = (await res.json().catch(() => ({}))) as { id?: string; head?: string; topic?: string; title?: string; body?: string; tags?: string[]; imageCount?: number; error?: string };
      if (!res.ok || !b.id) { setErr(b.error ?? "글을 불러오지 못했어요."); return; }
      setEditId(b.id);
      setHead(b.head ?? "");
      setTopic(b.topic ? displayTopicOf(b.topic) : "");
      setTopicTouched(true);
      setTitle(b.title ?? "");
      setBody(b.body ?? "");
      setTags(b.tags ?? []);
      setExistingImages(b.imageCount ?? 0);
    })();
  }, [editN]);

  async function suggest() {
    const key = `${title}\n${body}`;
    if ([...body.trim()].length < 20 || key === lastSuggested.current || suggesting) return;
    lastSuggested.current = key;
    setSuggesting(true);
    const res = await communityFetch("/api/community/suggest", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ title, body }) });
    setSuggesting(false);
    if (!res.ok) return;
    const b = (await res.json()) as { topic: string | null; tags: string[] };
    if (b.topic && isTopicKey(b.topic) && !topicTouched) setTopic(displayTopicOf(b.topic));
  }

  async function addFiles(files: FileList | null) {
    if (!files) return;
    setErr("");
    const room = IMAGE_MAX - existingImages - photos.length;
    if (files.length > room) setErr("사진은 한 글에 5장까지 올릴 수 있어요.");
    for (const f of Array.from(files).slice(0, Math.max(0, room))) {
      const key = `${f.name}-${f.size}-${Math.random()}`;
      setPhotos((p) => [...p, { key, preview: "", path: null }]);
      try {
        const prepared = await prepareImage(f);
        const preview = URL.createObjectURL(prepared.blob);
        const form = new FormData();
        form.append("file", prepared.blob, "photo.jpg");
        const res = await communityFetch("/api/community/images", { method: "POST", body: form });
        const b = (await res.json().catch(() => ({}))) as { path?: string; error?: string };
        if (!res.ok || !b.path) throw new Error(b.error ?? "사진을 올리지 못했어요.");
        setPhotos((p) => p.map((x) => (x.key === key ? { ...x, preview, path: b.path! } : x)));
      } catch (e) {
        setPhotos((p) => p.filter((x) => x.key !== key));
        setErr(e instanceof Error ? e.message : "사진을 올리지 못했어요.");
      }
    }
    if (fileRef.current) fileRef.current.value = "";
  }

  const move = (i: number, d: number) => setPhotos((p) => {
    const j = i + d;
    if (j < 0 || j >= p.length) return p;
    const next = [...p];
    [next[i], next[j]] = [next[j], next[i]];
    return next;
  });

  async function submit() {
    if (busy) return;
    if (!topic) return setErr("말머리를 골라 주세요.");
    if (!head) return setErr("소주제를 골라 주세요.");
    if (!title.trim()) return setErr("제목을 적어 주세요.");
    if (!body.trim()) return setErr("내용을 적어 주세요.");
    if (photos.some((p) => !p.path)) return setErr("사진을 올리는 중이에요. 잠시만 기다려 주세요.");
    setBusy(true);
    setErr("");
    const payload = { head, topic, title, body, tags, images: photos.map((p) => p.path) };
    const res = editId
      ? await communityFetch(`/api/community/posts/${editId}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) })
      : await communityFetch("/api/community/posts", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
    const b = (await res.json().catch(() => ({}))) as { n?: number; error?: string };
    setBusy(false);
    if (!res.ok) { setErr(b.error ?? "글을 올리지 못했어요."); return; }
    router.push(`/community/${editId ? editN : b.n}`);
    router.refresh();
  }

  const field = "w-full rounded-xl border border-night-border bg-night-input px-3 py-2.5 text-[14.5px]";
  return (
    <div className="px-5 pb-8 pt-5">
      <h1 className="text-[20px] font-bold">{editId ? "글 수정" : "글쓰기"}</h1>
      <div className="mt-4 flex w-1/2 min-w-[180px] gap-1.5">
        <select aria-label="말머리" value={topic} onChange={(e) => { setTopic(e.target.value); setTopicTouched(true); }} className="min-w-0 flex-1 rounded-xl border border-night-border bg-night-input px-2 py-2 text-[13px]">
          <option value="">말머리</option>
          {DISPLAY_TOPICS.map((t) => (
            <option key={t.key} value={t.key}>{t.label}</option>
          ))}
        </select>
        <select aria-label="소주제" value={head} onChange={(e) => setHead(e.target.value)} className="min-w-0 flex-1 rounded-xl border border-night-border bg-night-input px-2 py-2 text-[13px]">
          <option value="">소주제</option>
          {HEADS.filter((h) => !h.staffOnly).map((h) => (
            <option key={h.key} value={h.key}>{h.label}</option>
          ))}
        </select>
      </div>
      <input value={title} onChange={(e) => setTitle([...e.target.value].slice(0, TITLE_MAX).join(""))} placeholder={`제목을 적어 주세요 (${TITLE_MAX}자까지)`} className={`${field} mt-2`} />
      <textarea value={body} onChange={(e) => setBody([...e.target.value].slice(0, BODY_MAX).join(""))} onBlur={suggest} placeholder={WRITE_PLACEHOLDER} rows={12} className={`${field} mt-2 leading-6`} />

      <div className="mt-3">
        {!editId && (
          <>
            <input ref={fileRef} type="file" accept="image/*,.heic,.heif" multiple hidden onChange={(e) => void addFiles(e.target.files)} />
            <button type="button" onClick={() => fileRef.current?.click()} disabled={photos.length >= IMAGE_MAX} className="rounded-lg border border-night-border px-3 py-1.5 text-[13px] text-night-text disabled:opacity-50">
              📷 사진 추가 (최대 5장)
            </button>
          </>
        )}
        {editId && existingImages > 0 && <p className="text-[12.5px] text-night-dim">올린 사진 {existingImages}장은 그대로 두고 글만 고쳐요.</p>}
        <div className="mt-2 flex flex-wrap gap-2">
          {photos.map((p, i) => (
            <div key={p.key} className="relative h-20 w-20 overflow-hidden rounded-lg border border-night-line bg-night-panel">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {p.preview ? <img src={p.preview} alt={`사진 ${i + 1}`} className="h-full w-full object-cover" /> : <span className="flex h-full items-center justify-center text-[11px] text-night-dim">올리는 중…</span>}
              <button type="button" aria-label="사진 빼기" onClick={() => setPhotos((x) => x.filter((y) => y.key !== p.key))} className="absolute right-0.5 top-0.5 rounded-full bg-black/60 px-1.5 text-[12px] text-white">×</button>
              <span className="absolute inset-x-0 bottom-0 flex justify-between bg-black/50 px-1 text-[12px] text-white">
                <button type="button" aria-label="앞으로" onClick={() => move(i, -1)}>‹</button>
                <button type="button" aria-label="뒤로" onClick={() => move(i, 1)}>›</button>
              </span>
            </div>
          ))}
        </div>
      </div>

      {err && <p className="mt-3 text-[13px] text-night-error">{err}</p>}
      <div className="mt-5 flex justify-end gap-2">
        <button type="button" onClick={() => router.back()} className="rounded-xl px-4 py-2 text-[14px] text-night-sub">취소</button>
        <button type="button" onClick={submit} disabled={busy} className="rounded-xl bg-night-amber px-5 py-2 text-[14px] font-bold text-night-on-amber disabled:opacity-50">
          {busy ? "올리는 중…" : editId ? "수정하기" : "등록하기"}
        </button>
      </div>

    </div>
  );
}
