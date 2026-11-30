import mongoose, { Schema, type Document, type Model } from "mongoose";

export interface IAddress {
  /** Optional label the customer gives it, e.g. "Home", "Office". */
  label: string;
  name: string;
  address: string;
  city: string;
  zip: string;
  country: string;
  phone: string;
  isDefault: boolean;
}

export interface IUser extends Document {
  name: string;
  email: string;
  passwordHash: string;
  role: "customer" | "administration" | "admin";
  /** URL of the profile photo (uploaded via /api/upload-image → Cloudinary). */
  profileImage: string;
  /** Date of birth, stored as an ISO date string (yyyy-mm-dd). */
  dob: string;
  gender: string;
  mobile: string;
  /** Saved default contact/address details (also used at checkout). */
  address: string;
  city: string;
  postcode: string;
  /** Saved delivery addresses — the customer picks one at checkout. */
  addresses: IAddress[];
  /** Points balance: 1 point = ৳1. Earned per product on order, spent at checkout. */
  pointsBalance: number;
  /** Admin sections an "administration" user may use (empty = legacy default set). */
  permissions: string[];
  /** Last payment method the customer chose to save ("Save Payment Method"). */
  preferredPaymentMethod: string;
  createdAt: Date;
}

const AddressSchema = new Schema<IAddress>(
  {
    label: { type: String, default: "" },
    name: { type: String, default: "" },
    address: { type: String, default: "" },
    city: { type: String, default: "" },
    zip: { type: String, default: "" },
    country: { type: String, default: "Bangladesh" },
    phone: { type: String, default: "" },
    isDefault: { type: Boolean, default: false },
  },
  { _id: true }
);

const UserSchema = new Schema<IUser>(
  {
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true, lowercase: true },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ["customer", "administration", "admin"], default: "customer" },
    profileImage: { type: String, default: "" },
    dob: { type: String, default: "" },
    gender: { type: String, default: "" },
    mobile: { type: String, default: "" },
    address: { type: String, default: "" },
    city: { type: String, default: "" },
    postcode: { type: String, default: "" },
    addresses: { type: [AddressSchema], default: [] },
    pointsBalance: { type: Number, default: 0 },
    permissions: { type: [String], default: [] },
    preferredPaymentMethod: { type: String, default: "" },
  },
  { timestamps: true }
);

export const User: Model<IUser> =
  mongoose.models.User ?? mongoose.model<IUser>("User", UserSchema);
