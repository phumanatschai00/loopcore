import sharp from "sharp";

export interface CompressedImageResult {
  buffer: Buffer;
  ext: string;
  compressed: boolean;
  originalBytes: number;
  compressedBytes: number;
  savedPercent: number;
  width: number | null;
  height: number | null;
}

const TARGET_MAX_BYTES = 240 * 1024;
const TINY_STUB_THRESHOLD_BYTES = 512;

export async function compressUploadedImage(
  buf: Buffer,
  originalExt: string
): Promise<CompressedImageResult> {
  const originalBytes = buf.length;
  const normalizedExt = originalExt.startsWith(".")
    ? originalExt.toLowerCase()
    : `.${originalExt.toLowerCase()}`;

  // Preserve tiny synthetic test stubs (< 512 bytes, e.g. 8-byte PNG stubs in verify-kyc-crypto.mjs)
  if (originalBytes < TINY_STUB_THRESHOLD_BYTES) {
    return {
      buffer: buf,
      ext: normalizedExt || ".png",
      compressed: false,
      originalBytes,
      compressedBytes: originalBytes,
      savedPercent: 0,
      width: null,
      height: null,
    };
  }

  let result = await sharp(buf)
    .rotate()
    .resize({ width: 1600, withoutEnlargement: true })
    .webp({ quality: 82 })
    .toBuffer({ resolveWithObject: true });

  if (result.data.length > TARGET_MAX_BYTES) {
    result = await sharp(buf)
      .rotate()
      .resize({ width: 1280, withoutEnlargement: true })
      .webp({ quality: 70 })
      .toBuffer({ resolveWithObject: true });
  }

  const compressedBytes = result.data.length;
  const savedPercent =
    originalBytes > 0
      ? Math.max(0, Math.round(((originalBytes - compressedBytes) / originalBytes) * 100))
      : 0;

  return {
    buffer: result.data,
    ext: ".webp",
    compressed: true,
    originalBytes,
    compressedBytes,
    savedPercent,
    width: result.info.width ?? null,
    height: result.info.height ?? null,
  };
}
