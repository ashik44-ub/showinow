import mongoose, { Schema, type Document, type Model } from "mongoose";

/**
 * Audit trail for a customer's points balance. The balance itself lives on
 * User.pointsBalance (authoritative); these rows explain every movement:
 * earn (order placed), spend (points used at checkout), refund (points
 * returned when an order is cancelled), reversal (earned points removed
 * when an order is cancelled).
 */
export type PointTransactionType = "earn" | "spend" | "refund" | "reversal";

export interface IPointTransaction extends Document {
  userEmail: string;
  type: PointTransactionType;
  /** Positive number of points moved (direction comes from `type`). */
  points: number;
  orderNumber?: string;
  createdAt: Date;
}

const PointTransactionSchema = new Schema<IPointTransaction>(
  {
    userEmail: { type: String, required: true, lowercase: true, index: true },
    type: {
      type: String,
      enum: ["earn", "spend", "refund", "reversal"],
      required: true,
    },
    points: { type: Number, required: true, min: 0 },
    orderNumber: { type: String, default: "" },
  },
  { timestamps: true }
);

export const PointTransaction: Model<IPointTransaction> =
  mongoose.models.PointTransaction ??
  mongoose.model<IPointTransaction>("PointTransaction", PointTransactionSchema);
