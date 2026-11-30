import bcrypt from "bcryptjs";
import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions, getAuthContext } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { User } from "@/models/User";

export const dynamic = "force-dynamic";

function publicProfile(user: {
  name: string;
  email: string;
  role: string;
  profileImage?: string;
  dob?: string;
  gender?: string;
  mobile?: string;
  address?: string;
  city?: string;
  postcode?: string;
  pointsBalance?: number;
  preferredPaymentMethod?: string;
}) {
  return {
    name: user.name,
    email: user.email,
    role: user.role,
    profileImage: user.profileImage ?? "",
    dob: user.dob ?? "",
    gender: user.gender ?? "",
    mobile: user.mobile ?? "",
    address: user.address ?? "",
    city: user.city ?? "",
    postcode: user.postcode ?? "",
    pointsBalance: Math.max(0, Number(user.pointsBalance ?? 0) || 0),
    preferredPaymentMethod: user.preferredPaymentMethod ?? "",
  };
}

/**
 * GET /api/account/profile — the logged-in user's public profile
 * (never the password hash). The env-based main admin has no DB user
 * record, so it gets its session details back with empty profile fields.
 */
export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json({ error: "Please sign in." }, { status: 401 });
    }
    const ctx = await getAuthContext();
    if (ctx?.isEnvAdmin) {
      return NextResponse.json({
        profile: publicProfile({
          name: "Admin",
          email: session.user.email,
          role: "admin",
        }),
        isEnvAdmin: true,
      });
    }
    await connectDB();
    const user = await User.findOne({
      email: session.user.email.toLowerCase(),
    }).lean();
    if (!user) {
      return NextResponse.json({ error: "Account not found." }, { status: 404 });
    }
    return NextResponse.json({ profile: publicProfile(user) });
  } catch (e) {
    console.error("account profile get error", e);
    return NextResponse.json({ error: "Failed to load profile." }, { status: 500 });
  }
}

/**
 * PATCH /api/account/profile — update the logged-in user's own details.
 *
 * Mirrors the topzfashions edit-profile flow: name, dob, gender, mobile,
 * address fields and profileImage (the URL returned by /api/upload-image),
 * plus a password change (oldPassword must match, newPassword min 6,
 * bcrypt-hashed like registration). Email is NOT changeable here — it is
 * the account identity. Returns the updated public profile.
 */
export async function PATCH(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json({ error: "Please sign in." }, { status: 401 });
    }
    const ctx = await getAuthContext();
    if (ctx?.isEnvAdmin) {
      return NextResponse.json(
        {
          error:
            "The main admin account is managed from the server settings (.env.local), not from this page.",
        },
        { status: 400 }
      );
    }

    const body = await req.json().catch(() => ({}));
    await connectDB();
    const user = await User.findOne({
      email: session.user.email.toLowerCase(),
    });
    if (!user) {
      return NextResponse.json({ error: "Account not found." }, { status: 404 });
    }

    const str = (v: unknown, max = 200) =>
      typeof v === "string" ? v.trim().slice(0, max) : undefined;

    const name = str(body.name, 100);
    if (name !== undefined) {
      if (!name) {
        return NextResponse.json({ error: "Name cannot be empty." }, { status: 400 });
      }
      user.name = name;
    }
    const dob = str(body.dob, 20);
    if (dob !== undefined) {
      if (dob && !/^\d{4}-\d{2}-\d{2}$/.test(dob)) {
        return NextResponse.json(
          { error: "Date of birth must be a valid date." },
          { status: 400 }
        );
      }
      user.dob = dob;
    }
    const gender = str(body.gender, 20);
    if (gender !== undefined) {
      if (gender && !["Male", "Female", "Other"].includes(gender)) {
        return NextResponse.json({ error: "Please choose a gender." }, { status: 400 });
      }
      user.gender = gender;
    }
    const mobile = str(body.mobile, 30);
    if (mobile !== undefined) user.mobile = mobile;
    const address = str(body.address, 300);
    if (address !== undefined) user.address = address;
    const city = str(body.city, 100);
    if (city !== undefined) user.city = city;
    const postcode = str(body.postcode, 20);
    if (postcode !== undefined) user.postcode = postcode;
    const preferredPaymentMethod = str(body.preferredPaymentMethod, 20);
    if (preferredPaymentMethod !== undefined) {
      user.preferredPaymentMethod = ["COD", "bKash", "Nagad", "Rocket", "OnlineBanking", "Balance"].includes(
        preferredPaymentMethod
      )
        ? preferredPaymentMethod
        : "";
    }

    const profileImage = str(body.profileImage, 500);
    if (profileImage !== undefined) {
      if (profileImage && !/^https?:\/\/.+/.test(profileImage)) {
        return NextResponse.json(
          { error: "Profile photo must be a valid image URL." },
          { status: 400 }
        );
      }
      user.profileImage = profileImage;
    }

    // Password change — only when a new password is supplied.
    const newPassword = typeof body.newPassword === "string" ? body.newPassword : "";
    if (newPassword) {
      const oldPassword =
        typeof body.oldPassword === "string" ? body.oldPassword : "";
      if (!oldPassword) {
        return NextResponse.json(
          { error: "Enter your current password to set a new one." },
          { status: 400 }
        );
      }
      const ok = await bcrypt.compare(oldPassword, user.passwordHash);
      if (!ok) {
        return NextResponse.json(
          { error: "Your current password does not match." },
          { status: 400 }
        );
      }
      if (newPassword.length < 6) {
        return NextResponse.json(
          { error: "New password must be at least 6 characters." },
          { status: 400 }
        );
      }
      user.passwordHash = await bcrypt.hash(newPassword, 10);
    }

    await user.save();
    return NextResponse.json({ profile: publicProfile(user) });
  } catch (e) {
    console.error("account profile patch error", e);
    return NextResponse.json({ error: "Failed to save profile." }, { status: 500 });
  }
}
