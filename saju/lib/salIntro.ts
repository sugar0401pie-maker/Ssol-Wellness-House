// 살 소개(/about-sal)의 '대표적인 살' 목록(owner 2026-11-30: 역마·도화·화개 칸을 없애고
// "도화살(사람들의 이목을 끄는 살)" 같은 형식으로 대표적인 살을 소개). 괄호 안 설명은 엔진 데이터
// sal_meaning.json의 '쉬운_이름'을 그대로 쓴다(새 문구를 지어내지 않음). 고르는 살·순서를 바꾸려면 이 목록만 고친다.
export const REPRESENTATIVE_SALS: { name: string; key: string }[] = [
  { name: "도화살", key: "도화" },
  { name: "역마살", key: "역마" },
  { name: "화개살", key: "화개" },
  { name: "홍염살", key: "홍염" },
  { name: "백호살", key: "백호" },
  { name: "괴강살", key: "괴강" },
  { name: "양인살", key: "양인" },
  { name: "천을귀인", key: "천을귀인" },
];

export function salIntroLines(meaning: { 살: string; 쉬운_이름: string }[]): string[] {
  return REPRESENTATIVE_SALS.flatMap(({ name, key }) => {
    const m = meaning.find((x) => x.살 === key);
    return m ? [`${name}(${m.쉬운_이름})`] : [];
  });
}
