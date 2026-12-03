import "server-only";
import { mkdirSync, readFileSync, writeFileSync, existsSync, readdirSync } from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { PendingPayment, StoredResult } from "./types";
import { slugOf, testName } from "./tests";

// 결과 저장소.
// - 운영: Supabase saju_results 테이블(supabase/saju_results.sql). 쏘웰라와 같은 프로젝트라 쏘웰라가
//   report->'challenge'(작심삼일 다섯 칸)를 읽어 갈 수 있다. 서버 키(service role)로만 읽고 쓴다.
// - 개발: Supabase 키가 없으면 로컬 파일(.data/results, git 제외). Vercel에서는 파일이 남지 않으므로 막는다.
// 결과 번호는 추측하기 어려운 UUID(주소만 알면 열리므로 짧은 일련번호를 쓰지 않는다).
// 쏘웰라가 테스트 결과 번호를 UUID 모양만 받으므로(메인 저장소 lib/challenge/testEntry.ts) UUID로 맞춘다.
// Supabase 호출은 data와 error를 함께 확인한다(error를 버리면 '결과 없음'처럼 보이는 사고가 메인 앱에서 두 번 있었음).

// paymentKey = 카카오페이 승인 번호(aid). 환불·조회 때 쓴다.
export type PaymentInfo = { orderId: string; paymentKey: string; amount: number };

export function newResultId(): string {
  return randomUUID();
}

export const isResultId = (id: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(id);

// ── Supabase ─────────────────────────────────────────────────────────
let sb: SupabaseClient | null | undefined;
function supabase(): SupabaseClient | null {
  if (sb !== undefined) return sb;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  sb = url && key ? createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } }) : null;
  return sb;
}

type Row = {
  id: string;
  test_type: string;
  nickname: string;
  worry_text: string;
  report: { page: StoredResult["page"]; challenge: StoredResult["challenge"]; timeNote: string };
  safety_level: StoredResult["safetyLevel"];
  paid_at: string | null;
  created_at: string;
};

const COLS = "id,test_type,nickname,worry_text,report,safety_level,paid_at,created_at";

function fromRow(r: Row): StoredResult | null {
  const slug = slugOf(r.test_type);
  if (!slug) return null;
  return {
    id: r.id,
    slug,
    createdAt: r.created_at,
    nickname: r.nickname,
    worry: r.worry_text,
    page: r.report.page,
    paid: r.paid_at !== null,
    paidAt: r.paid_at,
    safetyLevel: r.safety_level,
    timeNote: r.report.timeNote ?? "",
    challenge: r.report.challenge ?? null,
  };
}

// ── 로컬 파일(개발용) ─────────────────────────────────────────────────
const DIR = path.join(process.cwd(), ".data", "results");
function fileOf(id: string) {
  if (!isResultId(id)) return null; // 경로 조작 방지
  if (process.env.VERCEL) {
    throw new Error("Supabase 키(NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY)가 없어 결과를 저장할 수 없어요.");
  }
  return path.join(DIR, `${id}.json`);
}

// ── 공개 함수 ─────────────────────────────────────────────────────────
export async function saveResult(r: StoredResult): Promise<void> {
  const db = supabase();
  if (db) {
    const row: Record<string, unknown> = {
      id: r.id,
      test_type: testName(r.slug),
      nickname: r.nickname,
      worry_text: r.worry,
      // report.challenge = 쏘웰라가 읽는 작심삼일 다섯 칸(쏠 타로의 tarot_sessions.report.challenge와 같은 자리)
      report: { page: r.page, challenge: r.challenge, timeNote: r.timeNote, birth: r.birth ?? null },
      safety_level: r.safetyLevel,
      paid_at: r.paidAt,
      user_id: r.userId ?? null,
      ...(r.utm ? { utm: r.utm } : {}),
    };
    let { error } = await db.from("saju_results").insert(row);
    // utm 칸(supabase/saju_admin.sql)이 아직 없으면 광고 값 없이 저장한다 — 결과 저장이 관리자 숫자 때문에 막히면 안 된다.
    if (error && r.utm && /utm/.test(error.message)) {
      console.warn("[saju] utm 칸 없음 — 광고 값 없이 저장");
      const rest: Record<string, unknown> = { ...row };
      delete rest.utm;
      ({ error } = await db.from("saju_results").insert(rest));
    }
    if (error) throw new Error(`saju_results 저장 실패: ${error.message}`);
    return;
  }
  const f = fileOf(r.id);
  if (!f) throw new Error("bad id");
  mkdirSync(DIR, { recursive: true });
  writeFileSync(f, JSON.stringify(r));
}

export async function getResult(id: string): Promise<StoredResult | null> {
  if (!isResultId(id)) return null;
  const db = supabase();
  if (db) {
    const { data, error } = await db.from("saju_results").select(COLS).eq("id", id).maybeSingle();
    if (error) throw new Error(`saju_results 읽기 실패: ${error.message}`);
    return data ? fromRow(data as Row) : null;
  }
  const f = fileOf(id);
  if (!f || !existsSync(f)) return null;
  return JSON.parse(readFileSync(f, "utf8")) as StoredResult;
}

/** 결제 완료 기록. 카카오페이 승인 확인이 끝난 뒤에만 부른다(이미 결제된 결과는 그대로 둠). */
export async function markPaid(id: string, pay: PaymentInfo | null = null): Promise<StoredResult | null> {
  const db = supabase();
  if (db) {
    const { error } = await db
      .from("saju_results")
      .update({
        paid_at: new Date().toISOString(),
        order_id: pay?.orderId ?? null,
        payment_key: pay?.paymentKey ?? null,
        paid_amount: pay?.amount ?? null,
      })
      .eq("id", id)
      .is("paid_at", null);
    if (error) throw new Error(`saju_results 결제 기록 실패: ${error.message}`);
    return getResult(id);
  }
  const r = await getResult(id);
  if (!r) return null;
  if (!r.paid) {
    r.paid = true;
    r.paidAt = new Date().toISOString();
    const f = fileOf(id);
    if (f) writeFileSync(f, JSON.stringify(r));
  }
  return r;
}

/** 카카오페이 결제 준비가 끝나면 거래 번호(tid)·주문 번호·금액을 적어 둔다(승인 때 그대로인지 확인). 새로 준비하면 덮어쓴다. */
export async function setPending(id: string, p: PendingPayment): Promise<void> {
  const db = supabase();
  if (db) {
    const { error } = await db
      .from("saju_results")
      .update({ order_id: p.orderId, kakaopay_tid: p.tid, pending_amount: p.amount })
      .eq("id", id)
      .is("paid_at", null);
    if (error) throw new Error(`saju_results 결제 준비 기록 실패: ${error.message}`);
    return;
  }
  const r = await getResult(id);
  const f = fileOf(id);
  if (!r || !f) throw new Error("not found");
  r.pending = p;
  writeFileSync(f, JSON.stringify(r));
}

export async function getPending(id: string): Promise<PendingPayment | null> {
  if (!isResultId(id)) return null;
  const db = supabase();
  if (db) {
    const { data, error } = await db.from("saju_results").select("order_id,kakaopay_tid,pending_amount").eq("id", id).maybeSingle();
    if (error) throw new Error(`saju_results 결제 준비 읽기 실패: ${error.message}`);
    const d = data as { order_id: string | null; kakaopay_tid: string | null; pending_amount: number | null } | null;
    return d?.order_id && d.kakaopay_tid && typeof d.pending_amount === "number" ? { orderId: d.order_id, tid: d.kakaopay_tid, amount: d.pending_amount } : null;
  }
  return (await getResult(id))?.pending ?? null;
}

/** 첫 화면 참여자 수(4종 합산). 300명 미만이면 화면에서 숨긴다(ui_copy.intro.participants_rule). 실패하면 0(숨김). */
export async function countResults(): Promise<number> {
  const db = supabase();
  if (db) {
    const { count, error } = await db.from("saju_results").select("id", { count: "exact", head: true });
    return error ? 0 : (count ?? 0);
  }
  if (process.env.VERCEL || !existsSync(DIR)) return 0;
  return readdirSync(DIR).filter((f) => f.endsWith(".json")).length;
}

/** 내 결과 목록(/results) — 로그인한 계정의 결과만, 최근 것부터. 고민 글·결과 내용은 싣지 않는다. */
export type MyResult = { id: string; slug: StoredResult["slug"]; createdAt: string; nickname: string; paid: boolean };

export async function listMyResults(userId: string): Promise<MyResult[]> {
  const db = supabase();
  if (db) {
    const { data, error } = await db
      .from("saju_results")
      .select("id,test_type,nickname,paid_at,created_at")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(50);
    if (error) throw new Error(`saju_results 목록 읽기 실패: ${error.message}`);
    return (data ?? []).flatMap((r: { id: string; test_type: string; nickname: string; paid_at: string | null; created_at: string }) => {
      const slug = slugOf(r.test_type);
      return slug ? [{ id: r.id, slug, createdAt: r.created_at, nickname: r.nickname, paid: r.paid_at !== null }] : [];
    });
  }
  if (process.env.VERCEL || !existsSync(DIR)) return [];
  return readdirSync(DIR)
    .filter((f) => f.endsWith(".json"))
    .map((f) => JSON.parse(readFileSync(path.join(DIR, f), "utf8")) as StoredResult)
    .filter((r) => r.userId === userId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 50)
    .map((r) => ({ id: r.id, slug: r.slug, createdAt: r.createdAt, nickname: r.nickname, paid: r.paid }));
}

/** 로그인 사용자 확인(서버 키로 토큰을 검사). 익명 세션은 로그인으로 치지 않는다. 확인 실패 = 로그인 안 됨. */
/** 토큰의 로그인 사용자(번호·이메일·가입 방식). 익명·실패면 null. */
export async function userFromToken(token: string): Promise<{ id: string; email: string | null; provider: string | null } | null> {
  const db = supabase();
  if (!db || !token) return null;
  try {
    const { data, error } = await db.auth.getUser(token);
    if (error || !data.user || data.user.is_anonymous) return null;
    const provider = (data.user.app_metadata as { provider?: unknown } | undefined)?.provider;
    return { id: data.user.id, email: data.user.email ?? null, provider: typeof provider === "string" ? provider : null };
  } catch {
    return null;
  }
}

export async function userIdFromToken(token: string): Promise<string | null> {
  const db = supabase();
  if (!db || !token) return null;
  try {
    const { data, error } = await db.auth.getUser(token);
    if (error || !data.user || data.user.is_anonymous) return null;
    return data.user.id;
  } catch {
    return null;
  }
}

/** 쏘웰라 프로필의 생년월일(profiles.birth_date) — 사주 생년월일 칸 미리 채우기용. 읽기만 하고, 없거나 실패하면 null. */
export async function profileBirthDate(userId: string): Promise<string | null> {
  const db = supabase();
  if (!db) return null;
  const { data, error } = await db.from("profiles").select("birth_date").eq("user_id", userId).maybeSingle();
  if (error) {
    console.warn("[saju] profiles 생년월일 읽기 실패:", error.code ?? "unknown");
    return null;
  }
  return (data as { birth_date: string | null } | null)?.birth_date ?? null;
}

/** 이 계정의 가장 최근 사주 결과의 입력(다른 테스트로 넘어갈 때 다시 채우기). 읽기만, 없거나 실패하면 null. */
export async function lastResultInput(userId: string): Promise<{ birth: unknown; input: unknown; nickname: string | null; test_type: string | null } | null> {
  const db = supabase();
  if (!db) return null;
  const { data, error } = await db
    .from("saju_results")
    .select("nickname,test_type,birth:report->birth,input:report->page->input")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) {
    console.warn("[saju] 지난 입력 읽기 실패:", error.code ?? "unknown");
    return null;
  }
  return (data as { birth: unknown; input: unknown; nickname: string | null; test_type: string | null } | null) ?? null;
}
