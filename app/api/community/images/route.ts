import { randomUUID } from "node:crypto";
import { fail, json, requireMember } from "@/lib/community/http";
import { db, PRIVATE_BUCKET } from "@/lib/community/server";
import { TMP_PREFIX } from "@/lib/community/publish";
import { CONTENT_TYPE, EXT, hasExif, IMAGE_BYTES_MAX, sniffImage } from "@/lib/community/imageSniff";

// 사진 1장 올리기(로그인 회원). 휴대폰에서 줄이며 다시 저장한 사진만 받는다 — 서버에서 형식(JPG·PNG·WEBP)·크기(10MB)를 다시 보고,
// 촬영 위치·기기 정보(EXIF)가 남아 있으면 거부한다. 우선 비공개 보관함의 임시 경로에 두고, 글을 올릴 때 글에 붙인다.
export const runtime = "nodejs";

export async function POST(req: Request) {
  const m = await requireMember(req);
  if (!m.ok) return m.res;
  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof Blob)) return fail("사진을 골라 주세요.", 400);
  if (file.size > IMAGE_BYTES_MAX) return fail("사진 한 장은 10MB까지 올릴 수 있어요.", 400);
  const bytes = new Uint8Array(await file.arrayBuffer());
  const kind = sniffImage(bytes);
  if (!kind) return fail("이 사진은 올릴 수 없어요. JPG, PNG, WEBP 사진으로 올려 주세요.", 400);
  if (hasExif(bytes, kind)) return fail("사진의 위치 정보를 지우지 못했어요. 다시 골라 주세요.", 400);
  // 임시 사진은 한 사람당 20장까지만(올리다 그만둔 사진이 쌓이지 않게 — 오래된 것부터 지움)
  const s = db().storage.from(PRIVATE_BUCKET);
  const { data: list } = await s.list(TMP_PREFIX(m.userId).slice(0, -1), { limit: 100, sortBy: { column: "created_at", order: "asc" } });
  if ((list?.length ?? 0) >= 20) await s.remove(list!.slice(0, list!.length - 19).map((f) => `${TMP_PREFIX(m.userId)}${f.name}`));
  const path = `${TMP_PREFIX(m.userId)}${randomUUID()}.${EXT[kind]}`;
  const { error } = await s.upload(path, bytes, { contentType: CONTENT_TYPE[kind], upsert: false });
  if (error) {
    console.error("[community] 사진 올리기 실패:", error.message);
    return fail("사진을 올리지 못했어요. 잠시 뒤에 다시 해 주세요.", 500);
  }
  return json({ path });
}
