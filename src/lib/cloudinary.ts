import crypto from "node:crypto";

/**
 * Cloudinary image upload (profile photos).
 *
 * Mirrors the topzfashions reference flow — base64 data URI in, secure URL
 * out — but with two differences that matter:
 * 1. Credentials come ONLY from env vars (CLOUDINARY_CLOUD_NAME /
 *    CLOUDINARY_API_KEY / CLOUDINARY_API_SECRET). The reference code has
 *    them hardcoded; never do that here.
 * 2. No extra dependency: the upload is a signed POST to Cloudinary's
 *    REST API (SHA-1 signature over the sorted params + api secret),
 *    done with plain fetch/FormData.
 *
 * When the env vars are missing, isCloudinaryConfigured() is false and
 * callers must return a clean 503 — never crash the server.
 */

const MAX_BYTES = 5 * 1024 * 1024; // ~5 MB, same cap as the API route
const ALLOWED_MIME = new Set(["image/jpeg", "image/png", "image/webp"]);
export const PROFILE_FOLDER = "aatrend/profiles";

export function isCloudinaryConfigured(): boolean {
  return Boolean(
    process.env.CLOUDINARY_CLOUD_NAME &&
      process.env.CLOUDINARY_API_KEY &&
      process.env.CLOUDINARY_API_SECRET
  );
}

export interface DataUriInfo {
  mime: string;
  /** Approximate decoded byte size of the base64 payload. */
  bytes: number;
}

/** Parse + validate a base64 image data URI. Returns null when invalid. */
export function parseDataUri(dataUri: string): DataUriInfo | null {
  const match = /^data:(image\/[a-z]+);base64,([A-Za-z0-9+/=]+)$/.exec(
    (dataUri ?? "").trim()
  );
  if (!match) return null;
  const mime = match[1].toLowerCase();
  if (!ALLOWED_MIME.has(mime)) return null;
  // Base64 inflates by 4/3; strip padding before estimating.
  const payload = match[2].replace(/=+$/, "");
  const bytes = Math.floor((payload.length * 3) / 4);
  return { mime, bytes };
}

export function maxUploadBytes(): number {
  return MAX_BYTES;
}

/**
 * Upload a validated base64 data URI to Cloudinary and return its
 * secure_url. Throws on any failure — callers turn that into a 500.
 */
export async function uploadImageToCloudinary(
  dataUri: string
): Promise<string> {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME!;
  const apiKey = process.env.CLOUDINARY_API_KEY!;
  const apiSecret = process.env.CLOUDINARY_API_SECRET!;

  const timestamp = Math.floor(Date.now() / 1000);
  // Signed upload: signature = sha1(sorted "key=value" params + secret).
  const toSign = `folder=${PROFILE_FOLDER}&timestamp=${timestamp}${apiSecret}`;
  const signature = crypto.createHash("sha1").update(toSign).digest("hex");

  const form = new FormData();
  form.append("file", dataUri);
  form.append("api_key", apiKey);
  form.append("timestamp", String(timestamp));
  form.append("folder", PROFILE_FOLDER);
  form.append("signature", signature);

  const res = await fetch(
    `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/image/upload`,
    { method: "POST", body: form }
  );
  const data = (await res.json().catch(() => ({}))) as {
    secure_url?: string;
    error?: { message?: string };
  };
  if (!res.ok || !data.secure_url) {
    throw new Error(data.error?.message ?? "Cloudinary upload failed.");
  }
  return data.secure_url;
}

/**
 * Fashions-style upload: same base64 data URI in, secure_url out — but
 * exactly the way the fashions project's UploadImage.js does it:
 * overwrite + invalidate, resource_type auto, and NO folder (the image
 * lands in the Cloudinary root). Same signed-REST mechanism as above,
 * only the signed params differ.
 */
export async function uploadImageToCloudinaryNoFolder(
  dataUri: string
): Promise<string> {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME!;
  const apiKey = process.env.CLOUDINARY_API_KEY!;
  const apiSecret = process.env.CLOUDINARY_API_SECRET!;

  const timestamp = Math.floor(Date.now() / 1000);
  // Signed upload: signature = sha1(sorted "key=value" params + secret).
  const toSign = `invalidate=true&overwrite=true&timestamp=${timestamp}${apiSecret}`;
  const signature = crypto.createHash("sha1").update(toSign).digest("hex");

  const form = new FormData();
  form.append("file", dataUri);
  form.append("api_key", apiKey);
  form.append("timestamp", String(timestamp));
  form.append("overwrite", "true");
  form.append("invalidate", "true");
  form.append("signature", signature);

  const res = await fetch(
    `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/image/upload`,
    { method: "POST", body: form }
  );
  const data = (await res.json().catch(() => ({}))) as {
    secure_url?: string;
    error?: { message?: string };
  };
  if (!res.ok || !data.secure_url) {
    throw new Error(data.error?.message ?? "Cloudinary upload failed.");
  }
  return data.secure_url;
}
