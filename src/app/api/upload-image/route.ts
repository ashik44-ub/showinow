import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions } from "@/lib/auth";
import {
  isCloudinaryConfigured,
  maxUploadBytes,
  parseDataUri,
  uploadImageToCloudinary,
} from "@/lib/cloudinary";

export const dynamic = "force-dynamic";

/**
 * POST /api/upload-image { image } — logged-in users only.
 *
 * Mirrors the topzfashions flow (base64 data URI in, hosted URL out), but
 * the upload goes to Cloudinary with credentials from env vars only.
 * Accepts jpg/png/webp up to ~5MB. Returns { url } (the secure_url).
 * When Cloudinary is not configured, returns a clear 503 — the profile
 * page shows that message instead of crashing.
 */
export async function POST(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json({ error: "Please sign in." }, { status: 401 });
    }

    if (!isCloudinaryConfigured()) {
      return NextResponse.json(
        {
          error:
            "Photo upload is not set up yet. The store owner needs to add the Cloudinary details (CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET) in the server settings.",
        },
        { status: 503 }
      );
    }

    const body = await req.json().catch(() => ({}));
    const image = String(body.image ?? "");
    const info = parseDataUri(image);
    if (!info) {
      return NextResponse.json(
        { error: "Please choose a JPG, PNG or WebP photo." },
        { status: 400 }
      );
    }
    if (info.bytes > maxUploadBytes()) {
      return NextResponse.json(
        { error: "Photo is too large — please choose one under 5 MB." },
        { status: 400 }
      );
    }

    const url = await uploadImageToCloudinary(image);
    return NextResponse.json({ url });
  } catch (e) {
    console.error("upload-image error", e);
    return NextResponse.json(
      { error: "Photo upload failed. Please try again." },
      { status: 500 }
    );
  }
}
