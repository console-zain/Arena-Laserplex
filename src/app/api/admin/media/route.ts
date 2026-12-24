import { NextResponse } from "next/server";
import { z } from "zod";
import { mediaCategories } from "@/lib/media-keys";
import {
  MAX_IMAGE_SIZE_BYTES,
  MediaServiceError,
  deleteImage,
  uploadImage,
} from "@/server/services/media";

export const runtime = "nodejs";

const deleteSchema = z.object({
  key: z.string().min(1).max(128),
  category: z.enum(mediaCategories),
});

function hasTrustedOrigin(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin) {
    return false;
  }

  try {
    return new URL(origin).origin === new URL(request.url).origin ||
      (new URL(origin).host === request.headers.get("host") &&
        ["https:", "http:"].includes(new URL(origin).protocol));
  } catch {
    return false;
  }
}

export async function POST(request: Request) {
  if (!hasTrustedOrigin(request)) {
    return NextResponse.json({ error: "Request origin is not allowed." }, { status: 403 });
  }

  const contentLength = Number(request.headers.get("content-length"));
  if (
    !Number.isSafeInteger(contentLength) ||
    contentLength < 1 ||
    contentLength > MAX_IMAGE_SIZE_BYTES + 64 * 1024
  ) {
    return NextResponse.json(
      { error: "Image upload must be 5 MB or smaller." },
      { status: 413 },
    );
  }

  try {
    const formData = await request.formData();
    const category = z.enum(mediaCategories).parse(formData.get("category"));
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "Choose an image to upload." }, { status: 400 });
    }

    return NextResponse.json(await uploadImage(file, category), { status: 201 });
  } catch (error) {
    if (error instanceof MediaServiceError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: "Choose a valid media category." }, { status: 400 });
    }

    console.error("Local image upload failed.", error);
    return NextResponse.json({ error: "Image upload failed. Try again later." }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  if (!hasTrustedOrigin(request)) {
    return NextResponse.json({ error: "Request origin is not allowed." }, { status: 403 });
  }

  try {
    const input = deleteSchema.parse(await request.json());
    await deleteImage(input.key, input.category);
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    if (error instanceof MediaServiceError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    if (error instanceof z.ZodError || error instanceof SyntaxError) {
      return NextResponse.json({ error: "Choose a valid media object." }, { status: 400 });
    }

    console.error("Local image deletion failed.", error);
    return NextResponse.json({ error: "Image deletion failed. Try again later." }, { status: 500 });
  }
}
