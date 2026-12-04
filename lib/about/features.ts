// 로그인 전에 볼 수 있는 기능 소개(대표님 2026-11-30: "로그인 전에 소개하는 화면 필요", 검색에 잡히게).
// 갓생러모임·풍등·사운드 배스 화면은 로그인 뒤에만 쓰여서(robots로도 막혀 있음) 검색엔진이 무엇인지 읽을 글이 없었다.
// 글은 지금 실제로 동작하는 것만 적었다(CLAUDE.md 2026-11-25~11-27 기록 기준). 화면에 이미 있는 대표님 문구는 그대로 옮기고,
// 나머지 설명 문장은 개발이 쓴 초안이다 — 대표님이 고칠 곳을 알려 주시면 이 파일만 바꾸면 된다.
// 기능이 바뀌면(규칙·리워드·기간) 이 글도 같이 고칠 것.
import { LANTERN_DEFAULT_END, WISH_MAX } from "../lantern/config.ts";
import type { ShareImageKey } from "../seo/paths.ts";

export type FeatureKey = "challenge" | "lantern" | "soundbath";
export type FeatureSection = { title: string; paragraphs?: string[]; bullets?: string[] };
export type FeaturePage = {
  key: FeatureKey;
  path: string; // 로그인 전 소개 주소
  appPath: string; // 로그인 뒤 실제 화면
  share: ShareImageKey;
  name: string;
  title: string; // 검색 제목
  description: string; // 검색 설명
  h1: string;
  tagline: string; // 화면에 이미 있는 대표님 문구
  lead: string;
  sections: FeatureSection[];
  faq: { q: string; a: string }[];
  cta: string;
};

// 풍등 끝나는 날(한국어 날짜). 환경 변수로 기간을 바꾸면 화면 문구도 그 값을 쓰도록 페이지가 lanternPeriod()로 다시 넘긴다.
export const koreanDate = (day: string): string => {
  const [y, m, d] = day.split("-").map(Number);
  return `${y}년 ${m}월 ${d}일`;
};

export function featurePages(lanternEnd: string = LANTERN_DEFAULT_END): FeaturePage[] {
  return [
    {
      key: "challenge",
      path: "/about/challenge",
      appPath: "/challenge",
      share: "growth",
      name: "갓생러모임",
      // 2026-12-04 대표님(Bing 권고 대응 문구표 v1.1) — 세 소개 페이지의 제목·설명
      title: "작심삼일 챌린지 | 3일만 지켜도 갓생러, 쏘웰라 AI 7일권 증정",
      description: "나와의 약속 딱 3일만. 하루 한 번 작은 행동과 한 줄 메모로 3일을 채우면 쏘웰라 AI 7일권을 드려요. 뭘 해야 할지 모르겠다면 내 마음에 맞춘 챌린지를 쏘웰라가 골라 줘요.",
      h1: "갓생러모임 · 작심삼일 챌린지",
      tagline: "갓생러가 별 거 있나요? 나와의 약속 3일만 지켜도 당신은 갓생러~!",
      lead: "갓생러모임은 쏘웰라 AI 안에서 하는 3일짜리 작은 약속이에요. 거창한 계획 대신 오늘 할 수 있는 작은 행동 하나를 정하고, 하루 한 번 한 줄로 남겨요.",
      sections: [
        {
          title: "이렇게 진행돼요",
          bullets: [
            "챌린지를 하나 골라 시작해요.",
            "하루 한 번, 그날의 작은 행동을 해 보고 한 줄 메모를 남겨요. 사진은 있으면 같이 남겨도 돼요.",
            "시작한 날부터 7일 안에 세 번 남기면 완료예요. 하루를 놓쳐도 다시 이어 가면 돼요.",
            "3일째에는 앞에서 해 본 것을 한 걸음 이어 가는 과제가 나와요.",
            "다 채우면 또 새 챌린지를 시작할 수 있어요.",
          ],
        },
        {
          title: "나에게 맞는 챌린지 고르기",
          bullets: [
            "걱정 줄이기 · 미루지 않기 · 기운 챙기기, 세 가지 중에서 고를 수 있어요.",
            "짧은 질문 세 개(가장 중요한 것, 취미, 가장 행복한 주말)에 답하면 쏘웰라 AI가 나에게 맞는 챌린지를 골라 줘요. 마음에 안 들면 다시 섞어 볼 수 있어요.",
            "쏠 타로 하우스 결과에서 받은 챌린지는 그대로 이어서 할 수 있어요.",
          ],
        },
        {
          title: "인증 카드와 리워드",
          paragraphs: [
            "하루를 남길 때마다 '갓생살기 N일차 달성!' 카드가 만들어져서 인스타그램이나 카카오톡으로 나눌 수 있어요. 카드에 넣는 사진은 서버에 올리지 않고 쓰고 있는 기기에만 둬요.",
            "처음으로 3일을 모두 채우면 리워드로 쏘웰라 AI 7일 이용권을 드려요(계정당 한 번).",
          ],
        },
      ],
      faq: [
        { q: "하루에 여러 번 남길 수 있나요?", a: "하루에 한 번만 남길 수 있어요. 3일을 채우는 데는 시작한 날부터 7일의 여유가 있어요." },
        { q: "사진이 꼭 있어야 하나요?", a: "아니요. 한 줄 메모만 있으면 돼요. 사진이 없으면 카드에 바다 친구 그림이 들어가요." },
        { q: "리워드는 언제 받나요?", a: "처음으로 3일을 모두 채운 순간 쏘웰라 AI 7일 이용권이 더해져요. 이미 이용권이 있으면 그 기간이 끝난 뒤로 이어져요." },
      ],
      cta: "가입하고 챌린지 시작하기",
    },
    {
      key: "lantern",
      path: "/about/lantern",
      appPath: "/lantern",
      share: "lantern",
      name: "소원 풍등",
      title: "2027 소원 풍등 날리기 | 새해 다짐을 풍등에 담아요 - 쏘웰라 AI",
      description: `2027년에 꼭 이루고 싶은 소원, 풍등에 담아 날려 보세요. ${koreanDate(lanternEnd)}까지 쏘웰라 AI에서 한 번 날릴 수 있고, 내 소원 그림을 저장하거나 카카오톡으로 친구에게 보낼 수 있어요.`,
      h1: "2027년 소원 풍등 날리기",
      tagline: "2027년을 맞이하는 내 다짐과 소원을 편하게 적어보세요",
      lead: `한 해를 마무리하며 다가오는 해의 다짐과 소원을 풍등에 적어 밤하늘로 날려 보내는 작은 이벤트예요. ${koreanDate(lanternEnd)}까지 열려 있어요.`,
      sections: [
        {
          title: "이렇게 날려요",
          bullets: [
            `풍등 안에 다짐이나 소원을 ${WISH_MAX}자 안으로 적어요.`,
            "'풍등 날리기'를 누르면 풍등이 밤하늘로 천천히 올라가요.",
            "다 날리면 내가 쓴 소원이 담긴 그림이 저장되고, 카카오톡으로 나눌 수도 있어요.",
            "날린 뒤에도 '소원 다시 보기'에서 소원을 고쳐 다시 날릴 수 있어요.",
            "다시 들어오면 내 풍등이 지금 몇 km 높이까지 올라갔는지 보여 줘요.",
          ],
        },
        {
          title: "알아 두세요",
          bullets: [
            "풍등은 이벤트 기간에 한 사람당 한 번 날릴 수 있어요.",
            "내 소원은 다른 사람에게 보이지 않아요.",
          ],
        },
      ],
      faq: [
        { q: "소원을 잘못 썼어요.", a: "이벤트 기간 안에는 '소원 다시 보기'에서 고쳐 다시 날릴 수 있어요." },
        { q: "다른 사람 풍등도 볼 수 있나요?", a: "아니요. 소원은 쓴 사람만 볼 수 있어요." },
      ],
      cta: "가입하고 풍등 날리기",
    },
    {
      key: "soundbath",
      path: "/about/soundbath",
      appPath: "/soundbath",
      share: "soundbath",
      name: "사운드 배스",
      title: "사운드 배스 | 싱잉볼 소리로 3분 쉬어 가기 - 쏘웰라 AI",
      description: "머리가 꽉 찼을 때, 잠깐 소리에만 귀 기울여 보세요. 달밤 호숫가의 크리스털 보울을 눌러 소리를 울리며 나를 위한 짧은 쉼을 갖는 쏘웰라 AI의 쉼 공간이에요.",
      h1: "사운드 배스",
      tagline: "작은 소리에 귀를 기울여보세요. 잠시만 나를 위한 시간을 가져보는 거예요.",
      lead: "사운드 배스는 쏘웰라 AI 안의 작은 쉼 공간이에요. 달밤 호숫가에 놓인 크리스털 보울 다섯 개를 눌러 소리를 울리면, 해달 친구가 그 보울을 함께 쳐 줘요.",
      sections: [
        {
          title: "이렇게 들어요",
          bullets: [
            "보울을 하나씩 눌러 원하는 소리를 울려요.",
            "'차례로 울리기'를 누르면 다섯 보울이 차례로 울려요.",
            "'알아서 울리기'를 켜 두면 가만히 듣기만 해도 돼요.",
            "아무 생각 안 해도 돼요. 소리가 안 들리면 휴대폰 무음 모드를 확인해 주세요.",
          ],
        },
      ],
      faq: [{ q: "어디서 들어갈 수 있나요?", a: "가입한 뒤 마이페이지의 사운드 배스 배너를 누르면 들어갈 수 있어요." }],
      cta: "가입하고 사운드 배스 들어 보기",
    },
  ];
}

export const featurePage = (key: FeatureKey, lanternEnd?: string): FeaturePage => featurePages(lanternEnd).find((p) => p.key === key)!;
