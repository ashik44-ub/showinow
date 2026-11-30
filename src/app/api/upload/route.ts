import { NextResponse } from "next/server";
import { getStaffSession } from "@/lib/auth";
import {
  isCloudinaryConfigured,
  maxUploadBytes,
  parseDataUri,
  uploadImageToCloudinaryNoFolder,
} from "@/lib/cloudinary";

export const dynamic = "force-dynamic";

/**
 * POST /api/upload { image } — staff only (admin / administration).
 *
 * Mirrors the fashions project's POST /uploadImage in mechanism: a
 * base64 data URI goes to Cloudinary with overwrite + invalidate and
 * no folder, and the response body IS the secure_url string (plain
 * text, not JSON) — the caller stores that URL on the product, exactly
 * like the fashions AddProduct flow.
 *
 * Two deliberate differences from the reference: credentials come
 * from env vars (never hardcoded in source), and the endpoint requires
 * a staff session — the reference endpoint is public, which would let
 * anyone burn the store's Cloudinary storage.
 */
export async function POST(req: Request) {
  try {
    if (!(await getStaffSession())) {
      return new NextResponse("Unauthorized.", { status: 401 });
    }

    if (!isCloudinaryConfigured()) {
      return new NextResponse("Photo upload is not set up yet.", { status: 503 });
    }

    const body = await req.json().catch(() => ({}));
    const image = String(body.image ?? "");
    const info = parseDataUri(image);
    if (!info) {
      return new NextResponse("Please choose a JPG, PNG or WebP photo.", { status: 400 });
    }
    if (info.bytes > maxUploadBytes()) {
      return new NextResponse("Photo is too large — please choose one under 5 MB.", {
        status: 400,
      });
    }

    const url = await uploadImageToCloudinaryNoFolder(image);
    return new NextResponse(url, { headers: { "Content-Type": "text/plain" } });
  } catch (e) {
    console.error("upload error", e);
    return new NextResponse("Photo upload failed. Please try again.", { status: 500 });
  }
}
