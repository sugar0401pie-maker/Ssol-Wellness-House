// 쏠마을 첫 게시글 묶음 넣기(대표님 2026-12-02, 양식 "첫 게시글 넣기 양식(공지 3·오늘의쏠톡)" v3.1).
// 엑셀은 저장소 밖에 둔다. 먼저 엑셀을 JSON으로 바꾼 파일({posts, comments})과 사진 폴더(메타데이터를 지운 JPEG)를 넘긴다.
//   node --env-file=.env.local scripts/community_import_xlsx.mjs <seed.json> <사진 폴더> [--apply]   ← 기본은 확인만
//   node --env-file=.env.local scripts/community_import_xlsx.mjs <seed.json> --tags [--apply]          ← 태그 없는 묶음 글에 AI 태그 붙이기
// 규칙
// - 게시일시는 한국 시각. 지난 시각의 글·댓글은 그 시각 그대로 보이고, 앞으로의 시각은 그때부터 보인다(예약).
// - 글 번호(n)는 엑셀 "글 번호"와 같게 넣는다(표가 비어 있을 때만 번호를 1부터 다시 시작).
// - 공지(구분=공지)는 is_notice — 목록 맨 위에 늘 고정, 글쓴이는 "쏠마을 운영진".
// - 운영진 글·댓글에도 별 표시(🌟)는 붙이지 않는다(양식 안내). 글쓴이 댓글 앞 "ㅈ. "은 글쓴이 표시가 있으니 뺀다.
// - 따봉 조정은 운영 조절 기록으로 넣는다. 시각은 "오늘의쏠톡 등극 시각"이 있으면 그 시각, 없으면 글 시각(그때부터 보임).
// - #오늘의쏠톡 등극 시각은 rules.ts crownTime과 같은 규칙(따봉 11개 이상 그리고 댓글 11개 이상)으로 계산해 둔다.
// - 후기 글 본문의 〔… 글 링크〕 자리는 "전글 글 번호" 글의 주소로 바꾼다.
// - 같은 묶음을 다시 돌려도 seed_ref(내부 ID)로 이미 넣은 글·댓글은 건너뛴다.
import { readFileSync, existsSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";

const [jsonPath, second, ...rest] = process.argv.slice(2);
const args = [second, ...rest];
const apply = args.includes("--apply");
const tagsMode = args.includes("--tags");
const photoDir = tagsMode ? null : second;
if (!jsonPath || (!tagsMode && !photoDir)) {
  console.error("사용법: node --env-file=.env.local scripts/community_import_xlsx.mjs <seed.json> <사진 폴더> [--apply]  |  <seed.json> --tags [--apply]");
  process.exit(1);
}
const { posts, comments } = JSON.parse(readFileSync(jsonPath, "utf8"));
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const SITE = "https://app.ssolwellnesshouse.com";
const BUCKET = "community-images";
const SEED_ADMIN = "00000000-0000-0000-0000-000000000000"; // 운영 조절 기록의 관리자 칸(묶음 넣기)

const HEADS = { "#사주": "saju", "#별자리": "astro", "#타로": "tarot", "#도파민": "dopamine", "#작심삼일챌린지": "challenge", "#갓생": "godsaeng" };
const TOPICS = { "#연애": "love", "#결혼": "marriage", "#직장": "work", "#취업·시험": "job-exam", "#진로·꿈": "career", "#사업·부업": "business", "#돈·집": "money-home", "#인간관계": "people", "#가족": "family", "#나·마음": "me", "#앞날·운": "future", "#일상": "daily" };
// topics.ts의 세부 고민 코드 앞부분 → 연애 세 갈래(#연애는 안에서 셋으로 저장)
const LOVE_BY_CODE = { CR: "love-start", LV: "love-start", RL: "dating", EX: "breakup" };
const CHARS = { 수달: "otter", 해달: "seaotter", 물범: "seal", 비버: "beaver", 원앙: "mandarinduck", 펭귄: "penguin", 왜가리: "heron", 백조: "swan", 복어: "pufferfish", 소라게: "hermitcrab", 거북: "turtle", 조개: "clam", 물개: "furseal", 돌고래: "dolphin", 혹등고래: "humpback", 개구리: "frog", 문어: "octopus", 해파리: "jellyfish", 가오리: "ray", 불가사리: "starfish" };
const charKey = (label) => { const name = Object.keys(CHARS).sort((a, b) => b.length - a.length).find((n) => (label ?? "").startsWith(n)); return name ? CHARS[name] : null; };
const ALL_CHARS = Object.values(CHARS);

// "2026-12-02 09:00"(한국 시각) → ISO
const kst = (s) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?/.exec(s ?? "");
  if (!m) throw new Error(`게시일시 형식이 이상해요: ${s}`);
  return new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4] - 9, +m[5], +(m[6] ?? 0))).toISOString();
};
const CROWN_LIKES = 11, CROWN_COMMENTS = 11; // rules.ts와 같게(대표님 12-02: 따봉 11개 이상 그리고 댓글 11개 이상)
function crownTime(likeEvents, commentTimes) {
  const t = (x) => new Date(x).getTime();
  let byLikes = null, sum = 0;
  for (const [at, d] of [...likeEvents].sort((a, b) => t(a[0]) - t(b[0]))) { sum += d; if (sum >= CROWN_LIKES) { byLikes = t(at); break; } }
  const cs = commentTimes.map(t).sort((a, b) => a - b);
  const byComments = cs.length >= CROWN_COMMENTS ? cs[CROWN_COMMENTS - 1] : null;
  return byLikes === null || byComments === null ? null : new Date(Math.max(byLikes, byComments)).toISOString();
}

// ───── 태그 붙이기(--tags) ─────
if (tagsMode) {
  const { default: OpenAI } = await import("openai");
  const client = new OpenAI({ timeout: 30000, maxRetries: 1 });
  const MODEL = process.env.COMMUNITY_MODEL || process.env.CHAT_MODEL || "gpt-5.6-luna";
  const refs = posts.filter((p) => p.kind !== "공지").map((p) => p.iid);
  const { data: rows } = await db.from("community_posts").select("id, n, title, body, tags, seed_ref").in("seed_ref", refs);
  const todo = (rows ?? []).filter((r) => !r.tags?.length);
  console.log(`태그 없는 묶음 글 ${todo.length}개${apply ? "" : " (확인만 — --apply로 실제 실행)"}`);
  if (!apply) process.exit(0);
  const system = `너는 익명 커뮤니티 "쏠마을"의 글 정리 도우미야. 글의 세부 고민을 나타내는 짧은 한국어 낱말 태그를 최대 6개 골라 JSON으로 돌려줘. #은 붙이지 마. 이름·연락처 같은 개인정보, 맞춤법이 틀린 말은 태그로 만들지 마. 형식: {"tags":["..."]}`;
  for (const r of todo) {
    try {
      const res = await client.responses.create({ model: MODEL, instructions: system, input: `JSON으로만 답해.\n제목: ${r.title}\n본문:\n${r.body}`.slice(0, 4000), text: { format: { type: "json_object" } }, reasoning: { effort: "low" }, max_output_tokens: 600 });
      const tags = [...new Set((JSON.parse(res.output_text || "{}").tags ?? []).map((x) => String(x).replace(/^#/, "").replace(/\s+/g, "").slice(0, 20)).filter(Boolean))].slice(0, 6);
      await db.from("ai_usage_log").insert({ route: "background", feature: "community_seed_tags", model: MODEL, input_tokens: res.usage?.input_tokens ?? 0, output_tokens: res.usage?.output_tokens ?? 0, cached_input_tokens: res.usage?.input_tokens_details?.cached_tokens ?? 0 });
      await db.from("community_posts").update({ tags }).eq("id", r.id);
      console.log(r.n, tags.join(", "));
    } catch (e) { console.error(r.n, "태그 실패:", e.message); }
  }
  process.exit(0);
}

// ───── 확인 ─────
const problems = [];
const byNo = new Map(posts.map((p) => [Number(p.no), p]));
for (const p of posts) {
  if (p.kind !== "공지" && !TOPICS[p.topic]) problems.push(`글 ${p.no}: 말머리 "${p.topic}"`);
  if (p.head && !HEADS[p.head]) problems.push(`글 ${p.no}: 소주제 "${p.head}"`);
  if (p.kind !== "공지" && !charKey(p.char)) problems.push(`글 ${p.no}: 캐릭터 "${p.char}"`);
  if ([...(p.title ?? "")].length > 50) problems.push(`글 ${p.no}: 제목 50자 넘음`);
  if ([...(p.body ?? "")].length > 5000) problems.push(`글 ${p.no}: 본문 5,000자 넘음`);
  if (p.photo) for (const f of p.photo.split(",").map((x) => x.trim())) if (!existsSync(`${photoDir}/${f.replace(/\.[^.]+$/, "")}.jpg`)) problems.push(`글 ${p.no}: 사진 ${f} 없음`);
  if (p.prev && !byNo.has(Number(p.prev))) problems.push(`글 ${p.no}: 전글 ${p.prev} 없음`);
  kst(p.at);
}
for (const c of comments) {
  if (!byNo.has(Number(c.no))) problems.push(`댓글 ${c.no}-${c.ord}: 글 없음`);
  if (c.author !== "예" && !charKey(c.char)) problems.push(`댓글 ${c.no}-${c.ord}: 캐릭터 "${c.char}"`);
  if ([...(c.body ?? "")].length > 1000) problems.push(`댓글 ${c.no}-${c.ord}: 1,000자 넘음`);
  if (c.parent && !comments.some((x) => x.no === c.no && x.ord === c.parent)) problems.push(`댓글 ${c.no}-${c.ord}: 상위 댓글 ${c.parent} 없음`);
  if (c.at) kst(c.at);
}
if (problems.length) { console.error("고칠 곳:\n" + problems.join("\n")); process.exit(1); }

const now = Date.now();
const posted = posts.filter((p) => new Date(kst(p.at)).getTime() <= now).length;
console.log(`글 ${posts.length}개(지금 보임 ${posted} · 예약 ${posts.length - posted}), 댓글 ${comments.length}개, 사진 ${posts.filter((p) => p.photo).length}장`);
if (!apply) { console.log("확인만 했어요. 실제로 넣으려면 --apply"); process.exit(0); }

// 표가 비어 있으면 글 번호를 1부터(엑셀 글 번호 = 화면 번호)
const { count: existing } = await db.from("community_posts").select("id", { count: "exact", head: true });
if (!existing) console.log("표가 비어 있어요 — 번호를 1부터 넣어요(순서 확인 필요 시 DB에서 시퀀스를 1로).");

for (const p of [...posts].sort((a, b) => Number(a.no) - Number(b.no))) {
  const { data: dup } = await db.from("community_posts").select("id, n").eq("seed_ref", p.iid).maybeSingle();
  if (dup) { console.log(`글 ${p.no} 이미 있음(n=${dup.n}) — 건너뜀`); continue; }
  const at = kst(p.at);
  const notice = p.kind === "공지";
  let topic = notice ? null : TOPICS[p.topic];
  if (topic === "love") topic = LOVE_BY_CODE[(p.code ?? "").split("-")[0].toUpperCase()] ?? "dating";
  let body = (p.body ?? "").replace(/\r\n/g, "\n");
  if (p.prev) {
    const { data: prev } = await db.from("community_posts").select("n").eq("seed_ref", byNo.get(Number(p.prev)).iid).maybeSingle();
    if (!prev) throw new Error(`글 ${p.no}: 전글이 아직 없어요`);
    body = body.replace(/〔[^〕]*글 링크〕/, `${SITE}/community/${prev.n}`);
  }
  const myComments = comments.filter((c) => c.no === p.no);
  const commentTimes = myComments.map((c) => (c.at ? kst(c.at) : at));
  const adj = Math.trunc(Number(p.adj ?? 0));
  const adjAt = p.crown ? kst(p.crown) : at;
  const crowned = notice ? null : crownTime(adj > 0 ? [[adjAt, adj]] : [], commentTimes);
  const photos = (p.photo ?? "").split(",").map((x) => x.trim()).filter(Boolean).slice(0, 5);

  const { data: row, error } = await db.from("community_posts").insert({
    head: p.head ? HEADS[p.head] : null, topic, title: p.title.trim(), body: body.trim(), tags: [],
    author_id: null, author_kind: "staff", status: "public", is_notice: notice,
    pinned_until: null, like_adjust: adj, comment_count: myComments.length, image_count: photos.length,
    crowned_at: crowned, worry_code: p.code ?? null, seed_ref: p.iid, ai_checked_at: at,
    created_at: at, updated_at: at,
  }).select("id, n").single();
  if (error) throw new Error(`글 ${p.no}: ${error.message}`);
  if (row.n !== Number(p.no)) console.warn(`  ! 글 ${p.no}의 화면 번호가 ${row.n}이에요`);

  // 글쓴이 캐릭터(공지는 캐릭터 없음)
  const aliasOf = new Map(); // 캐릭터 key → alias id (한 글 안에서 같은 캐릭터 = 같은 사람)
  let authorAlias = null;
  const used = new Set();
  const addAlias = async (key, isAuthor) => {
    let dup = 1;
    while (used.has(`${key}:${dup}`)) dup++;
    used.add(`${key}:${dup}`);
    const { data: al, error: e } = await db.from("community_aliases").insert({ post_id: row.id, user_id: null, actor_kind: "staff", character_key: key, dup_no: dup, star: "", is_author: isAuthor, created_at: at }).select("id").single();
    if (e) throw new Error(`글 ${p.no} 캐릭터: ${e.message}`);
    return al.id;
  };
  if (!notice) authorAlias = await addAlias(charKey(p.char), true);

  // 사진(공개 글이라 공개 보관함으로)
  for (const [i, f] of photos.entries()) {
    const bytes = readFileSync(`${photoDir}/${f.replace(/\.[^.]+$/, "")}.jpg`);
    const path = `seed/${row.id}/${i + 1}.jpg`;
    const up = await db.storage.from(BUCKET).upload(path, bytes, { contentType: "image/jpeg", upsert: true });
    if (up.error) throw new Error(`글 ${p.no} 사진: ${up.error.message}`);
    await db.from("community_images").insert({ post_id: row.id, ord: i + 1, bucket: "public", path, bytes: bytes.length, created_at: at });
  }

  if (adj) await db.from("community_like_adjusts").insert({ target_kind: "post", target_id: row.id, delta: adj, admin_id: SEED_ADMIN, reason: `첫 게시글 묶음 ${p.iid}`, created_at: adjAt });

  // 댓글: 상위 댓글 먼저, 답글은 그 아래(엑셀 순서 = 화면 순서). 답글의 답글도 맨 위 댓글 아래 한 단계로.
  const idByOrd = new Map();
  const ordered = [...myComments].sort((a, b) => (a.parent ? 1 : 0) - (b.parent ? 1 : 0) || Number(a.ord) - Number(b.ord));
  for (const c of ordered) {
    const ref = `${p.iid}:${c.ord}`;
    let aliasId;
    if (c.author === "예") aliasId = authorAlias;
    else {
      const key = charKey(c.char) ?? ALL_CHARS.find((k) => !aliasOf.has(k));
      if (!aliasOf.has(key)) aliasOf.set(key, await addAlias(key, false));
      aliasId = aliasOf.get(key);
    }
    const text = (c.body ?? "").replace(/\r\n/g, "\n").replace(/^ㅈ\.\s*/, "").trim();
    const cAt = c.at ? kst(c.at) : at;
    const { data: cr, error: ce } = await db.from("community_comments").insert({ post_id: row.id, parent_id: c.parent ? idByOrd.get(c.parent) ?? null : null, alias_id: aliasId, author_id: null, author_kind: "staff", body: text, status: "public", seed_ref: ref, created_at: cAt, updated_at: cAt }).select("id").single();
    if (ce) throw new Error(`댓글 ${c.no}-${c.ord}: ${ce.message}`);
    idByOrd.set(c.ord, c.parent ? idByOrd.get(c.parent) ?? cr.id : cr.id);
  }
  console.log(`글 ${p.no} → n=${row.n} ${notice ? "[공지] " : ""}${p.title.slice(0, 24)} · 댓글 ${myComments.length}${photos.length ? ` · 사진 ${photos.length}` : ""}${crowned ? ` · 오늘의쏠톡 ${new Date(new Date(crowned).getTime() + 9 * 3600_000).toISOString().slice(5, 16).replace("T", " ")}` : ""}`);
}
console.log("끝");
