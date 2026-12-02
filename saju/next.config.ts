import type { NextConfig } from "next";

// 사주 엔진(engine/)은 설계 패키지 원본 그대로라 node:fs로 ../02_데이터/*.json을 직접 읽는다.
// 그래서 번들에 넣지 않고 실행할 때 원본 파일을 불러오며(lib/engine.ts), 배포 묶음에 엔진 파일이 빠지지 않게
// 명시적으로 넣는다(outputFileTracingIncludes). engine/은 빌드 전에 비공개 저장소에서 받아 온다(scripts/fetch-engine.mjs).
const nextConfig: NextConfig = {
  // 상위 폴더(메인 앱)를 작업 루트로 잘못 잡지 않게 이 앱 폴더를 루트로 못 박는다
  turbopack: { root: __dirname },
  serverExternalPackages: ["manseryeok", "lunar-javascript"],
  outputFileTracingIncludes: {
    // 엔진이 쓰는 달력 라이브러리(manseryeok, lunar-javascript)도 넣는다 — 엔진을 실행 때 불러와서(turbopackIgnore)
    // 배포 묶음 추적이 이 둘을 따라가지 못해 운영에서 엔진 불러오기가 실패했고, 안전 확인 실패 = 위기 화면으로
    // 모든 고민 글이 위기 안내로 갔다(2026-11-30 발견).
    "/*": ["./engine/02_데이터/**/*", "./engine/03_코드/*.mjs", "./engine/package.json", "./node_modules/manseryeok/**/*", "./node_modules/lunar-javascript/**/*"],
  },
  // 주소(owner 2026-11-28): saju.ssolwellnesshouse.com/ = 종합사주. 종합사주 화면은 /welcome·/birth…처럼 / 바로 아래에 두고
  // 안에서는 app/[type]/…(type=total)로 그린다. 예전 주소 /total/…는 새 주소로 보낸다.
  async redirects() {
    return [
      { source: "/total", destination: "/", permanent: false },
      { source: "/total/:path*", destination: "/:path*", permanent: false },
      { source: "/history", destination: "/results", permanent: false },
      // 입력 확인 화면은 없앴다(owner 2026-11-30 hard rule) — 예전 주소는 생년월일 입력으로
      { source: "/birth/confirm", destination: "/birth", permanent: false },
      { source: "/:type(love|career|money)/birth/confirm", destination: "/:type/birth", permanent: false },
    ];
  },
  async rewrites() {
    return {
      beforeFiles: [{ source: "/", destination: "/total" }],
      afterFiles: [
        { source: "/:step(welcome|again|experience|birth|worry|calc|loading)", destination: "/total/:step" },
        { source: "/:step(welcome|again|experience|birth|worry|calc|loading)/:rest*", destination: "/total/:step/:rest*" },
      ],
      fallback: [],
    };
  },
  outputFileTracingExcludes: {
    "/*": ["./engine/03_코드/test_*.mjs", "./engine/03_코드/*_fixture.json"],
  },
};

export default nextConfig;
