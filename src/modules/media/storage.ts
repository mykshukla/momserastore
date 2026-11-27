import { randomUUID } from "node:crypto";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";

/** Where uploaded files live. Keys are always made here, never taken from a file name. */
export type Storage = {
  put(folder: string, bytes: Buffer, extension: string): Promise<string>;
  get(key: string): Promise<Buffer | null>;
  delete(key: string): Promise<void>;
};

// folder/uuid.ext only: no "..", no absolute paths, no other characters.
const KEY = /^[a-z0-9-]+\/[a-f0-9-]{36}\.[a-z0-9]+$/;
export const isValidKey = (key: string) => KEY.test(key);

export function localStorage(root: string): Storage {
  const fileFor = (key: string) => path.join(root, key);
  return {
    async put(folder, bytes, extension) {
      const key = `${folder}/${randomUUID()}.${extension}`;
      if (!isValidKey(key)) throw new Error(`Bad storage key ${key}`);
      await mkdir(path.join(root, folder), { recursive: true });
      await writeFile(fileFor(key), bytes, { flag: "wx" });
      return key;
    },
    async get(key) {
      if (!isValidKey(key)) return null;
      return readFile(fileFor(key)).catch(() => null);
    },
    async delete(key) {
      if (isValidKey(key)) await rm(fileFor(key), { force: true });
    },
  };
}

// shortcut: local disk only (MEDIA_DIR, default ./storage/media); add the S3-compatible adapter in S3.3 when hosting is chosen.
export function getStorage(): Storage {
  return localStorage(path.resolve(/*turbopackIgnore: true*/ process.env.MEDIA_DIR ?? "storage/media"));
}
