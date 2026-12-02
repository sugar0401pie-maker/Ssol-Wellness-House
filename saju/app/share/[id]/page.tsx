import { redirect } from "next/navigation";

// /share/{결과 번호} — 예전 카카오톡 공유 링크 주소. 공유받은 사람은 바로 종합사주 첫 화면으로 보낸다(대표님 2026-12-02).
// 새로 공유하는 링크는 처음부터 첫 화면(/)을 가리킨다(ResultPage). 이미 보낸 메시지의 링크도 여기서 첫 화면으로 이어진다.
export default function SharePage(): never {
  redirect("/");
}
