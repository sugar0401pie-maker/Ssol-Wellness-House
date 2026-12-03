// 쏠마을 익명 캐릭터 20개 — 기획서 v1.1.19 4.3.1 그대로. 표시는 "이름 + 이모지"(수달🦦).
// 누구에게나 배정(운영진 전용 없음). 회원은 고를 수 없고 글마다 랜덤.
// DB에는 key만 저장하므로 이름·이모지를 바꿔도 지난 글이 함께 바뀐다(의도된 동작).

export type CharacterKey =
  | "otter" | "seaotter" | "seal" | "beaver"
  | "mandarinduck" | "penguin" | "heron" | "swan"
  | "pufferfish" | "hermitcrab" | "turtle" | "clam"
  | "furseal" | "dolphin" | "humpback" | "frog"
  | "octopus" | "jellyfish" | "ray" | "starfish";

export type Character = { key: CharacterKey; name: string; emoji: string; family: string; style: string };

export const CHARACTERS: readonly Character[] = [
  { key: "otter",        name: "수달",     emoji: "🦦", family: "기대기",   style: "다가가기" },
  { key: "seaotter",     name: "해달",     emoji: "🌊", family: "기대기",   style: "맞춰주기" },
  { key: "seal",         name: "물범",     emoji: "🦭", family: "기대기",   style: "거리두기" },
  { key: "beaver",       name: "비버",     emoji: "🦫", family: "기대기",   style: "조율하기" },
  { key: "mandarinduck", name: "원앙",     emoji: "🦆", family: "믿기",     style: "다가가기" },
  { key: "penguin",      name: "펭귄",     emoji: "🐧", family: "믿기",     style: "맞춰주기" },
  { key: "heron",        name: "왜가리",   emoji: "🪶", family: "믿기",     style: "거리두기" },
  { key: "swan",         name: "백조",     emoji: "🦢", family: "믿기",     style: "조율하기" },
  { key: "pufferfish",   name: "복어",     emoji: "🐡", family: "선 지키기", style: "다가가기" },
  { key: "hermitcrab",   name: "소라게",   emoji: "🐚", family: "선 지키기", style: "맞춰주기" },
  { key: "turtle",       name: "거북",     emoji: "🐢", family: "선 지키기", style: "거리두기" },
  { key: "clam",         name: "조개",     emoji: "🦪", family: "선 지키기", style: "조율하기" },
  { key: "furseal",      name: "물개",     emoji: "👏", family: "말하기",   style: "다가가기" },
  { key: "dolphin",      name: "돌고래",   emoji: "🐬", family: "말하기",   style: "맞춰주기" },
  { key: "humpback",     name: "혹등고래", emoji: "🐋", family: "말하기",   style: "거리두기" },
  { key: "frog",         name: "개구리",   emoji: "🐸", family: "말하기",   style: "조율하기" },
  { key: "octopus",      name: "문어",     emoji: "🐙", family: "회복하기", style: "다가가기" },
  { key: "jellyfish",    name: "해파리",   emoji: "🪼", family: "회복하기", style: "맞춰주기" },
  { key: "ray",          name: "가오리",   emoji: "🐟", family: "회복하기", style: "거리두기" },
  { key: "starfish",     name: "불가사리", emoji: "⭐", family: "회복하기", style: "조율하기" },
] as const;

const BY_KEY = new Map(CHARACTERS.map((c) => [c.key, c]));
export const characterByKey = (key: string): Character | undefined => BY_KEY.get(key as CharacterKey);

// 별 표시: 하나만, 우선순위 ✨ 프로 > 💫 테스트 결제. 운영진은 ✨를 받지 않음.
// 대표님 2026-12-02(법률 검토 받음): 운영진 표시(🌟)는 없앤다 — 운영진·쏘웰라 AI 글·댓글에 아무 표시도 붙이지 않고, 약관에서도 뺌.
// 예전에 "staff"로 저장된 캐릭터도 화면에는 표시가 나오지 않게 STAR_EMOJI.staff를 빈 글자로 둔다.
export type Star = "" | "staff" | "pro" | "paid";
export const STAR_EMOJI: Record<Star, string> = { "": "", staff: "", pro: "✨", paid: "💫" };

export function decideStar(p: { actor: "member" | "staff" | "ai"; isPro: boolean; hasPaidTest: boolean }): Star {
  if (p.actor === "ai" || p.actor === "staff") return "";
  if (p.isPro) return "pro";
  if (p.hasPaidTest) return "paid";
  return "";
}

// 화면 표시 문자열: 수달🦦 / 수달🦦✨ / 수달🦦2 (20명 넘을 때) / 물개👏💫
export function aliasLabel(a: { characterKey: string; dupNo: number; star: Star }): string {
  const c = characterByKey(a.characterKey);
  if (!c) return "익명";
  return `${c.name}${c.emoji}${a.dupNo > 1 ? a.dupNo : ""}${STAR_EMOJI[a.star]}`;
}
