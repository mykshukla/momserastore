import sharp from "sharp";

export async function pngBytes(width = 2400, height = 1800) {
  return sharp({ create: { width, height, channels: 3, background: "#7522a8" } }).png().toBuffer();
}

export const upload = (name: string, type: string, bytes: Buffer) => ({ name, type, size: bytes.length, bytes });
