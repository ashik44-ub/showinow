import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { User, type IAddress } from "@/models/User";

export const dynamic = "force-dynamic";

type AddressInput = Partial<IAddress> & { id?: string };

function cleanAddress(a: AddressInput) {
  return {
    label: String(a.label ?? "").trim().slice(0, 40),
    name: String(a.name ?? "").trim().slice(0, 100),
    address: String(a.address ?? "").trim().slice(0, 300),
    city: String(a.city ?? "").trim().slice(0, 100),
    zip: String(a.zip ?? "").trim().slice(0, 20),
    country: String(a.country ?? "Bangladesh").trim().slice(0, 60) || "Bangladesh",
    phone: String(a.phone ?? "").trim().slice(0, 30),
  };
}

function isValid(a: ReturnType<typeof cleanAddress>) {
  return !!a.address && !!a.city;
}

function sameAddress(a: IAddress, b: ReturnType<typeof cleanAddress>) {
  return (
    a.address.toLowerCase() === b.address.toLowerCase() &&
    a.city.toLowerCase() === b.city.toLowerCase() &&
    a.zip.toLowerCase() === b.zip.toLowerCase() &&
    (a.phone || "").toLowerCase() === (b.phone || "").toLowerCase()
  );
}

function toPlain(a: IAddress) {
  return {
    id: String((a as unknown as { _id?: unknown })._id ?? ""),
    label: a.label ?? "",
    name: a.name ?? "",
    address: a.address ?? "",
    city: a.city ?? "",
    zip: a.zip ?? "",
    country: a.country ?? "Bangladesh",
    phone: a.phone ?? "",
    isDefault: !!a.isDefault,
  };
}

async function getUser() {
  const session = await getServerSession(authOptions);
  const user = session?.user as { id?: string; email?: string } | undefined;
  if (!user?.email || user.id === "admin") return null;
  await connectDB();
  return User.findOne({ email: user.email.toLowerCase() });
}

/**
 * The old single address fields are the fallback: a customer who never
 * saved an address list still sees their existing address as the default.
 */
function legacyAsList(user: { name: string; address: string; city: string; postcode: string; mobile: string }): IAddress[] {
  if (!user.address || !user.city) return [];
  return [
    {
      label: "",
      name: user.name ?? "",
      address: user.address,
      city: user.city,
      zip: user.postcode ?? "",
      country: "Bangladesh",
      phone: user.mobile ?? "",
      isDefault: true,
    } as IAddress,
  ];
}

function syncLegacy(user: { address: string; city: string; postcode: string; mobile: string }, a: IAddress | null) {
  if (!a) return;
  user.address = a.address;
  user.city = a.city;
  user.postcode = a.zip;
  if (a.phone) user.mobile = a.phone;
}

export async function GET() {
  try {
    const user = await getUser();
    if (!user) return NextResponse.json({ error: "Please sign in." }, { status: 401 });
    const list = (user.addresses ?? []).length > 0 ? user.addresses : legacyAsList(user);
    return NextResponse.json({ addresses: list.map(toPlain) });
  } catch (e) {
    console.error("addresses get error", e);
    return NextResponse.json({ error: "Failed to load addresses." }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const user = await getUser();
    if (!user) return NextResponse.json({ error: "Please sign in." }, { status: 401 });
    const body = (await req.json()) as AddressInput;
    const clean = cleanAddress(body);
    if (!isValid(clean)) {
      return NextResponse.json({ error: "Address and city are required." }, { status: 400 });
    }
    // De-dupe: the same address twice is one address.
    const existing = (user.addresses ?? []).find((a) => sameAddress(a, clean));
    if (existing) {
      if (body.isDefault) {
        user.addresses.forEach((a) => {
          a.isDefault = String((a as unknown as { _id?: unknown })._id) === String((existing as unknown as { _id?: unknown })._id);
        });
        syncLegacy(user, existing);
        await user.save();
      }
      return NextResponse.json({ addresses: user.addresses.map(toPlain), id: String((existing as unknown as { _id?: unknown })._id ?? "") });
    }
    const makeDefault = !!body.isDefault || (user.addresses ?? []).length === 0;
    if (makeDefault) user.addresses.forEach((a) => (a.isDefault = false));
    user.addresses.push({ ...clean, isDefault: makeDefault } as IAddress);
    if (makeDefault) syncLegacy(user, user.addresses[user.addresses.length - 1]);
    await user.save();
    const added = user.addresses[user.addresses.length - 1];
    return NextResponse.json({
      addresses: user.addresses.map(toPlain),
      id: String((added as unknown as { _id?: unknown })._id ?? ""),
    });
  } catch (e) {
    console.error("addresses add error", e);
    return NextResponse.json({ error: "Failed to save address." }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  try {
    const user = await getUser();
    if (!user) return NextResponse.json({ error: "Please sign in." }, { status: 401 });
    const body = (await req.json()) as AddressInput;
    const id = String(body.id ?? "");
    if (!id) return NextResponse.json({ error: "Address id is required." }, { status: 400 });
    const target = (user.addresses ?? []).find(
      (a) => String((a as unknown as { _id?: unknown })._id) === id
    );
    if (!target) return NextResponse.json({ error: "Address not found." }, { status: 404 });
    // "Make default" only — no field changes.
    if (body.isDefault && !body.address && !body.city) {
      user.addresses.forEach((a) => {
        a.isDefault = String((a as unknown as { _id?: unknown })._id) === id;
      });
      syncLegacy(user, target);
      await user.save();
      return NextResponse.json({ addresses: user.addresses.map(toPlain) });
    }
    const clean = cleanAddress(body);
    if (!isValid(clean)) {
      return NextResponse.json({ error: "Address and city are required." }, { status: 400 });
    }
    Object.assign(target, clean);
    if (body.isDefault) {
      user.addresses.forEach((a) => {
        a.isDefault = String((a as unknown as { _id?: unknown })._id) === id;
      });
      syncLegacy(user, target);
    }
    await user.save();
    return NextResponse.json({ addresses: user.addresses.map(toPlain) });
  } catch (e) {
    console.error("addresses update error", e);
    return NextResponse.json({ error: "Failed to update address." }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const user = await getUser();
    if (!user) return NextResponse.json({ error: "Please sign in." }, { status: 401 });
    const id = new URL(req.url).searchParams.get("id") ?? "";
    if (!id) return NextResponse.json({ error: "Address id is required." }, { status: 400 });
    const before = user.addresses ?? [];
    const removed = before.find((a) => String((a as unknown as { _id?: unknown })._id) === id);
    user.addresses = before.filter((a) => String((a as unknown as { _id?: unknown })._id) !== id);
    if (removed?.isDefault && user.addresses.length > 0) {
      user.addresses[0].isDefault = true;
      syncLegacy(user, user.addresses[0]);
    }
    await user.save();
    return NextResponse.json({ addresses: user.addresses.map(toPlain) });
  } catch (e) {
    console.error("addresses delete error", e);
    return NextResponse.json({ error: "Failed to delete address." }, { status: 500 });
  }
}
