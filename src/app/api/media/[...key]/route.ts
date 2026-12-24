import { readImage } from "@/server/services/media";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ key: string[] }> },
) {
  const { key } = await params;
  const image = await readImage(key.join("/"));
  if (!image) return new Response(null, { status: 404 });

  const mime = key.at(-1)?.endsWith(".png")
    ? "image/png"
    : key.at(-1)?.endsWith(".webp")
      ? "image/webp"
      : "image/jpeg";

  return new Response(new Uint8Array(image), {
    headers: {
      "Content-Type": mime,
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
