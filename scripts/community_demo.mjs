// 쏠마을 로컬 시연용 글 만들기 / 지우기(로컬 개발 서버 http://localhost:3100 필요). 시연용 임시 계정(이메일 ssol-community-demo-…)으로만 만들고 --cleanup으로 모두 지운다.
//   node --env-file=.env.local scripts/community_demo.mjs            ← 시연 글 만들기(사진 글 + 댓글 + AI 댓글 게재 + 오늘의 쏠톡 1개)
//   node --env-file=.env.local scripts/community_demo.mjs --cleanup  ← 시연 글·계정 모두 지우기
// 운영 사이트에는 쏠마을이 아직 올라가지 않아 이 글은 로컬 화면에서만 보인다(같은 DB를 쓰므로 시연 뒤 꼭 지운다).
import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";

const BASE = "http://localhost:3100";
const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const DEMO = /^ssol-community-demo-/;
const STAFF_TITLE = "[시연] 퇴근 후 업무 카톡, 바로 답해?";

async function cleanup() {
  const { data } = await admin.auth.admin.listUsers({ perPage: 200 });
  const ids = (data.users ?? []).filter((u) => DEMO.test(u.email ?? "")).map((u) => u.id);
  const { data: mine } = ids.length ? await admin.from("community_posts").select("id").in("author_id", ids) : { data: [] };
  const { data: staff } = await admin.from("community_posts").select("id").eq("title", STAFF_TITLE);
  for (const p of [...(mine ?? []), ...(staff ?? [])]) {
    const { data: imgs } = await admin.from("community_images").select("path, bucket").eq("post_id", p.id);
    for (const i of imgs ?? []) await admin.storage.from(i.bucket === "public" ? "community-images" : "community-images-private").remove([i.path]);
    for (const t of ["community_flags"]) await admin.from(t).delete().eq("post_id", p.id);
    await admin.from("community_reports").delete().eq("target_id", p.id);
    await admin.from("community_likes").delete().eq("target_id", p.id);
    await admin.from("community_posts").delete().eq("id", p.id);
  }
  for (const id of ids) {
    const { data: tmp } = await admin.storage.from("community-images-private").list(`tmp/${id}`);
    if (tmp?.length) await admin.storage.from("community-images-private").remove(tmp.map((f) => `tmp/${id}/${f.name}`));
    await admin.from("community_comments").delete().eq("author_id", id);
    await admin.from("community_likes").delete().eq("user_id", id);
    await admin.from("ai_usage_log").delete().eq("user_id", id);
    await admin.auth.admin.deleteUser(id);
  }
  console.log(`지웠어요: 글 ${(mine?.length ?? 0) + (staff?.length ?? 0)}개, 계정 ${ids.length}개`);
}

if (process.argv.includes("--cleanup")) {
  await cleanup();
  process.exit(0);
}

async function user(tag) {
  const email = `ssol-community-demo-${tag}-${Date.now()}@mailinator.com`;
  const password = `Demo!${Math.random().toString(36).slice(2)}A9`;
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (error) throw error;
  const c = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, { auth: { persistSession: false } });
  const { data: s } = await c.auth.signInWithPassword({ email, password });
  return { id: data.user.id, token: s.session.access_token };
}
const call = (u, path, body, form) => fetch(`${BASE}${path}`, { method: "POST", headers: { Authorization: `Bearer ${u.token}`, ...(form ? {} : { "Content-Type": "application/json" }) }, body: form ?? JSON.stringify(body) });

// 사진(EXIF 뺀 시험 그림)
function stripApp1(b) {
  const out = [b.subarray(0, 2)];
  let i = 2;
  while (i + 4 <= b.length && b[i] === 0xff) {
    const m = b[i + 1];
    if (m === 0xda) break;
    const len = (b[i + 2] << 8) | b[i + 3];
    if (m !== 0xe1) out.push(b.subarray(i, i + 2 + len));
    i += 2 + len;
  }
  out.push(b.subarray(i));
  return Buffer.concat(out);
}
const img = stripApp1(readFileSync(new URL("./fixtures/community_e2e.jpg", import.meta.url)));

const A = await user("a");
const B = await user("b");
const f = new FormData();
f.append("file", new Blob([img], { type: "image/jpeg" }), "p.jpg");
const { path } = await (await call(A, "/api/community/images", null, f)).json();
const p1 = await (await call(A, "/api/community/posts", { head: "tarot", topic: "work", title: "[시연] 이직 타이밍, 타로 보니 더 헷갈려", body: "타로에서 '결정을 미루며 지켜봐 왔을 거예요'라고 나왔어. 맞는 말이라 좀 찔렸어.\n\n팀장님이랑 안 맞고 일도 많아서 지치는데, 막상 나가려니 후회할까 봐 겁나. 다들 이럴 때 어떻게 정해?", tags: ["이직", "타이밍", "퇴사고민"], images: [path] })).json();
console.log("시연 글 1:", p1);
const { data: row } = await admin.from("community_posts").select("id").eq("n", p1.n).single();
await call(B, `/api/community/posts/${row.id}/comments`, { body: "후회할까 봐 겁나는 마음 너무 알 것 같아. 나도 요즘 비슷해서 남 일 같지 않네" });
await call(B, "/api/community/likes", { targetKind: "post", targetId: row.id });

// AI 댓글 초안이 생기면 게재(관리자 승인과 같은 일 — 시연용으로 바로)
let drafts = [];
for (let i = 0; i < 20 && !drafts.length; i++) {
  await new Promise((r) => setTimeout(r, 3000));
  ({ data: drafts } = await admin.from("community_ai_comments").select("id, draft_body, role").eq("post_id", row.id).eq("status", "pending"));
}
const used = new Set((await admin.from("community_aliases").select("character_key").eq("post_id", row.id)).data.map((x) => x.character_key));
const keys = ["otter", "seaotter", "seal", "beaver", "mandarinduck", "penguin", "heron", "swan", "pufferfish", "hermitcrab", "turtle", "clam", "furseal", "dolphin", "humpback", "frog", "octopus", "jellyfish", "ray", "starfish"].filter((k) => !used.has(k));
for (const d of drafts ?? []) {
  const key = keys.splice(Math.floor(Math.random() * keys.length), 1)[0];
  const { data: al } = await admin.from("community_aliases").insert({ post_id: row.id, user_id: null, actor_kind: "ai", character_key: key, dup_no: 1, star: "" }).select("id").single();
  const { data: c } = await admin.from("community_comments").insert({ post_id: row.id, alias_id: al.id, author_kind: "ai", body: d.draft_body }).select("id").single();
  await admin.from("community_ai_comments").update({ status: "approved", final_body: d.draft_body, comment_id: c.id, reviewed_at: new Date().toISOString() }).eq("id", d.id);
}
const { count } = await admin.from("community_comments").select("id", { count: "exact", head: true }).eq("post_id", row.id).eq("status", "public");
await admin.from("community_posts").update({ comment_count: count ?? 0 }).eq("id", row.id);
console.log(`AI 댓글 ${drafts?.length ?? 0}개 게재`);

// 오늘의 쏠톡(운영진 글 · 오늘 하루 고정) — 패키지 5번 글 모양
const k = new Date(Date.now() + 9 * 3600_000);
const pin = new Date(Date.UTC(k.getUTCFullYear(), k.getUTCMonth(), k.getUTCDate() + 1) - 9 * 3600_000).toISOString();
const { data: sp } = await admin.from("community_posts").insert({ head: "today", topic: "work", title: STAFF_TITLE, body: "이런 상황이라면? (예시 사연)\n\n퇴근하고 집에 왔는데 팀장님한테 카톡이 옴. 급한 건 아닌 것 같은데 안 읽으면 신경 쓰이고, 읽으면 답해야 할 것 같고\n\n너라면 어떻게 할 거야? 내 편이든 저쪽 편이든 댓글로 알려 줘", author_kind: "staff", status: "public", pinned_until: pin, worry_code: "WK-LOAD" }).select("id, n").single();
await admin.from("community_aliases").insert({ post_id: sp.id, actor_kind: "staff", character_key: "dolphin", dup_no: 1, star: "", is_author: true });
for (const [key, body] of [["beaver", "급한 거 아니면 아침에 답해도 됨"], ["jellyfish", "팀장님도 생각났을 때 보내 두는 거일 수도"], ["pufferfish", "일이랑 쉬는 시간 사이에 선 긋는 게 제일 어려워"], ["otter", "지금이 중요한 시기면 바로 답하는 것도 이해됨"]]) {
  const { data: al } = await admin.from("community_aliases").insert({ post_id: sp.id, actor_kind: "staff", character_key: key, dup_no: 1, star: "" }).select("id").single();
  await admin.from("community_comments").insert({ post_id: sp.id, alias_id: al.id, author_kind: "staff", body });
}
await admin.from("community_posts").update({ comment_count: 4 }).eq("id", sp.id);
console.log(`시연 준비 끝: ${BASE}/community · 글 ${BASE}/community/${p1.n} · 쏠톡 ${BASE}/community/${sp.n}`);
