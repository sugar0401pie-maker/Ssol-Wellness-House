import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { userFromToken } from "../store";
import { isAdminEmail } from "./access";
import { checkAdminPassword } from "./password";
import { addDays, kstDayBounds } from "./kstDay";
import { buildFunnel, recentDays, resultCounts, type DailyCount, type ResultLite, type TestFilter } from "./funnel";
import { EXPORT_HEADER, EXPORT_WIDTHS, UTM_HEADER, UTM_WIDTHS, exportRow, utmResultCounts, utmSummaryRows, type ExportResult, type ExportUser, type UtmCountRow } from "./exportRows";
import { buildXlsx } from "./xlsx";
import { reportText } from "./reportText";
import { getResult } from "../store";
import { SESSION_HEADER, SESSION_WIDTHS, sessionRows, type EventRecord } from "./eventSessions";

// 관리자 화면(/admin, 대표님 2026-12-03 "타로 테스트 애드민처럼"). 쏠 타로 하우스 관리자(lib/server/admin.ts)와 같은 방식:
// 로그인 이메일이 ADMIN_EMAILS이고, 요청마다 입장 암호(x-admin-pass 헤더)를 다시 확인한다. 데이터는 서버 키로만 읽는다.
export class AdminError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

let sb: SupabaseClient | null | undefined;
function db(): SupabaseClient {
  if (sb === undefined) {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
    sb = url && key ? createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } }) : null;
  }
  if (!sb) throw new AdminError(503, "데이터베이스 설정이 없어요.");
  return sb;
}

export async function requireAdmin(req: Request): Promise<{ id: string; email: string }> {
  const h = req.headers.get("authorization") ?? "";
  const token = h.startsWith("Bearer ") ? h.slice(7).trim() : "";
  const u = token ? await userFromToken(token) : null;
  if (!u) throw new AdminError(401, "로그인이 필요해요.");
  if (!u.email || !isAdminEmail(u.email)) throw new AdminError(403, "관리자 계정이 아니에요.");
  // 관리자 계정이어도 입장 암호를 요청마다 다시 확인한다. 틀리면 423 → 화면이 암호 입력을 다시 띄움.
  if (!checkAdminPassword(req.headers.get("x-admin-pass"))) {
    console.warn("[saju] 관리자 입장 암호 불일치:", u.id);
    throw new AdminError(423, "관리자 암호가 맞지 않아요.");
  }
  return { id: u.id, email: u.email };
}

const PAGE = 1000; // Supabase가 한 번에 돌려주는 최대 행 수 — 끝까지 나눠 읽는다
async function readAll<T>(build: (from: number, to: number) => PromiseLike<{ data: unknown[] | null; error: { message: string } | null }>): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await build(from, from + PAGE - 1);
    if (error) throw new AdminError(500, `데이터를 읽지 못했어요(${error.message}).`);
    out.push(...((data ?? []) as T[]));
    if (!data || data.length < PAGE) return out;
  }
}

/** 방문·시작·안전 안내 숫자. 표(supabase/saju_admin.sql)가 아직 없으면 빈 목록 + ready=false. */
async function readCounts(day: string): Promise<{ rows: DailyCount[]; ready: boolean }> {
  try {
    const rows = await readAll<DailyCount>((from, to) => db().from("saju_daily_counts").select("day, test, metric, value").lte("day", day).order("day").range(from, to));
    return { rows: rows.map((r) => ({ ...r, day: String(r.day).slice(0, 10), value: Number(r.value) })), ready: true };
  } catch (e) {
    if (e instanceof AdminError && /saju_daily_counts/.test(e.message)) return { rows: [], ready: false };
    throw e;
  }
}

export async function adminSummary(day: string, test: TestFilter) {
  const { end } = kstDayBounds(day);
  const [counts, results] = await Promise.all([
    readCounts(day),
    readAll<ResultLite>((from, to) => db().from("saju_results").select("test_type, created_at, paid_at, order_id").lt("created_at", end).order("created_at").range(from, to)),
  ]);
  const rows = [...counts.rows, ...resultCounts(results)];
  const days = Array.from({ length: 7 }, (_, i) => addDays(day, i - 6));
  const firstVisitDay = counts.rows.filter((r) => r.metric === "visit").map((r) => r.day).sort()[0] ?? null;
  return { day, test, funnel: buildFunnel(rows, day, test), recent: recentDays(rows, day, days, test), firstVisitDay, countsReady: counts.ready };
}

const EXPORT_COLS = "id, created_at, test_type, nickname, worry_text, safety_level, paid_at, order_id, paid_amount, user_id, birth:report->birth, input:report->page->input, sub:report->page->worryParse->>subId, sub0:report->page->worryParse->>subId0, sub_fill:report->page->>subFill";

/** 결과 읽기. utm 칸이 아직 없으면 그 칸 없이 읽는다(엑셀의 utm 칸은 빈칸). */
async function readResults(build: (cols: string) => (from: number, to: number) => PromiseLike<{ data: unknown[] | null; error: { message: string } | null }>): Promise<ExportResult[]> {
  try {
    return await readAll<ExportResult>(build(`${EXPORT_COLS}, utm`));
  } catch (e) {
    if (!(e instanceof AdminError && /utm/.test(e.message))) throw e;
    return (await readAll<ExportResult>(build(EXPORT_COLS))).map((r) => ({ ...r, utm: null }));
  }
}

/** 엑셀: range "day" = 그 날 하루에 만든 결과, "until" = 처음부터 그 날까지, "paid" = 그 날까지 실제 결제한 결과만. */
export async function adminExport(day: string, range: "day" | "until" | "paid", admin: { id: string }) {
  const { start, end } = kstDayBounds(day);
  const results = await readResults((cols) => (from, to) => {
    let q = db().from("saju_results").select(cols).lt("created_at", end);
    if (range === "day") q = q.gte("created_at", start);
    if (range === "paid") q = q.not("order_id", "is", null).not("paid_at", "is", null);
    return q.order("created_at", { ascending: true }).range(from, to);
  });

  // 계정 이메일·로그인 수단
  const users = new Map<string, ExportUser | null>();
  const ids = [...new Set(results.map((r) => r.user_id).filter((x): x is string => Boolean(x)))];
  for (let i = 0; i < ids.length; i += 10) {
    await Promise.all(
      ids.slice(i, i + 10).map(async (uid) => {
        const { data } = await db().auth.admin.getUserById(uid);
        const u = data?.user;
        users.set(uid, u ? { email: u.email ?? null, provider: (u.app_metadata?.provider as string) ?? null, providers: (u.app_metadata?.providers as string[]) ?? null } : null);
      }),
    );
  }
  // 연락처: 쏘웰라 계정 프로필의 휴대전화(같은 로그인 계정). 읽지 못하면 빈칸으로 두고 엑셀은 그대로 만든다.
  for (let i = 0; i < ids.length; i += 200) {
    const { data, error } = await db().from("profiles").select("user_id, phone").in("user_id", ids.slice(i, i + 200));
    if (error) {
      console.warn("[saju] 관리자 엑셀: 연락처를 읽지 못함:", error.code ?? error.message);
      break;
    }
    for (const p of (data ?? []) as { user_id: string; phone: string | null }[]) {
      const u = users.get(p.user_id);
      if (u) u.phone = p.phone ?? null;
    }
  }
  const rows = results.map((r) => exportRow(r, r.user_id ? users.get(r.user_id) : null));
  // 결제분: 고객이 본 리포트 글 전체를 마지막 칸에(쏠 타로 결제분 엑셀과 같은 자리). 결과 화면과 같은 조립, AI 호출 없음.
  if (range === "paid") {
    for (let i = 0; i < results.length; i++) {
      try {
        const full = await getResult(results[i].id);
        rows[i].push(full ? await reportText(full) : "(결과를 찾지 못했어요)");
      } catch {
        rows[i].push("(리포트를 만들지 못했어요)");
      }
    }
  }
  // 누가 언제 내려받았는지만 남긴다(내용은 남기지 않음)
  console.info("[saju] 관리자 엑셀 내려받기:", { admin: admin.id, day, range, rows: rows.length });
  const title = range === "day" ? `${day} 하루` : range === "paid" ? `${day}까지 결제` : `${day}까지`;
  return range === "paid" ? buildXlsx(title, [...EXPORT_HEADER, "리포트 전문"], rows, [...EXPORT_WIDTHS, 100]) : buildXlsx(title, EXPORT_HEADER, rows, EXPORT_WIDTHS);
}

/** 광고 소재별 집계: 방문·시작(saju_utm_counts) + 결과·결제(saju_results.utm). */
export async function adminUtmExport(day: string, admin: { id: string }) {
  const { end } = kstDayBounds(day);
  let counts: UtmCountRow[];
  try {
    counts = await readAll<UtmCountRow>((from, to) => db().from("saju_utm_counts").select("day, test, source, campaign, content, metric, value").lte("day", day).order("day").range(from, to));
  } catch (e) {
    if (e instanceof AdminError && /saju_utm_counts/.test(e.message)) throw new AdminError(503, "광고 소재 표가 아직 없어요(supabase/saju_admin.sql 실행 필요).");
    throw e;
  }
  const results = await readAll<Parameters<typeof utmResultCounts>[0][number]>((from, to) =>
    db().from("saju_results").select("test_type, created_at, paid_at, order_id, paid_amount, utm").lt("created_at", end).not("utm", "is", null).order("created_at").range(from, to),
  );
  const all = [...counts.map((c) => ({ ...c, day: String(c.day).slice(0, 10), value: Number(c.value) })), ...utmResultCounts(results).filter((c) => c.day <= day)];
  const rows = utmSummaryRows(all);
  console.info("[saju] 관리자 광고 소재 엑셀 내려받기:", { admin: admin.id, day, rows: rows.length });
  return buildXlsx(`${day}까지 광고 소재별`, UTM_HEADER, rows, UTM_WIDTHS);
}

/** 방문(session) 단위 이벤트 엑셀(개발 요청서 ② 내보내기): 처음부터 그 날까지 시작한 방문마다 한 줄. */
export async function adminEventsExport(day: string, admin: { id: string }) {
  const { end } = kstDayBounds(day);
  // 그 날 안에 시작한 방문이 다음 날 새벽까지 이어질 수 있어 하루 더 읽는다(줄은 시작 날짜로 거른다)
  const until = new Date(Date.parse(end) + 24 * 3600_000).toISOString();
  let events: EventRecord[];
  try {
    events = await readAll<EventRecord>((from, to) =>
      db().from("saju_events").select("ts, name, session_id, test, user_id, login_method, paid, props, utm").lt("ts", until).order("ts").range(from, to),
    );
  } catch (e) {
    if (e instanceof AdminError && /saju_events/.test(e.message)) throw new AdminError(503, "이벤트 표가 아직 없어요(supabase/saju_events.sql 실행 필요).");
    throw e;
  }
  const rows = sessionRows(events, day);
  console.info("[saju] 관리자 방문 단위 엑셀 내려받기:", { admin: admin.id, day, rows: rows.length });
  return buildXlsx(`${day}까지 방문별 기록`, [...SESSION_HEADER], rows, SESSION_WIDTHS);
}

/** API 응답에서 오류를 상태 코드와 함께 돌려준다(내부 오류 내용은 로그에만). */
export function adminFail(e: unknown): Response {
  if (e instanceof AdminError) return Response.json({ error: e.message }, { status: e.status, headers: { "Cache-Control": "no-store" } });
  console.error("[saju] 관리자 API 오류:", e instanceof Error ? e.message : "unknown");
  return Response.json({ error: "잠시 뒤 다시 시도해 주세요." }, { status: 500, headers: { "Cache-Control": "no-store" } });
}
