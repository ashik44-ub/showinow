import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { isEmailConfigured, sendResetPasswordEmail } from "@/lib/mail";
import { User } from "@/models/User";
import { PasswordResetRequest } from "@/models/PasswordResetRequest";

export const dynamic = "force-dynamic";

/**
 * POST /api/auth/forgot-password { email }
 *
 * A secure random token is generated; ONLY its SHA-256 hash is stored,
 * valid for 1 hour, single-use.
 *
 * Two delivery paths, both kept:
 * 1. Email (when EMAIL_USER / EMAIL_PASS are configured): the reset link
 *    is emailed to the user directly.
 * 2. Admin fallback (always): the request also shows in
 *    Admin → Users & Roles ("Password Reset Requests"), where the admin
 *    can copy a fresh link / set a temporary password / dismiss.
 *    When email is not configured, this is the only path — the page
 *    message stays the same either way.
 *
 * The response is identical whether the email exists or not, so the
 * endpoint can never be used to probe which emails have accounts.
 * The env-based main admin account (ADMIN_EMAIL) cannot be reset this way
 * — its password lives in .env.local — so no request is created for it.
 */
export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}));
    const email = String(body.email ?? "")
      .toLowerCase()
      .trim();
    if (!email || !email.includes("@")) {
      // Same generic reply even for a bad address — nothing to learn here.
      return NextResponse.json({ ok: true });
    }

    await connectDB();

    // Env admin: same generic reply, no request created.
    const adminEmail = (process.env.ADMIN_EMAIL ?? "").toLowerCase().trim();
    if (adminEmail && email === adminEmail) {
      return NextResponse.json({ ok: true });
    }

    const user = await User.findOne({ email }).select("_id email").lean();
    if (!user) {
      return NextResponse.json({ ok: true });
    }

    // One active request per user — retire any earlier pending ones.
    await PasswordResetRequest.deleteMany({
      user: user._id,
      usedAt: null,
      handledAt: null,
    });

    const token = crypto.randomBytes(32).toString("hex");
    const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
    await PasswordResetRequest.create({
      user: user._id,
      email: user.email,
      tokenHash,
      expiresAt: new Date(Date.now() + 60 * 60 * 1000), // 1 hour
    });

    // Email delivery — best effort only. If sending fails (or email is
    // not configured), the admin-requests fallback above still applies,
    // and the user gets the same generic reply either way.
    if (isEmailConfigured()) {
      try {
        const origin =
          (process.env.NEXT_PUBLIC_SITE_URL ?? "").replace(/\/$/, "") ||
          new URL(req.url).origin;
        await sendResetPasswordEmail(
          user.email,
          `${origin}/reset-password?token=${token}`
        );
      } catch (e) {
        console.error("forgot-password email failed (admin fallback applies)", e);
      }
    } else {
      console.log("forgot-password: email not configured — admin fallback applies");
    }

    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error("forgot-password error", e);
    // Still generic — never leak whether the lookup failed.
    return NextResponse.json({ ok: true });
  }
}
