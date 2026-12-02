import "server-only";
import { sendEmail } from "@/lib/email/resend";
import { digestText } from "./alerts.ts";
import { adminLink, db } from "./server.ts";
import type { Level } from "./rules.ts";

// 쏠마을 매일 정리(보관 기간 정리 크론이 부른다). 개인정보처리방침 개정 예고(2026-11-30 공고)에 적은 대로:
//  · 글·댓글 작성 IP: 수집일로부터 6개월 → 비움
//  · 신고 기록: 처리 완료 후 1년 → 지움
//  · 낮음 단계 탐지: 하루 한 번 요약 메일(즉시 알림을 보내지 않은 것만)
// 글·댓글·사진은 회원이 직접 지울 때까지 남는다(탈퇴해도, 대표님 11-30). 응답에는 개수만.
export async function communityDailyCleanup(now = new Date()): Promise<Record<string, unknown>> {
  const a = db();
  const out: Record<string, unknown> = {};
  const sixMonths = new Date(now);
  sixMonths.setMonth(sixMonths.getMonth() - 6);
  const oneYear = new Date(now);
  oneYear.setFullYear(oneYear.getFullYear() - 1);

  for (const table of ["community_posts", "community_comments"] as const) {
    const { count, error } = await a.from(table).update({ author_ip: null }, { count: "exact" }).lt("created_at", sixMonths.toISOString()).not("author_ip", "is", null);
    out[`${table}_ip_cleared`] = error ? { error: error.code } : count ?? 0;
  }
  const rep = await a.from("community_reports").delete({ count: "exact" }).neq("status", "open").lt("handled_at", oneYear.toISOString());
  out.reports_deleted = rep.error ? { error: rep.error.code } : rep.count ?? 0;

  // 지난 하루 동안 즉시 알림을 보내지 않은 탐지(낮음)를 묶어 한 번에
  const since = new Date(now.getTime() - 24 * 3600_000).toISOString();
  const { data: low, error: le } = await a.from("community_flags").select("id, level, category").is("notified_at", null).gte("created_at", since);
  if (le) out.digest = { error: le.code };
  else if ((low ?? []).length) {
    const counts = new Map<string, { level: Level; category: string; count: number }>();
    for (const f of low ?? []) {
      const k = `${f.level}|${f.category}`;
      const cur = counts.get(k) ?? { level: f.level as Level, category: f.category as string, count: 0 };
      cur.count++;
      counts.set(k, cur);
    }
    const to = process.env.COMMUNITY_ALERT_EMAIL || process.env.FEEDBACK_NOTIFY_EMAIL || "contact@ssolwellness.com";
    const sent = await sendEmail({ to, subject: "[쏠마을] 어제 탐지 요약", text: digestText([...counts.values()], adminLink()) });
    if (sent.ok) await a.from("community_flags").update({ notified_at: now.toISOString() }).in("id", (low ?? []).map((f) => f.id));
    out.digest = { items: low?.length ?? 0, sent: sent.ok };
  } else out.digest = { items: 0 };
  return out;
}
