// 쏠마을 글 한 편의 검색 제목·설명(대표님 2026-12-04, Bing 권고 대응 문구표 v1.1 시트 3).
// 제목 = "{글 제목} | 쏠마을 커뮤니티 - 쏘웰라 AI"
// 설명 = 본문 앞부분(90자 이내) + "— 쏠마을 일상고민 나눔 커뮤니티에서 {주제} 이야기를 익명으로 나눠요."
// 주제는 새로 짐작하지 않고 글에 붙은 분류를 쓴다(대표님: 문구표의 자동 분류가 틀린 글이 많아서).
//   소주제가 사주·별자리·타로면 그것, 아니면 말머리(#연애시작·#연애중·#이별·재회는 "연애"), 둘 다 없으면 "일상".
// 공지는 끝 문장을 "쏠마을 공지를 확인하세요."로.
import { HEADS, LOVE_TOPICS, TOPICS } from "./topics.ts";

export const POST_TITLE_SUFFIX = " | 쏠마을 커뮤니티 - 쏘웰라 AI";
const EXCERPT_MAX = 90;
const CONTENT_HEADS = new Set(["saju", "astro", "tarot"]);
const strip = (label: string) => label.replace(/^#/, "");

export function postSubject(head: string | null, topic: string | null): string {
  if (head && CONTENT_HEADS.has(head)) return strip(HEADS.find((h) => h.key === head)!.label);
  if (topic && (LOVE_TOPICS as readonly string[]).includes(topic)) return "연애";
  const t = TOPICS.find((x) => x.key === topic);
  return t ? strip(t.label) : "일상";
}

export function postExcerpt(body: string, max = EXCERPT_MAX): string {
  const flat = body.replace(/\s+/g, " ").trim();
  if (flat.length <= max) return flat;
  const cut = flat.slice(0, max);
  const sp = cut.lastIndexOf(" ");
  return `${(sp > max * 0.6 ? cut.slice(0, sp) : cut).replace(/[\s,.·…]+$/, "")}…`;
}

export function postMetaTitle(title: string): string {
  return `${title.trim()}${POST_TITLE_SUFFIX}`;
}

export function postMetaDescription(p: { body: string; head: string | null; topic: string | null; notice: boolean }): string {
  const ex = postExcerpt(p.body);
  const tail = p.notice ? "쏠마을 공지를 확인하세요." : `— 쏠마을 일상고민 나눔 커뮤니티에서 ${postSubject(p.head, p.topic)} 이야기를 익명으로 나눠요.`;
  return ex ? `${ex} ${tail}` : tail;
}
