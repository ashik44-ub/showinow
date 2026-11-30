import mongoose, { Schema, type Document, type Model } from "mongoose";

/**
 * A pending registration waiting for its email code.
 *
 * The register form never creates the account directly: /api/auth/register/request
 * stores the (already hashed) password + a hashed 6-digit code here, and only
 * /api/auth/register/verify — with the right code — creates the User.
 * The code itself is never stored (SHA-256 hash only), expires in 10 minutes,
 * and the record is deleted on success, on expiry, or after 5 wrong tries.
 */
export interface IOtpVerification extends Document {
  email: string;
  name: string;
  passwordHash: string;
  codeHash: string;
  attempts: number;
  lastSentAt: Date;
  expiresAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const OtpVerificationSchema = new Schema<IOtpVerification>(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    name: { type: String, required: true, trim: true },
    passwordHash: { type: String, required: true },
    codeHash: { type: String, required: true },
    attempts: { type: Number, default: 0 },
    lastSentAt: { type: Date, required: true },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true }
);

// Stale records clean themselves up (MongoDB's TTL monitor runs ~every minute);
// the API still checks expiry explicitly, so this is only a safety net.
OtpVerificationSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const OtpVerification: Model<IOtpVerification> =
  mongoose.models.OtpVerification ??
  mongoose.model<IOtpVerification>("OtpVerification", OtpVerificationSchema);
