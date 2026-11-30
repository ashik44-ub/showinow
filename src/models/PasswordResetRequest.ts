import mongoose, { Schema, type Document, type Model, type Types } from "mongoose";

/**
 * Password reset request.
 *
 * Flow: a user asks for a reset on /forgot-password → we store ONLY the
 * SHA-256 hash of a random token (the raw token is never persisted), valid
 * for 1 hour, single-use. When email is configured (EMAIL_USER /
 * EMAIL_PASS), the reset link is emailed to the user; the request ALSO
 * always shows in Admin → Users & Roles, where the admin can copy a
 * fresh link and send it to the user (WhatsApp/phone), or set a temporary
 * password directly. When email is not configured, the admin path is the
 * only delivery.
 *
 * A request is "pending" while usedAt and handledAt are both null and
 * expiresAt is in the future.
 */
export interface IPasswordResetRequest extends Document {
  user: Types.ObjectId;
  email: string;
  tokenHash: string;
  expiresAt: Date;
  usedAt: Date | null;
  handledAt: Date | null;
  createdAt: Date;
}

const PasswordResetRequestSchema = new Schema<IPasswordResetRequest>(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", required: true },
    email: { type: String, required: true, lowercase: true },
    tokenHash: { type: String, required: true },
    expiresAt: { type: Date, required: true },
    usedAt: { type: Date, default: null },
    handledAt: { type: Date, default: null },
  },
  { timestamps: true }
);

// Expired requests are dropped automatically by MongoDB (TTL index).
PasswordResetRequestSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const PasswordResetRequest: Model<IPasswordResetRequest> =
  mongoose.models.PasswordResetRequest ??
  mongoose.model<IPasswordResetRequest>(
    "PasswordResetRequest",
    PasswordResetRequestSchema
  );
