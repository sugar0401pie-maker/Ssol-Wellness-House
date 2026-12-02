// 올라온 사진 파일의 실제 형식과 "촬영 위치·기기 정보(EXIF)가 남아 있는지"를 바이트로 확인한다 — 순수 함수(시험 있음).
// 사진은 휴대폰(브라우저)에서 다시 그려 저장하면서 EXIF가 사라지는데, 서버는 그걸 믿지 않고 한 번 더 본다(남아 있으면 거부).
// 새 패키지 없이 파일 머리만 읽는다.
export type ImageKind = "jpeg" | "png" | "webp";

export function sniffImage(b: Uint8Array): ImageKind | null {
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "jpeg";
  if (b.length >= 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return "png";
  if (b.length >= 12 && ascii(b, 0, 4) === "RIFF" && ascii(b, 8, 4) === "WEBP") return "webp";
  return null;
}

function ascii(b: Uint8Array, at: number, len: number): string {
  let s = "";
  for (let i = at; i < at + len && i < b.length; i++) s += String.fromCharCode(b[i]);
  return s;
}

// EXIF가 남아 있으면 true. JPEG는 APP1("Exif"), PNG는 eXIf 덩어리, WEBP는 EXIF 덩어리.
export function hasExif(b: Uint8Array, kind: ImageKind): boolean {
  if (kind === "jpeg") {
    let i = 2;
    while (i + 4 <= b.length && b[i] === 0xff) {
      const marker = b[i + 1];
      if (marker === 0xda || marker === 0xd9) break; // 그림 데이터 시작 / 끝
      const len = (b[i + 2] << 8) | b[i + 3];
      if (marker === 0xe1 && ascii(b, i + 4, 4) === "Exif") return true;
      if (len < 2) break;
      i += 2 + len;
    }
    return false;
  }
  if (kind === "png") {
    let i = 8;
    while (i + 8 <= b.length) {
      const len = ((b[i] << 24) | (b[i + 1] << 16) | (b[i + 2] << 8) | b[i + 3]) >>> 0;
      const type = ascii(b, i + 4, 4);
      if (type === "eXIf") return true;
      if (type === "IEND") break;
      i += 12 + len;
    }
    return false;
  }
  let i = 12;
  while (i + 8 <= b.length) {
    const type = ascii(b, i, 4);
    const len = (b[i + 4] | (b[i + 5] << 8) | (b[i + 6] << 16) | (b[i + 7] << 24)) >>> 0;
    if (type === "EXIF") return true;
    i += 8 + len + (len % 2);
  }
  return false;
}

export const IMAGE_BYTES_MAX = 10 * 1024 * 1024;
export const IMAGE_LONG_SIDE = 1600;
export const CONTENT_TYPE: Record<ImageKind, string> = { jpeg: "image/jpeg", png: "image/png", webp: "image/webp" };
export const EXT: Record<ImageKind, string> = { jpeg: "jpg", png: "png", webp: "webp" };
