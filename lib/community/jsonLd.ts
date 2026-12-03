// 쏠마을 구조화 데이터(검색엔진용, 대표님 12-02 "쏠마을에도 쏘웰라 AI 관련 정보"). 순수 함수(시험 있음).
// 게시판 = 쏘웰라 AI(SoftwareApplication, @id 앱/#app)의 커뮤니티라는 것을 알리고, 글은 DiscussionForumPosting으로(구글 토론·포럼 결과용).
// 작성자는 캐릭터 이름만(회원 정보 없음). 위기 표현 글·보류 글은 부르는 쪽이 넣지 않는다(noindex).
import { SITE_URL } from "../seo/paths.ts";

const APP_ID = `${SITE_URL}/#app`;
const ORG_ID = "https://www.ssolwellnesshouse.com/#org";
const FORUM_ID = `${SITE_URL}/community#forum`;

export function forumJsonLd(p: { description: string }) {
  return {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    "@id": FORUM_ID,
    name: "쏠마을 일상고민 나눔 커뮤니티", // 화면 큰 제목과 같게(요청문 v1.1 5장, lib/community/copy.ts COMMUNITY_LD_NAME)
    description: p.description,
    url: `${SITE_URL}/community`,
    inLanguage: "ko-KR",
    about: { "@id": APP_ID, "@type": "SoftwareApplication", name: "쏘웰라 AI", alternateName: "Ssowella AI" },
    isPartOf: { "@id": APP_ID },
    publisher: { "@id": ORG_ID },
  };
}

export type PostLd = {
  n: number;
  title: string;
  body: string;
  createdAt: string;
  updatedAt?: string;
  authorLabel: string;
  likes: number;
  images: string[];
  comments: { label: string; body: string; createdAt: string }[];
};

export function postJsonLd(p: PostLd) {
  const url = `${SITE_URL}/community/${p.n}`;
  return {
    "@context": "https://schema.org",
    "@type": "DiscussionForumPosting",
    "@id": url,
    url,
    mainEntityOfPage: url,
    headline: p.title,
    text: p.body.slice(0, 5000),
    datePublished: p.createdAt,
    ...(p.updatedAt ? { dateModified: p.updatedAt } : {}),
    inLanguage: "ko-KR",
    author: { "@type": "Person", name: p.authorLabel || "익명" },
    ...(p.images.length ? { image: p.images } : {}),
    interactionStatistic: [
      { "@type": "InteractionCounter", interactionType: "https://schema.org/LikeAction", userInteractionCount: p.likes },
      { "@type": "InteractionCounter", interactionType: "https://schema.org/CommentAction", userInteractionCount: p.comments.length },
    ],
    comment: p.comments.slice(0, 20).map((c) => ({ "@type": "Comment", text: c.body.slice(0, 1000), datePublished: c.createdAt, author: { "@type": "Person", name: c.label || "익명" } })),
    isPartOf: { "@id": FORUM_ID },
    about: { "@id": APP_ID },
    publisher: { "@id": ORG_ID },
  };
}

// <script> 안에 넣을 문자열("<"가 태그로 읽히지 않게)
export const ldString = (o: unknown): string => JSON.stringify(o).replace(/</g, "\\u003c");
