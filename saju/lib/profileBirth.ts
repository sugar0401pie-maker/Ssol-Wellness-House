// 쏘웰라 프로필에 적어 둔 생년월일(profiles.birth_date, "YYYY-MM-DD")을 사주 생년월일 칸에 미리 채울 값으로(대표님 2026-11-30).
// 카카오 로그인으로는 생년월일이 넘어오지 않아서(쏘웰라 2026-09-28 실측) 쏘웰라 가입·추가 정보에서 받은 값을 쓴다.
// 양력으로 본다(쏘웰라 생년월일 칸은 양력 날짜). 사주 입력 범위(1900년 ~ 올해-14년) 밖이거나 이상한 값이면 null — 채우지 않음.
export type ProfileBirth = { year: number; month: number; day: number };

export function parseProfileBirth(v: unknown, now = new Date()): ProfileBirth | null {
  const m = typeof v === "string" ? v.match(/^(\d{4})-(\d{2})-(\d{2})/) : null;
  if (!m) return null;
  const [year, month, day] = [Number(m[1]), Number(m[2]), Number(m[3])];
  if (year < 1900 || year > now.getFullYear() - 14) return null;
  const d = new Date(Date.UTC(year, month - 1, day));
  if (d.getUTCMonth() !== month - 1 || d.getUTCDate() !== day) return null;
  return { year, month, day };
}
