// 테스트 흐름 화면 맨 위 정사각 그림 1장(owner 2026-11-29). 그림은 서버 화면이 lib/pageArt.ts artFor로 골라 넘긴다.
export default function StepArt({ src }: { src: string }) {
  return (
    <div className="step-art">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="feed" alt="" src={src} width={720} height={720} />
    </div>
  );
}
