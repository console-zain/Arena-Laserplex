import "server-only";

import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileTypeFromBuffer } from "file-type";
import { randomUUID } from "node:crypto";
import {
  isValidMediaObjectKey,
  type MediaCategory,
} from "@/lib/media-keys";

export const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024;

const imageExtensions = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
} as const;

const objectPrefixes: Record<MediaCategory, string> = {
  "movie-poster": "movies/posters",
  "movie-backdrop": "movies/backdrops",
  event: "events",
  news: "news",
  promotion: "promotions",
};

export class MediaServiceError extends Error {
  constructor(
    message: string,
    readonly statusCode = 400,
  ) {
    super(message);
    this.name = "MediaServiceError";
  }
}

const mediaRoot = join(process.cwd(), ".arena-media");

export function getImageUrl(key: string | null): string | null {
  return key && isValidMediaObjectKey(key) ? `/api/media/${key}` : null;
}

export async function readImage(key: string) {
  if (!isValidMediaObjectKey(key)) return null;
  try {
    return await readFile(join(mediaRoot, key));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw error;
  }
}

export async function uploadImage(file: File, category: MediaCategory) {
  if (file.size < 1 || file.size > MAX_IMAGE_SIZE_BYTES) {
    throw new MediaServiceError("Choose an image no larger than 5 MB.");
  }

  const body = Buffer.from(await file.arrayBuffer());
  const detectedType = await fileTypeFromBuffer(body);
  if (
    !detectedType ||
    !Object.hasOwn(imageExtensions, detectedType.mime)
  ) {
    throw new MediaServiceError("Only JPEG, PNG, and WebP images are allowed.");
  }

  if (
    file.type &&
    file.type !== detectedType.mime &&
    !(file.type === "image/jpg" && detectedType.mime === "image/jpeg")
  ) {
    throw new MediaServiceError("The image file type does not match its content.");
  }

  const extension =
    imageExtensions[detectedType.mime as keyof typeof imageExtensions];
  const key = `${objectPrefixes[category]}/${randomUUID()}.${extension}`;
  const path = join(mediaRoot, key);
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, body, { flag: "wx" });

  return { key, url: getImageUrl(key) };
}

export async function deleteImage(key: string, category: MediaCategory) {
  if (!isValidMediaObjectKey(key, category)) {
    throw new MediaServiceError("The stored image key is invalid.");
  }

  await rm(join(mediaRoot, key), { force: true });
}
