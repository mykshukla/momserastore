import sharp from "sharp";
import { AppError } from "@/modules/auth/errors";

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export const MAX_IMAGE_SIDE = 1600;
export const ACCEPTED_IMAGE_TYPES = "image/jpeg,image/png,image/webp";

// Extension, declared type and the real content must all be one of these (SRS 9.3).
const ALLOWED: Record<string, { extensions: string[]; mime: string }> = {
  jpeg: { extensions: ["jpg", "jpeg"], mime: "image/jpeg" },
  png: { extensions: ["png"], mime: "image/png" },
  webp: { extensions: ["webp"], mime: "image/webp" },
};

export type Upload = { name: string; type: string; size: number; bytes: Buffer };

const refuse = () => new AppError("invalid", "Upload a JPG, PNG or WebP image up to 5 MB.");

/**
 * Checks an uploaded image and re-encodes it: at most 1600px on its longest side, WebP, no metadata.
 * Re-encoding means whatever is stored is a picture made by sharp, never the uploaded bytes.
 */
export async function processImage(file: Upload) {
  if (file.size > MAX_IMAGE_BYTES || file.bytes.length > MAX_IMAGE_BYTES || file.bytes.length === 0) throw refuse();
  const ext = file.name.toLowerCase().split(".").pop() ?? "";
  const declared = Object.values(ALLOWED).find((a) => a.extensions.includes(ext));
  if (!declared || declared.mime !== file.type) throw refuse();

  const format = await sharp(file.bytes)
    .metadata()
    .then((m) => m.format as string)
    .catch(() => null);
  if (!format || ALLOWED[format]?.mime !== file.type) throw refuse();

  const { data, info } = await sharp(file.bytes, { limitInputPixels: 50_000_000 })
    .autoOrient()
    .resize({ width: MAX_IMAGE_SIDE, height: MAX_IMAGE_SIDE, fit: "inside", withoutEnlargement: true })
    .webp({ quality: 82 })
    .toBuffer({ resolveWithObject: true })
    .catch(() => {
      throw refuse();
    });
  return { bytes: data, width: info.width, height: info.height, contentType: "image/webp", extension: "webp" };
}
