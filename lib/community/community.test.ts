// 쏠마을 순수 규칙 시험 — 기존 방식대로 node --test 로 돈다(package.json test 목록에 lib/community/*.test.ts 추가).
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { CHARACTERS, aliasLabel, decideStar } from "./characters.ts";
import { pickAlias } from "./alias.ts";
import { TOPICS, topicForCode } from "./topics.ts";
import { bannedWordsMessage, displayLikes, findBannedWords, screenText, statusAfterReport, initialStatus, looksLikeAccount, parsePostInput, normalizeTags, periodRange, isBanned, endOfKstDay, crownReached, crownTime } from "./rules.ts";
import { aiCommentPublishAt, cleanAiComment, planRoles } from "./aiRules.ts";
import { hasExif, sniffImage } from "./imageSniff.ts";
import { alertChannels, alertText } from "./alerts.ts";
import { listHref } from "../../components/community/links.ts";

describe("캐릭터", () => {
  test("20개, 이름·이모지·키가 모두 다름", () => {
    assert.equal(CHARACTERS.length, 20);
    assert.equal(new Set(CHARACTERS.map((c) => c.key)).size, 20);
    assert.equal(new Set(CHARACTERS.map((c) => c.name)).size, 20);
    assert.equal(new Set(CHARACTERS.map((c) => c.emoji)).size, 20);
  });
  test("표시는 이름+이모지(+번호)(+별)", () => {
    assert.equal(aliasLabel({ characterKey: "otter", dupNo: 1, star: "" }), "수달🦦");
    assert.equal(aliasLabel({ characterKey: "otter", dupNo: 1, star: "pro" }), "수달🦦✨");
    assert.equal(aliasLabel({ characterKey: "otter", dupNo: 2, star: "" }), "수달🦦2");
    assert.equal(aliasLabel({ characterKey: "pufferfish", dupNo: 1, star: "staff" }), "복어🐡"); // 대표님 12-02: 운영진 표시 없앰(예전 행도 안 보임)
    assert.equal(aliasLabel({ characterKey: "furseal", dupNo: 1, star: "paid" }), "물개👏💫");
  });
  test("별은 하나만: 🌟 운영진·AI > ✨ > 💫, 운영진은 ✨ 안 받음", () => {
    assert.equal(decideStar({ actor: "staff", isPro: true, hasPaidTest: true }), "");
    assert.equal(decideStar({ actor: "ai", isPro: false, hasPaidTest: false }), "");
    assert.equal(decideStar({ actor: "member", isPro: true, hasPaidTest: true }), "pro");
    assert.equal(decideStar({ actor: "member", isPro: false, hasPaidTest: true }), "paid");
    assert.equal(decideStar({ actor: "member", isPro: false, hasPaidTest: false }), "");
  });
});

describe("글마다 캐릭터 뽑기", () => {
  test("한 글 안에서 20명까지 겹치지 않음", () => {
    const used: { characterKey: string; dupNo: number }[] = [];
    for (let i = 0; i < 20; i++) used.push(pickAlias(used));
    assert.equal(new Set(used.map((u) => u.characterKey)).size, 20);
    assert.ok(used.every((u) => u.dupNo === 1));
  });
  test("21번째부터는 번호 2, 41번째부터는 3", () => {
    const used: { characterKey: string; dupNo: number }[] = [];
    for (let i = 0; i < 41; i++) used.push(pickAlias(used));
    assert.equal(used.slice(20, 40).every((u) => u.dupNo === 2), true);
    assert.equal(new Set(used.slice(20, 40).map((u) => u.characterKey)).size, 20);
    assert.equal(used[40].dupNo, 3);
  });
});

describe("고민 주제", () => {
  test("14개, 세부 고민 코드 앞부분으로 찾기", () => {
    assert.equal(TOPICS.length, 14);
    assert.equal(topicForCode("RL-03"), "dating");
    assert.equal(topicForCode("ML-INLAW-2"), "marriage");
    assert.equal(topicForCode("EX2-01"), "job-exam");
    assert.equal(topicForCode("ZZ-1"), null);
    assert.equal(topicForCode(null), null);
  });
});

describe("따봉·신고·걸러내기", () => {
  test("따봉 표시: 조절 합침, 캡처 모드는 실제 수만, 음수 안 보임", () => {
    assert.equal(displayLikes({ real: 3, adjust: 9, captureMode: false }), 12);
    assert.equal(displayLikes({ real: 3, adjust: 9, captureMode: true }), 3);
    assert.equal(displayLikes({ real: 1, adjust: -5, captureMode: false }), 0);
  });
  test("신고: 불법촬영물·개인정보는 1회 보류, 나머지는 3회 숨김", () => {
    assert.deepEqual(statusAfterReport({ current: "public", reason: "illegal_media", reportCount: 1 }), { status: "held", notify: true });
    assert.deepEqual(statusAfterReport({ current: "public", reason: "privacy", reportCount: 1 }), { status: "held", notify: true });
    assert.deepEqual(statusAfterReport({ current: "public", reason: "abuse", reportCount: 2 }), { status: "public", notify: false });
    assert.deepEqual(statusAfterReport({ current: "public", reason: "abuse", reportCount: 3 }), { status: "hidden", notify: true });
    assert.deepEqual(statusAfterReport({ current: "hidden", reason: "spam", reportCount: 9 }), { status: "hidden", notify: false });
  });
  test("전화번호·계좌는 높음 → 보류, 날짜·시간은 안 걸림", () => {
    const lv = (t: string) => initialStatus(screenText(t).map((h) => h.level));
    assert.equal(lv("연락 주세요 010-1234-5678"), "held");
    assert.equal(lv("입금 110-123-456789"), "held");
    assert.equal(lv("이건 바보같은 말"), "public");
    assert.deepEqual(screenText("오늘 새벽 기상 3일째"), []);
    assert.deepEqual(screenText("2026-11-30에 면접 봤어"), []);
    assert.deepEqual(screenText("10:30-11:30 회의"), []);
    assert.equal(looksLikeAccount("1002-123-456789"), true);
    assert.equal(looksLikeAccount("2026-12-01"), false);
  });
});

describe("금지어(대표님 12-02: 걸리면 못 올림, 걸린 낱말을 알려 줌)", () => {
  const W = ["씨발", "병신", "ㅅㅂ", "Sex"];
  test("띄어쓰기·특수문자·대소문자를 빼고 비교", () => {
    assert.deepEqual(findBannedWords("아 씨 발 진짜", W), ["씨발"]);
    assert.deepEqual(findBannedWords("씨.발", W), ["씨발"]);
    assert.deepEqual(findBannedWords("씨_발!! 병-신", W), ["씨발", "병신"]);
    assert.deepEqual(findBannedWords("ㅅ ㅂ", W), ["ㅅㅂ"]);
    assert.deepEqual(findBannedWords("s e x", W), ["Sex"]);
  });
  test("금지어가 없으면 빈 목록, 빈 낱말은 무시", () => {
    assert.deepEqual(findBannedWords("오늘 회사에서 힘들었어요", W), []);
    assert.deepEqual(findBannedWords("아무 말", ["", "  ", "."]), []);
    assert.deepEqual(findBannedWords("씨발 씨발", W), ["씨발"]);
  });
  test("거절 문구에 걸린 낱말", () => {
    assert.equal(bannedWordsMessage(["씨발", "병신"]), "금지어(‘씨발’, ‘병신’)가 있어서 올리실 수 없어요. 고쳐서 다시 올려 주세요.");
  });
});

describe("글 입력", () => {
  test("#오늘의쏠톡은 고르는 소주제가 아님(누구도 못 고름)", () => {
    const base = { head: "today", topic: "work", title: "제목", body: "본문" };
    assert.equal(parsePostInput(base, { staff: false }).ok, false);
    assert.equal(parsePostInput(base, { staff: true }).ok, false);
    assert.equal(parsePostInput({ ...base, head: "saju" }, { staff: false }).ok, true);
  });
  test("#오늘의쏠톡 등극: 따봉 11개 이상 그리고 댓글 11개 이상, 둘 다 채운 시각", () => {
    assert.equal(crownReached({ likes: 11, comments: 11 }), true);
    assert.equal(crownReached({ likes: 30, comments: 10 }), false);
    assert.equal(crownReached({ likes: 5, comments: 40 }), false);
    const cs = Array.from({ length: 12 }, (_, i) => new Date(Date.UTC(2026, 11, 2, 0, i * 10)).toISOString());
    assert.equal(crownTime([["2026-12-02T00:05:00Z", 22]], cs), cs[10]); // 따봉은 먼저, 11번째 댓글 때 등극
    assert.equal(crownTime([["2026-12-02T03:00:00Z", 22]], cs), "2026-12-02T03:00:00.000Z"); // 댓글이 먼저면 따봉이 찬 때
    assert.equal(crownTime([["2026-12-02T00:05:00Z", 10]], cs), null); // 따봉 10개는 부족
    assert.equal(crownTime([["2026-12-02T00:05:00Z", 22]], cs.slice(0, 10)), null); // 댓글 10개는 부족
  });
  test("제목 50자·주제 확인·태그 정리", () => {
    assert.equal(parsePostInput({ head: "tarot", topic: "work", title: "가".repeat(51), body: "x" }, { staff: false }).ok, false);
    assert.equal(parsePostInput({ head: "tarot", topic: "nope", title: "a", body: "x" }, { staff: false }).ok, false);
    assert.deepEqual(normalizeTags(["#이직", "이직", " 타 이밍 ", "", 3]), ["이직", "타이밍"]);
    assert.equal(normalizeTags(Array.from({ length: 15 }, (_, i) => `t${i}`)).length, 10);
  });
  test("기간 필터(KST)와 글쓰기 제한", () => {
    const now = new Date("2026-11-30T15:30:00Z"); // KST 12-01 00:30
    assert.equal(periodRange({ range: "today" }, now).from, "2026-11-30T15:00:00.000Z");
    assert.equal(periodRange({ range: "custom", from: "2026-11-01", to: "2026-11-02" }, now).to, "2026-11-02T15:00:00.000Z");
    assert.equal(isBanned({ until_at: null }, now), true);
    assert.equal(isBanned({ until_at: "2026-11-01T00:00:00Z" }, now), false);
    assert.equal(endOfKstDay(now), "2026-12-01T15:00:00.000Z");
  });
});

describe("AI 댓글 규칙", () => {
  const base = { head: "tarot", topic: "work", bodyLength: 300, safetyFlag: null, categories: [] as never[], hasReadingMaterial: true };
  test("위기·혐오·식사체중이면 달지 않음", () => {
    assert.equal(planRoles({ ...base, safetyFlag: "crisis" }).skip, true);
    assert.equal(planRoles({ ...base, categories: ["hate"] }).skip, true);
    assert.equal(planRoles({ ...base, categories: ["diet"] }).skip, true);
  });
  test("돈 고민은 공감만, 전문 조언성은 공감+제안, 긴 글은 5개까지", () => {
    assert.deepEqual(planRoles({ ...base, topic: "money-home" }), { skip: false, roles: ["empathy"] });
    assert.deepEqual(planRoles({ ...base, categories: ["expert"] }), { skip: false, roles: ["empathy", "suggestion"] });
    assert.deepEqual(planRoles(base), { skip: false, roles: ["empathy", "root", "perspective", "reading", "suggestion"] });
    assert.deepEqual(planRoles({ ...base, head: "dopamine", bodyLength: 50 }), { skip: false, roles: ["empathy", "root", "perspective"] });
  });
  test("지어낸 숫자·경험담·광고·진단·결정 지시는 버림", () => {
    assert.equal(cleanAiComment("나도 3번 그랬어"), null);
    assert.equal(cleanAiComment("나도 작년에 똑같은 일 겪었어"), null);
    assert.equal(cleanAiComment("카드 뽑기는 무료야"), null);
    assert.equal(cleanAiComment("이 정도면 우울증인 것 같아"), null);
    assert.equal(cleanAiComment("그냥 퇴사해."), null);
    assert.equal(cleanAiComment("忙한 하루였겠다"), null);
    assert.equal(cleanAiComment("'결정을 미루며' 이 말이 찔리는 듯"), "'결정을 미루며' 이 말이 찔리는 듯");
    assert.equal(cleanAiComment("\"공감돼\""), "공감돼");
    assert.equal(cleanAiComment("싫다고 하면 사이 틀어질까 봐 참고 맞추는 거지 뭐"), "싫다고 하면 사이 틀어질까 봐 참고 맞추는 거지 뭐");
  });
});

describe("사진 확인", () => {
  test("형식 알아보기와 EXIF 남음 확인", () => {
    const jpegClean = new Uint8Array([0xff, 0xd8, 0xff, 0xdb, 0x00, 0x04, 0x00, 0x00, 0xff, 0xda]);
    const exif = [0x45, 0x78, 0x69, 0x66];
    const jpegExif = new Uint8Array([0xff, 0xd8, 0xff, 0xe1, 0x00, 0x08, ...exif, 0x00, 0x00, 0xff, 0xda]);
    assert.equal(sniffImage(jpegClean), "jpeg");
    assert.equal(hasExif(jpegClean, "jpeg"), false);
    assert.equal(hasExif(jpegExif, "jpeg"), true);
    assert.equal(sniffImage(new Uint8Array([0x47, 0x49, 0x46, 0x38])), null);
  });
});

describe("알림", () => {
  test("높음·위기는 슬랙+메일, 중간은 슬랙, 낮음은 하루 요약", () => {
    assert.deepEqual(alertChannels("crisis", "crisis"), { slack: true, email: true });
    assert.deepEqual(alertChannels("mid", "hate"), { slack: true, email: false });
    assert.deepEqual(alertChannels("low", "report"), { slack: false, email: false });
  });
  test("알림 문구에는 회원 정보·본문이 없다", () => {
    const t = alertText({ level: "high", category: "privacy", targetKind: "post", status: "held", link: "https://x/admin" });
    assert.match(t, /개인정보/);
    assert.doesNotMatch(t, /@|user|IP/);
  });
});

describe("목록 주소", () => {
  test("분류를 바꾸면 1쪽부터, 기본값은 주소에서 뺌", () => {
    assert.equal(listHref({ head: "tarot", page: 3, size: 10 }, { topic: "work" }), "/community?head=tarot&topic=work");
    assert.equal(listHref({ head: null, page: 1, size: 15 }, { page: 2 }), "/community?size=15&page=2");
  });
});

describe("AI 댓글 시간차", () => {
  test("처음 두 개는 바로, 그다음은 앞 댓글보다 5~20분 뒤", () => {
    const now = 1_000_000_000_000;
    assert.equal(aiCommentPublishAt({ existing: 0, latestMs: null, nowMs: now }), now);
    assert.equal(aiCommentPublishAt({ existing: 1, latestMs: now, nowMs: now }), now);
    assert.equal(aiCommentPublishAt({ existing: 2, latestMs: now, nowMs: now, rand: () => 0 }), now + 5 * 60_000);
    assert.equal(aiCommentPublishAt({ existing: 3, latestMs: now + 5 * 60_000, nowMs: now, rand: () => 1 }), now + 25 * 60_000);
  });
  test("앞 댓글이 이미 지난 시각이면 지금부터 셈", () => {
    const now = 1_000_000_000_000;
    assert.equal(aiCommentPublishAt({ existing: 2, latestMs: now - 3_600_000, nowMs: now, rand: () => 0 }), now + 5 * 60_000);
  });
});

describe("구조화 데이터", async () => {
  const { forumJsonLd, postJsonLd, ldString } = await import("./jsonLd.ts");
  test("게시판은 쏘웰라 AI의 커뮤니티, 글은 DiscussionForumPosting(회원 정보 없음)", () => {
    const f = forumJsonLd({ description: "설명" });
    assert.equal(f.about.name, "쏘웰라 AI");
    const p = postJsonLd({ n: 3, title: "제목", body: "본문", createdAt: "2026-12-02T00:00:00Z", authorLabel: "수달🦦", likes: 2, images: [], comments: [{ label: "물개👏🌟", body: "응원해", createdAt: "2026-12-02T01:00:00Z" }] });
    assert.equal(p["@type"], "DiscussionForumPosting");
    assert.equal(p.url, "https://app.ssolwellnesshouse.com/community/3");
    assert.equal(p.comment.length, 1);
    assert.equal(p.interactionStatistic[1].userInteractionCount, 1);
    assert.doesNotMatch(ldString({ x: "</script>" }), /<\/script>/);
  });
});
