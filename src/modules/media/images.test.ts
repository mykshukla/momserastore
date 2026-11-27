import { mkdtemp, readdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { AppError } from "@/modules/auth/errors";
import { MAX_IMAGE_BYTES, processImage } from "./images";
import { localStorage } from "./storage";
import { pngBytes, upload } from "./test-fixtures";


const problem = (p: Promise<unknown>) =>
  p.then(
    () => "no error",
    (e: unknown) => (e instanceof AppError ? e.code : String(e)),
  );

describe("image uploads (SRS 6.2, 9.3)", () => {
  it("resizes a large photo to at most 1600px and stores it as WebP", async () => {
    const out = await processImage(upload("photo.png", "image/png", await pngBytes()));
    const meta = await sharp(out.bytes).metadata();
    expect(meta.format).toBe("webp");
    expect(Math.max(meta.width, meta.height)).toBe(1600);
    expect(out.contentType).toBe("image/webp");
  });

  it("refuses an executable file, even when it is renamed to .jpg", async () => {
    const exe = Buffer.concat([Buffer.from("MZ\x90\x00"), Buffer.alloc(512)]);
    expect(await problem(processImage(upload("setup.exe", "application/x-msdownload", exe)))).toBe("invalid");
    expect(await problem(processImage(upload("photo.jpg", "image/jpeg", exe)))).toBe("invalid");
  });

  it("refuses SVG, a wrong extension and a file over the size limit", async () => {
    const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>');
    expect(await problem(processImage(upload("logo.svg", "image/svg+xml", svg)))).toBe("invalid");
    expect(await problem(processImage(upload("photo.php", "image/png", await pngBytes(10, 10))))).toBe("invalid");
    const big = await pngBytes(10, 10);
    expect(await problem(processImage({ name: "big.png", type: "image/png", size: MAX_IMAGE_BYTES + 1, bytes: big }))).toBe("invalid");
  });

  it("local storage keeps files inside its folder and refuses path tricks", async () => {
    const dir = await mkdtemp(path.join(tmpdir(), "media-"));
    const storage = localStorage(dir);
    const key = await storage.put("products", Buffer.from("x"), "webp");
    expect(key).toMatch(/^products\/[a-f0-9-]+\.webp$/);
    expect((await storage.get(key))?.toString()).toBe("x");
    expect(await storage.get("../../etc/passwd")).toBeNull();
    expect(await storage.get("products/../../secret.webp")).toBeNull();
    await storage.delete(key);
    expect(await readdir(path.join(dir, "products"))).toEqual([]);
  });
});
