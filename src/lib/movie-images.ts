import { isManagedMediaObjectKey } from "@/lib/media-keys";

export function getMovieImageUrl(path: string | null) {
  if (!path) return null;
  if (isManagedMediaObjectKey(path)) return `/api/media/${path}`;
  return path.startsWith("/images/") ? path : null;
}
