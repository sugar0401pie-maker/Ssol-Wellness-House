"use client";

// 사진 올리기 전 처리(휴대폰 안에서): 긴 변 1,600px로 줄이며 JPEG로 다시 그린다 → 촬영 위치·기기 정보(EXIF)가 사라진다.
// 아이폰 사진(HEIC)·GIF도 받는다(대표님 11-30). 브라우저가 HEIC를 못 읽으면 그때만 heic2any를 불러와 JPEG로 바꾼다. GIF는 첫 장면만.
const LONG_SIDE = 1600;
const MAX_INPUT = 25 * 1024 * 1024; // 처리 전 원본 한도(바꾼 뒤에는 10MB 아래로 줄어듦)

const isHeic = (f: File) => /heic|heif/i.test(f.type) || /\.(heic|heif)$/i.test(f.name);

async function toBitmapSource(file: Blob): Promise<ImageBitmap | HTMLImageElement> {
  try {
    return await createImageBitmap(file);
  } catch {
    const url = URL.createObjectURL(file);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      return img;
    } finally {
      setTimeout(() => URL.revokeObjectURL(url), 5000);
    }
  }
}

export type Prepared = { blob: Blob; width: number; height: number };

export async function prepareImage(file: File): Promise<Prepared> {
  if (file.size > MAX_INPUT) throw new Error("사진 한 장은 10MB까지 올릴 수 있어요.");
  let src: Blob = file;
  let bmp: ImageBitmap | HTMLImageElement | null = null;
  try {
    bmp = await toBitmapSource(src);
  } catch {
    if (!isHeic(file)) throw new Error("이 사진은 올릴 수 없어요. JPG, PNG, WEBP 사진으로 올려 주세요.");
  }
  if (!bmp) {
    const { default: heic2any } = await import("heic2any");
    const out = await heic2any({ blob: file, toType: "image/jpeg", quality: 0.9 });
    src = Array.isArray(out) ? out[0] : out;
    bmp = await toBitmapSource(src);
  }
  const w0 = "naturalWidth" in bmp ? bmp.naturalWidth : bmp.width;
  const h0 = "naturalHeight" in bmp ? bmp.naturalHeight : bmp.height;
  const scale = Math.min(1, LONG_SIDE / Math.max(w0, h0));
  const width = Math.max(1, Math.round(w0 * scale));
  const height = Math.max(1, Math.round(h0 * scale));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("사진을 처리하지 못했어요.");
  ctx.fillStyle = "#ffffff"; // 투명한 PNG는 흰 바탕으로
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(bmp, 0, 0, width, height);
  if ("close" in bmp) bmp.close();
  const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, "image/jpeg", 0.86));
  if (!blob) throw new Error("사진을 처리하지 못했어요.");
  if (blob.size > 10 * 1024 * 1024) throw new Error("사진 한 장은 10MB까지 올릴 수 있어요.");
  return { blob, width, height };
}
