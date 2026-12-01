// 쏠마을 초기 글(오늘의 쏠톡) 올리기 — 쏠마을 개발 패키지 v1.1.2의 07 초기글 표(글.csv · 댓글.csv)를 읽는다(표는 저장소 밖에 둔다).
// 기본은 확인만(무엇을 올릴지 출력). 실제로 올리려면 --apply.
//   node --env-file=.env.local scripts/community_seed.mjs <글.csv> <댓글.csv> --post 1 [--pin] [--apply]   ← 1번 글 하나(오늘 하루 맨 위 고정)
//   node --env-file=.env.local scripts/community_seed.mjs <글.csv> <댓글.csv> --examples [--apply]        ← 댓글 20개를 AI "좋은 예시"로 등록
// 운영진 글·댓글은 일반 캐릭터로만 표시된다(별 없음, 대표님 12-01). 표의 990원 안내·유도문·버튼 칸은 쓰지 않는다(대표님 11-30: 광고를 붙이지 않음).
import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";

const [postsCsv, commentsCsv, ...rest] = process.argv.slice(2);
if (!postsCsv || !commentsCsv) {
  console.error("사용법: node --env-file=.env.local scripts/community_seed.mjs <글.csv> <댓글.csv> (--post N [--pin] | --examples) [--apply]");
  process.exit(1);
}
const apply = rest.includes("--apply");
const pin = rest.includes("--pin");
const postNo = rest.includes("--post") ? rest[rest.indexOf("--post") + 1] : null;
const examples = rest.includes("--examples");

// 따옴표·줄바꿈이 든 칸을 읽는 작은 CSV 읽기
function parseCsv(text) {
  const rows = [];
  let row = [], cell = "", q = false;
  text = text.replace(/^﻿/, "");
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) {
      if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (ch === '"') q = false;
      else cell += ch;
    } else if (ch === '"') q = true;
    else if (ch === ",") { row.push(cell); cell = ""; }
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(cell); cell = "";
      if (row.some((c) => c !== "")) rows.push(row);
      row = [];
    } else cell += ch;
  }
  if (cell !== "" || row.length) { row.push(cell); rows.push(row); }
  const [head, ...body] = rows;
  return body.map((r) => Object.fromEntries(head.map((h, i) => [h.trim(), (r[i] ?? "").trim()])));
}

const HEADS = { "#오늘의쏠톡": "today", "#사주": "saju", "#별자리": "astro", "#타로": "tarot", "#도파민": "dopamine", "#작심삼일챌린지": "challenge", "#갓생": "godsaeng" };
const TOPICS = { "#연애시작": "love-start", "#연애중": "dating", "#이별·재회": "breakup", "#결혼": "marriage", "#직장": "work", "#취업·시험": "job-exam", "#진로·꿈": "career", "#사업·부업": "business", "#돈·집": "money-home", "#인간관계": "people", "#가족": "family", "#나·마음": "me", "#앞날·운": "future", "#일상": "daily" };
const CHARS = { 수달: "otter", 해달: "seaotter", 물범: "seal", 비버: "beaver", 원앙: "mandarinduck", 펭귄: "penguin", 왜가리: "heron", 백조: "swan", 복어: "pufferfish", 소라게: "hermitcrab", 거북: "turtle", 조개: "clam", 물개: "furseal", 돌고래: "dolphin", 혹등고래: "humpback", 개구리: "frog", 문어: "octopus", 해파리: "jellyfish", 가오리: "ray", 불가사리: "starfish" };
const ROLES = { 공감: "empathy", "기저 생각": "root", "관점 전환": "perspective", "해석 보충": "reading", "웰니스 제안·질문": "suggestion" };
const charKey = (label) => { const name = Object.keys(CHARS).sort((a, b) => b.length - a.length).find((n) => label.startsWith(n)); return name ? CHARS[name] : null; };

const posts = parseCsv(readFileSync(postsCsv, "utf8"));
const comments = parseCsv(readFileSync(commentsCsv, "utf8"));
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });

function endOfKstDay(now = new Date()) {
  const k = new Date(now.getTime() + 9 * 3600_000);
  return new Date(Date.UTC(k.getUTCFullYear(), k.getUTCMonth(), k.getUTCDate() + 1) - 9 * 3600_000).toISOString();
}

if (examples) {
  const rows = comments.map((c) => {
    const p = posts.find((x) => x["글 번호"] === c["글 번호"]);
    return { kind: "good", head: HEADS[p?.["말머리"]] ?? null, topic: TOPICS[p?.["고민 주제"]] ?? null, post_summary: p?.["제목"] ?? null, role: ROLES[c["역할"]] ?? null, body: c["본문"], note: [c["편"], c["갈래 코드(DB만)"]].filter(Boolean).join(" · ") || null, source: "seed" };
  });
  console.log(`예시 댓글 ${rows.length}개`, rows.slice(0, 3));
  if (apply) {
    const { error } = await db.from("community_comment_examples").insert(rows);
    console.log(error ? `실패: ${error.message}` : "등록했어요.");
  }
  process.exit(0);
}

const p = posts.find((x) => x["글 번호"] === String(postNo));
if (!p) { console.error("--post 번호를 확인해 주세요(1~5)."); process.exit(1); }
const head = HEADS[p["말머리"]], topic = TOPICS[p["고민 주제"]], author = charKey(p["글쓴이 캐릭터"]);
const cs = comments.filter((c) => c["글 번호"] === String(postNo)).sort((a, b) => Number(a["댓글 순서"]) - Number(b["댓글 순서"]));
if (!head || !topic || !author) { console.error("말머리·주제·캐릭터를 읽지 못했어요:", p["말머리"], p["고민 주제"], p["글쓴이 캐릭터"]); process.exit(1); }
console.log({ 제목: p["제목"], head, topic, worry_code: p["세부 고민 코드"], 글쓴이: author, 댓글: cs.map((c) => `${charKey(c["캐릭터"])} · ${c["본문"]}`), 고정: pin });
if (!apply) { console.log("확인만 했어요. 올리려면 --apply"); process.exit(0); }

const { data: post, error } = await db.from("community_posts").insert({
  head, topic, title: p["제목"], body: p["본문"], tags: [], author_id: null, author_kind: "staff", status: "public",
  worry_code: p["세부 고민 코드"] || null, pinned_until: pin ? endOfKstDay() : null,
}).select("id, n").single();
if (error) { console.error("글 저장 실패:", error.message); process.exit(1); }
const { error: ae } = await db.from("community_aliases").insert({ post_id: post.id, user_id: null, actor_kind: "staff", character_key: author, dup_no: 1, star: "", is_author: true });
if (ae) console.error("글쓴이 캐릭터 저장 실패:", ae.message);
for (const c of cs) {
  const key = charKey(c["캐릭터"]);
  const { data: al, error: e1 } = await db.from("community_aliases").insert({ post_id: post.id, user_id: null, actor_kind: "staff", character_key: key, dup_no: 1, star: "" }).select("id").single();
  if (e1) { console.error("댓글 캐릭터 저장 실패:", e1.message); continue; }
  const { error: e2 } = await db.from("community_comments").insert({ post_id: post.id, alias_id: al.id, author_id: null, author_kind: "staff", body: c["본문"] });
  if (e2) console.error("댓글 저장 실패:", e2.message);
}
await db.from("community_posts").update({ comment_count: cs.length }).eq("id", post.id);
console.log(`올렸어요: /community/${post.n}`);
