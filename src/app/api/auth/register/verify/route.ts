import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { OtpVerification } from "@/models/OtpVerification";
import { User } from "@/models/User";

export const dynamic = "force-dynamic";

const MAX_ATTEMPTS = 5;

function hashCode(code: string): string {
  return crypto.createHash("sha256").update(code).digest("hex");
}

/**
 * Step 2 of registration: the right 6-digit code creates the account.
 * Wrong codes count up (5 strikes = request a new code); an expired
 * code is gone; a correct code consumes the record — it can never be
 * reused, and no account is created without it.
 */
export async function POST(req: Request) {
  try {
    const { email, code } = await req.json();
    const cleanEmail = String(email ?? "").toLowerCase().trim();
    const cleanCode = String(code ?? "").trim();
    if (!cleanEmail.includes("@") || !/^\d{6}$/.test(cleanCode)) {
      return NextResponse.json({ error: "Enter the 6-digit code sent to your email." }, { status: 400 });
    }
    await connectDB();
    const pending = await OtpVerification.findOne({ email: cleanEmail });
    if (!pending) {
      return NextResponse.json(
        { error: "No verification in progress for this email. Request a code first." },
        { status: 400 }
      );
    }
    if (pending.expiresAt.getTime() < Date.now()) {
      await OtpVerification.deleteOne({ email: cleanEmail });
      return NextResponse.json({ error: "The code has expired. Request a new one." }, { status: 400 });
    }
    if (pending.attempts >= MAX_ATTEMPTS) {
      await OtpVerification.deleteOne({ email: cleanEmail });
      return NextResponse.json(
        { error: "Too many wrong attempts. Request a new code." },
        { status: 400 }
      );
    }
    if (pending.codeHash !== hashCode(cleanCode)) {
      await OtpVerification.updateOne({ email: cleanEmail }, { $inc: { attempts: 1 } });
      return NextResponse.json({ error: "Incorrect code. Please try again." }, { status: 400 });
    }
    // Code is right — create the account and consume the record.
    const existing = await User.findOne({ email: cleanEmail });
    if (existing) {
      await OtpVerification.deleteOne({ email: cleanEmail });
      return NextResponse.json({ error: "An account with this email already exists." }, { status: 409 });
    }
    await User.create({
      name: pending.name,
      email: cleanEmail,
      passwordHash: pending.passwordHash,
      role: "customer",
    });
    await OtpVerification.deleteOne({ email: cleanEmail });
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error("register OTP verify error", e);
    return NextResponse.json({ error: "Verification failed." }, { status: 500 });
  }
}
