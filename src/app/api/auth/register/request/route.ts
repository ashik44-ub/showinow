import bcrypt from "bcryptjs";
import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { isEmailConfigured, sendVerificationCodeEmail } from "@/lib/mail";
import { OtpVerification } from "@/models/OtpVerification";
import { User } from "@/models/User";

export const dynamic = "force-dynamic";

const CODE_TTL_MS = 10 * 60 * 1000; // 10 minutes
const RESEND_COOLDOWN_MS = 60 * 1000; // 60 seconds between codes

function hashCode(code: string): string {
  return crypto.createHash("sha256").update(code).digest("hex");
}

/**
 * Step 1 of registration: validate the details, store the pending
 * registration (password already hashed, code only as a hash), and
 * email the 6-digit code. The account itself is NOT created here —
 * only /api/auth/register/verify does that, with the right code.
 */
export async function POST(req: Request) {
  try {
    const { name, email, password } = await req.json();
    const cleanName = String(name ?? "").trim();
    const cleanEmail = String(email ?? "").toLowerCase().trim();
    if (!cleanName || !cleanEmail.includes("@") || !password || String(password).length < 6) {
      return NextResponse.json(
        { error: "Name, a valid email and a password of at least 6 characters are required." },
        { status: 400 }
      );
    }
    await connectDB();
    const existing = await User.findOne({ email: cleanEmail });
    if (existing) {
      return NextResponse.json({ error: "An account with this email already exists." }, { status: 409 });
    }
    // One code per minute per email — stops both accidents and floods.
    const pending = await OtpVerification.findOne({ email: cleanEmail });
    if (pending) {
      const waitMs = pending.lastSentAt.getTime() + RESEND_COOLDOWN_MS - Date.now();
      if (waitMs > 0) {
        return NextResponse.json(
          { error: `Please wait ${Math.ceil(waitMs / 1000)} seconds before requesting a new code.` },
          { status: 429 }
        );
      }
    }
    if (!isEmailConfigured()) {
      return NextResponse.json(
        { error: "Email sending is not set up on this site yet. Please contact the shop." },
        { status: 503 }
      );
    }
    const code = crypto.randomInt(100000, 1000000).toString();
    const passwordHash = await bcrypt.hash(String(password), 10);
    const now = new Date();
    await OtpVerification.findOneAndUpdate(
      { email: cleanEmail },
      {
        name: cleanName,
        passwordHash,
        codeHash: hashCode(code),
        attempts: 0,
        lastSentAt: now,
        expiresAt: new Date(now.getTime() + CODE_TTL_MS),
      },
      { upsert: true, new: true }
    );
    try {
      await sendVerificationCodeEmail(cleanEmail, code);
    } catch (e) {
      // The code never reached the user, so it must not linger: drop the
      // record so the next request starts clean instead of hitting the
      // cooldown with a code nobody can know.
      console.error("register OTP send error", e);
      await OtpVerification.deleteOne({ email: cleanEmail });
      return NextResponse.json(
        { error: "Could not send the verification email. Please try again." },
        { status: 500 }
      );
    }
    return NextResponse.json({ ok: true, email: cleanEmail });
  } catch (e) {
    console.error("register OTP request error", e);
    return NextResponse.json({ error: "Failed to send the verification code." }, { status: 500 });
  }
}
