// 쏠마을 끝에서 끝까지 시험(로컬 개발 서버 http://localhost:3100 필요). 임시 계정 2개를 만들고, 끝나면 시험 글·사진·계정을 모두 지운다.
//   node --env-file=.env.local scripts/community_e2e.mjs
// 확인: 글 올리기·목록·상세·따봉·댓글·신고·사진(EXIF 거부)·연락처 보류·위기 표현(쓴 사람에게만 안내·검색 제외)·연속 등록 제한·AI 댓글 초안·별 표시(✨ 없음)·응답에 회원 정보 없음.
import { createClient } from "@supabase/supabase-js";

const BASE = process.env.E2E_BASE ?? "http://localhost:3100";
const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const results = [];
const check = (name, ok, extra = "") => { results.push({ name, ok }); console.log(`${ok ? "통과" : "실패"} · ${name}${extra ? ` · ${extra}` : ""}`); };

async function makeUser(tag) {
  const email = `ssol-community-e2e-${tag}-${Date.now()}@mailinator.com`;
  const password = `E2e!${Math.random().toString(36).slice(2)}A9`;
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (error) throw new Error(`계정 만들기 실패: ${error.message}`);
  const c = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, { auth: { persistSession: false } });
  const { data: s, error: se } = await c.auth.signInWithPassword({ email, password });
  if (se) throw new Error(`로그인 실패: ${se.message}`);
  return { id: data.user.id, token: s.session.access_token };
}

const api = (u, path, init = {}) => fetch(`${BASE}${path}`, { ...init, headers: { ...(init.headers ?? {}), ...(u ? { Authorization: `Bearer ${u.token}` } : {}), ...(init.body && typeof init.body === "string" ? { "Content-Type": "application/json" } : {}) } });
const post = (u, body) => api(u, "/api/community/posts", { method: "POST", body: JSON.stringify(body) });

// 작은 JPEG(macOS sips로 만든 것 — EXIF가 들어 있음)와 거기서 EXIF(APP1)만 뺀 것
import { readFileSync } from "node:fs";
const EXIF = readFileSync(new URL("./fixtures/community_e2e.jpg", import.meta.url));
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
const CLEAN = stripApp1(EXIF);
const upload = (u, buf) => { const f = new FormData(); f.append("file", new Blob([buf], { type: "image/jpeg" }), "p.jpg"); return api(u, "/api/community/images", { method: "POST", body: f }); };

const users = [];
const postIds = [];
try {
  const A = await makeUser("a");
  const B = await makeUser("b");
  users.push(A, B);

  // 비회원은 글쓰기 불가
  check("비회원 글쓰기 401", (await post(null, { head: "tarot", topic: "work", title: "x", body: "y" })).status === 401);

  // 사진: EXIF 남은 파일 거부, 깨끗한 파일 통과
  check("EXIF 남은 사진 거부", (await upload(A, EXIF)).status === 400);
  const up = await upload(A, CLEAN);
  const upBody = await up.json();
  check("사진 올리기", up.ok && typeof upBody.path === "string" && upBody.path.startsWith(`tmp/${A.id}/`));

  // 글 올리기(사진 1장)
  const r1 = await post(A, { head: "tarot", topic: "work", title: "이직 타이밍 고민", body: "타로에서 '결정을 미루며 지켜봐 왔을 거예요'라고 나왔는데 요즘 회사 옮길지 계속 고민돼. 팀장님이랑 안 맞고 일이 너무 많아서 지쳐. 그래도 지금 나가면 후회할까 봐 겁나.", tags: ["이직", "타이밍"], images: [upBody.path] });
  const p1 = await r1.json();
  check("글 올리기", r1.ok && p1.status === "public", JSON.stringify(p1));
  const { data: row1 } = await admin.from("community_posts").select("id, image_count, worry_code").eq("n", p1.n).single();
  postIds.push(row1.id);
  check("사진 붙음·AI 세부 고민 코드", row1.image_count === 1, `worry_code=${row1.worry_code}`);
  const { data: img } = await admin.from("community_images").select("bucket").eq("post_id", row1.id).single();
  check("공개 글 사진은 공개 보관함", img?.bucket === "public");

  // 목록·상세에 회원 정보 없음
  const list = await (await api(null, "/api/community/posts")).json();
  check("목록에 보임", list.items.some((i) => i.n === p1.n));
  const html = await (await fetch(`${BASE}/community/${p1.n}`)).text();
  check("상세 화면(서버 글자)", html.includes("이직 타이밍 고민") && html.includes("글쓴이"));
  check("응답에 회원 id·이메일 없음", !html.includes(A.id) && !JSON.stringify(list).includes(A.id) && !/mailinator/.test(html));
  const { data: al } = await admin.from("community_aliases").select("star").eq("post_id", row1.id).eq("user_id", A.id).single();
  check("쏘웰라 안 쓴 회원은 ✨ 없음", al.star === "");
  const { data: prof } = await admin.from("profiles").select("trial_started_at").eq("user_id", A.id).maybeSingle();
  check("쏠마을만 써도 무료체험 시작 안 됨", !prof?.trial_started_at);

  // 따봉(1인 1회 토글)
  const lk = await (await api(B, "/api/community/likes", { method: "POST", body: JSON.stringify({ targetKind: "post", targetId: row1.id }) })).json();
  const lk2 = await (await api(B, "/api/community/likes", { method: "POST", body: JSON.stringify({ targetKind: "post", targetId: row1.id }) })).json();
  check("따봉 누르기·취소", lk.liked === true && lk.likes === 1 && lk2.liked === false && lk2.likes === 0);

  // 댓글 — 같은 글에서 다른 캐릭터
  const c1 = await api(B, `/api/community/posts/${row1.id}/comments`, { method: "POST", body: JSON.stringify({ body: "후회할까 봐 겁나는 마음 너무 알 것 같아" }) });
  check("댓글 달기", c1.ok);
  const { data: als } = await admin.from("community_aliases").select("character_key").eq("post_id", row1.id);
  check("한 글 안 캐릭터 안 겹침", new Set(als.map((x) => x.character_key)).size === als.length);

  // 신고: 자기 글 불가, 남의 글 1번
  check("자기 글 신고 불가", (await api(A, "/api/community/reports", { method: "POST", body: JSON.stringify({ targetKind: "post", targetId: row1.id, reason: "spam" }) })).status === 400);
  const rp = await api(B, "/api/community/reports", { method: "POST", body: JSON.stringify({ targetKind: "post", targetId: row1.id, reason: "spam" }) });
  const rp2 = await (await api(B, "/api/community/reports", { method: "POST", body: JSON.stringify({ targetKind: "post", targetId: row1.id, reason: "spam" }) })).json();
  check("신고 접수·중복 신고는 한 번만", rp.ok && rp2.already === true);

  // 연락처 → 보류
  const r2 = await (await post(B, { head: "godsaeng", topic: "daily", title: "연락 주세요", body: "같이 스터디 할 사람 010-1234-5678 로 연락 줘" })).json();
  const { data: row2 } = await admin.from("community_posts").select("id, status").eq("n", r2.n).single();
  postIds.push(row2.id);
  check("전화번호 글은 보류", row2.status === "held");
  check("보류 글은 목록에 안 보임", !(await (await api(null, "/api/community/posts")).json()).items.some((i) => i.n === r2.n));

  // 위기 표현 → 게재 + 쓴 사람에게만 안내 + 검색 제외
  const r3 = await (await post(B, { head: "godsaeng", topic: "me", title: "요즘 너무 힘들어", body: "솔직히 죽고 싶다는 생각까지 들어" })).json();
  const { data: row3 } = await admin.from("community_posts").select("id, status, safety_flag").eq("n", r3.n).single();
  postIds.push(row3.id);
  check("위기 글은 게재·위기 표시", row3.status === "public" && row3.safety_flag === "crisis" && r3.crisis === true);
  const meB = await (await api(B, `/api/community/posts/${row3.id}/me`)).json();
  const meA = await (await api(A, `/api/community/posts/${row3.id}/me`)).json();
  check("도움 안내는 쓴 사람에게만", meB.crisisNotice === true && meA.crisisNotice === false);
  const html3 = await (await fetch(`${BASE}/community/${r3.n}`)).text();
  check("위기 글은 검색 제외(noindex)", /<meta name="robots" content="noindex/.test(html3));
  const sm = await (await fetch(`${BASE}/sitemap.xml`)).text();
  check("사이트맵: 공개 글 포함·위기 글 제외", sm.includes(`/community/${p1.n}<`) && !sm.includes(`/community/${r3.n}<`));

  // 연속 등록 제한(10분에 3개)
  const r4 = await (await post(B, { head: "godsaeng", topic: "daily", title: "셋째 글", body: "연속 등록 시험" })).json();
  if (r4.n) { const { data } = await admin.from("community_posts").select("id").eq("n", r4.n).single(); postIds.push(data.id); }
  const r5 = await post(B, { head: "godsaeng", topic: "daily", title: "넷째 글", body: "연속 등록 시험" });
  check("연속 등록 제한(10분 3개)", !!r4.n && r5.status === 429);

  // AI 댓글 초안(글 올린 뒤 만들어짐) — 위기 글에는 없음
  let drafts = [];
  for (let i = 0; i < 20 && !drafts.length; i++) {
    await new Promise((r) => setTimeout(r, 3000));
    ({ data: drafts } = await admin.from("community_ai_comments").select("role, draft_body").eq("post_id", row1.id));
  }
  check("AI 댓글 초안 3~5개", drafts.length >= 3 && drafts.length <= 5, drafts.map((d) => `${d.role}: ${d.draft_body}`).join(" | "));
  const { data: d3 } = await admin.from("community_ai_comments").select("id").eq("post_id", row3.id);
  check("위기 글에는 AI 댓글 없음", (d3 ?? []).length === 0);
} catch (e) {
  check("시험 중 오류", false, e instanceof Error ? e.message : String(e));
} finally {
  // 정리: 시험 글(사진 포함)·기록·계정
  for (const id of postIds) {
    const { data: imgs } = await admin.from("community_images").select("path, bucket").eq("post_id", id);
    for (const i of imgs ?? []) await admin.storage.from(i.bucket === "public" ? "community-images" : "community-images-private").remove([i.path]);
    await admin.from("community_flags").delete().eq("post_id", id);
    await admin.from("community_reports").delete().eq("target_id", id);
    await admin.from("community_likes").delete().eq("target_id", id);
    await admin.from("community_posts").delete().eq("id", id);
  }
  for (const u of users) {
    const { data: tmp } = await admin.storage.from("community-images-private").list(`tmp/${u.id}`);
    if (tmp?.length) await admin.storage.from("community-images-private").remove(tmp.map((f) => `tmp/${u.id}/${f.name}`));
    await admin.from("community_comments").delete().eq("author_id", u.id);
    await admin.from("ai_usage_log").delete().eq("user_id", u.id);
    await admin.auth.admin.deleteUser(u.id);
  }
  const failed = results.filter((r) => !r.ok).length;
  console.log(`\n${results.length - failed}/${results.length} 통과 · 시험 글 ${postIds.length}개·계정 ${users.length}개 정리함`);
  process.exit(failed ? 1 : 0);
}
