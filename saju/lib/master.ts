// 마스터 계정(대표님 2026-11-30: seotaiji0124@naver.com은 앞으로 마스터 아이디) — 결제 없이 모든 쪽이 열린다.
// 쏘웰라 관리자 기준과 같이 카카오로 가입한 그 이메일 계정만(같은 이메일로 다른 방식으로 만든 계정은 아님).
// SAJU_MASTER_EMAILS(쉼표로 구분)로 더할 수 있다 — 기본 목록을 빼지는 않는다.
const DEFAULT_MASTER_EMAILS = ["seotaiji0124@naver.com"];

export function masterEmails(env = process.env.SAJU_MASTER_EMAILS): string[] {
  const extra = String(env ?? "").split(",").map((x) => x.trim().toLowerCase()).filter(Boolean);
  return [...new Set([...DEFAULT_MASTER_EMAILS, ...extra])];
}

export function isMaster(user: { email?: string | null; provider?: string | null } | null, env?: string): boolean {
  if (!user?.email) return false;
  return user.provider === "kakao" && masterEmails(env).includes(user.email.toLowerCase());
}
