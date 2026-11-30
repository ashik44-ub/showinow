"use client";

import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import LoadingSpinner from "@/components/LoadingSpinner";
import { useCart } from "@/lib/store";
import { effectivePrice, type SaleDef } from "@/lib/sales";
import {
  DEFAULT_FREE_SHIPPING,
  DEFAULT_SHIPPING_RATES,
  formatPrice,
  formatTaka,
  isFreeShippingLive,
  paymentMethodLabel,
  shippingChargeFor,
  type DeliveryArea,
  type FreeShippingCampaign,
} from "@/lib/utils";

type PaymentMethod = "COD" | "bKash" | "Nagad" | "Rocket" | "OnlineBanking" | "Balance";

interface SavedAddress {
  id: string;
  label: string;
  name: string;
  address: string;
  city: string;
  zip: string;
  country: string;
  phone: string;
  isDefault: boolean;
}

const WALLET_METHODS: { key: "bKash" | "Nagad" | "Rocket"; label: string; color: string }[] = [
  { key: "bKash", label: "bKash", color: "#E2136E" },
  { key: "Nagad", label: "Nagad", color: "#F6921E" },
  { key: "Rocket", label: "Rocket", color: "#8C3494" },
];

export default function CheckoutPage() {
  const { items, subtotal, clear } = useCart();
  const { data: session, status } = useSession();
  const router = useRouter();
  const [rates, setRates] = useState(DEFAULT_SHIPPING_RATES);
  const [freeShip, setFreeShip] = useState<FreeShippingCampaign>(DEFAULT_FREE_SHIPPING);
  const [deliveryArea, setDeliveryArea] = useState<DeliveryArea>("inside-dhaka");
  const [code, setCode] = useState("");
  const [coupon, setCoupon] = useState<{ code: string; type: "percent" | "fixed"; value: number; percent: number } | null>(null);
  const [couponMsg, setCouponMsg] = useState("");
  const [payment, setPayment] = useState<PaymentMethod>("COD");
  const [savePaymentMethod, setSavePaymentMethod] = useState(false);
  const [txnId, setTxnId] = useState("");
  // Mobile-wallet / online-banking payment proof: after sending the money
  // the customer submits the Transaction ID — the amount left to pay then
  // becomes ৳0.
  const [manualSubmitted, setManualSubmitted] = useState(false);
  const [submittedAmount, setSubmittedAmount] = useState(0);
  const [copied, setCopied] = useState(false);
  const copyText = async (num: string) => {
    try {
      await navigator.clipboard.writeText(num);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard unavailable — the number is still visible to copy by hand */
    }
  };
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [form, setForm] = useState({
    name: session?.user?.name ?? "",
    email: session?.user?.email ?? "",
    address: "",
    city: "",
    zip: "",
    country: "Bangladesh",
    phone: "",
  });

  // ---- Saved addresses ----
  const [addresses, setAddresses] = useState<SavedAddress[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState<string | null>(null);
  const [saveAddress, setSaveAddress] = useState(true);

  // ---- Points ----
  const [pointsBalance, setPointsBalance] = useState(0);
  const [pointsRate, setPointsRate] = useState(1);
  const [usePoints, setUsePoints] = useState(0);

  // ---- Payment settings (admin-managed): points rate + wallet numbers + bank details ----
  const [walletNumbers, setWalletNumbers] = useState({ bkash: "", nagad: "", rocket: "" });
  const [bankDetails, setBankDetails] = useState({ bankName: "", accountName: "", accountNumber: "", branch: "", routingNumber: "" });

  // ---- Live sales (for the sale-adjusted prices shown here) ----
  const [sales, setSales] = useState<SaleDef[]>([]);

  // Sale-adjusted price of one cart line. Legacy cart items (saved before
  // the sale system) may not carry originalPrice/category — then the item's
  // own price is the base and only slug-based picks can discount it.
  const salePriceOf = (it: { slug: string; price: number; originalPrice?: number; category?: string; subcategory?: string }) => {
    const base = it.originalPrice ?? it.price;
    const eff = effectivePrice(
      { slug: it.slug, category: it.category ?? "", subcategory: it.subcategory ?? null, price: base },
      sales
    );
    return eff.price;
  };
  const adjustedSubtotal = useMemo(
    () => items.reduce((sum, it) => sum + salePriceOf(it) * it.quantity, 0),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [items, sales]
  );
  const saleSavings = Math.max(0, subtotal - adjustedSubtotal);

  const discount = coupon
    ? coupon.type === "fixed"
      ? Math.min(coupon.value, adjustedSubtotal)
      : Math.round((adjustedSubtotal * coupon.percent) / 100)
    : 0;
  // Free shipping: ৳0 only when the campaign is live and EVERY cart item is
  // covered. The server re-computes this from the same rules on order place.
  const itemCovered = (slug: string) =>
    isFreeShippingLive(freeShip) &&
    (freeShip.allProducts || freeShip.productSlugs.includes(slug));
  const isFreeShipping =
    items.length > 0 && items.every((i) => itemCovered(i.slug));
  const shipping = isFreeShipping ? 0 : shippingChargeFor(deliveryArea, rates);
  const totalBeforePoints = Math.max(0, adjustedSubtotal - discount + shipping);
  // Points are worth the admin-managed rate (default 1 point = ৳1).
  // The discount is rounded to whole Taka — /api/orders rounds the same
  // way, so the payable total always matches the server.
  const pointsToCover = Math.ceil(totalBeforePoints / pointsRate);
  // Balance pays the whole order with points; otherwise the typed amount.
  const pointsUsed =
    payment === "Balance"
      ? Math.min(pointsBalance, pointsToCover)
      : Math.max(0, Math.min(usePoints, pointsBalance, pointsToCover));
  const pointsDiscount = Math.min(Math.round(pointsUsed * pointsRate), totalBeforePoints);
  const balanceCoversAll = Math.round(pointsBalance * pointsRate) >= totalBeforePoints && totalBeforePoints > 0;
  const total = Math.max(0, totalBeforePoints - pointsDiscount);

  // Checkout is for logged-in users only: a guest landing here is sent
  // to the login page and comes back after signing in (callbackUrl).
  // The cart lives in localStorage, so it survives the round trip.
  useEffect(() => {
    if (status === "unauthenticated") router.replace("/login?callbackUrl=/checkout");
  }, [status, router]);

  // Admin-managed delivery rates + free-shipping campaign — the server
  // re-computes shipping from these same rules when the order is placed,
  // so the totals always match.
  useEffect(() => {
    fetch("/api/shipping")
      .then((r) => r.json())
      .then((d) => {
        if (typeof d.insideDhaka === "number" && typeof d.outsideDhaka === "number") {
          setRates({ insideDhaka: d.insideDhaka, outsideDhaka: d.outsideDhaka });
        }
        if (d.freeShipping) {
          setFreeShip({
            active: !!d.freeShipping.active,
            endsAt: d.freeShipping.endsAt ?? null,
            allProducts: !!d.freeShipping.allProducts,
            productSlugs: Array.isArray(d.freeShipping.productSlugs) ? d.freeShipping.productSlugs : [],
          });
        }
      })
      .catch(() => {});
  }, []);

  // Admin-managed payment settings: points rate + wallet numbers + bank details.
  useEffect(() => {
    fetch("/api/payment-settings")
      .then((r) => r.json())
      .then((d) => {
        if (typeof d.pointsRate === "number" && d.pointsRate > 0) setPointsRate(d.pointsRate);
        if (d.walletNumbers) {
          setWalletNumbers({
            bkash: String(d.walletNumbers.bkash ?? ""),
            nagad: String(d.walletNumbers.nagad ?? ""),
            rocket: String(d.walletNumbers.rocket ?? ""),
          });
        }
        if (d.bankDetails) {
          setBankDetails({
            bankName: String(d.bankDetails.bankName ?? ""),
            accountName: String(d.bankDetails.accountName ?? ""),
            accountNumber: String(d.bankDetails.accountNumber ?? ""),
            branch: String(d.bankDetails.branch ?? ""),
            routingNumber: String(d.bankDetails.routingNumber ?? ""),
          });
        }
      })
      .catch(() => {});
  }, []);

  // Live sales (display only — /api/orders re-prices from the DB).
  useEffect(() => {
    fetch("/api/sales")
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d.sales)) setSales(d.sales);
      })
      .catch(() => {});
  }, []);

  // Saved addresses + points balance, once signed in.
  useEffect(() => {
    if (status !== "authenticated") return;
    fetch("/api/account/addresses")
      .then((r) => r.json())
      .then((d) => {
        if (!Array.isArray(d.addresses)) return;
        setAddresses(d.addresses);
        const def = d.addresses.find((a: SavedAddress) => a.isDefault) ?? d.addresses[0];
        if (def) {
          setSelectedAddressId(def.id);
          setForm((f) => ({
            ...f,
            name: def.name || f.name,
            address: def.address,
            city: def.city,
            zip: def.zip,
            country: def.country || "Bangladesh",
            phone: def.phone,
          }));
          setSaveAddress(false);
        }
      })
      .catch(() => {});
    fetch("/api/account/points")
      .then((r) => r.json())
      .then((d) => {
        if (typeof d.pointsBalance === "number") setPointsBalance(d.pointsBalance);
        if (typeof d.pointsRate === "number" && d.pointsRate > 0) setPointsRate(d.pointsRate);
      })
      .catch(() => {});
  }, [status]);

  // Preferred payment method (saved earlier) pre-selects the method.
  useEffect(() => {
    if (status !== "authenticated") return;
    fetch("/api/account/profile")
      .then((r) => r.json())
      .then((d) => {
        const m = d?.profile?.preferredPaymentMethod;
        if (m === "COD" || m === "bKash" || m === "Nagad" || m === "Rocket" || m === "OnlineBanking" || m === "Balance") {
          setPayment(m);
        }
      })
      .catch(() => {});
  }, [status]);

  const pickAddress = (a: SavedAddress) => {
    setSelectedAddressId(a.id);
    setSaveAddress(false);
    setForm((f) => ({
      ...f,
      name: a.name || f.name,
      address: a.address,
      city: a.city,
      zip: a.zip,
      country: a.country || "Bangladesh",
      phone: a.phone,
    }));
  };

  const deleteAddress = async (a: SavedAddress) => {
    if (!confirm(`Delete this saved address?\n${a.address}, ${a.city} ${a.zip}`)) return;
    const res = await fetch(`/api/account/addresses?id=${encodeURIComponent(a.id)}`, { method: "DELETE" });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      alert(data.error ?? "Could not delete this address.");
      return;
    }
    const remaining: SavedAddress[] = Array.isArray(data.addresses) ? data.addresses : [];
    setAddresses(remaining);
    if (selectedAddressId === a.id) {
      const next = remaining[0];
      if (next) pickAddress(next);
      else {
        setSelectedAddressId(null);
        setSaveAddress(true);
        setForm((f) => ({ ...f, address: "", city: "", zip: "", phone: "" }));
      }
    }
  };

  const applyCoupon = async () => {
    const res = await fetch("/api/coupons/validate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code, subtotal: adjustedSubtotal }),
    });
    const data = await res.json();
    if (!res.ok) {
      setCoupon(null);
      setCouponMsg(data.error ?? "Invalid coupon.");
      return;
    }
    setCoupon(data);
    setCouponMsg(
      data.type === "fixed"
        ? `Coupon ${data.code} applied — ${formatPrice(data.value)} off!`
        : `Coupon ${data.code} applied — ${data.percent}% off!`
    );
  };

  const placeOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (items.length === 0) {
      setError("Your cart is empty.");
      return;
    }
    if (payment === "Balance" && !balanceCoversAll) {
      setError("Your points balance does not cover the full order total.");
      return;
    }
    setBusy(true);
    const res = await fetch("/api/orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        customerName: form.name,
        customerEmail: form.email,
        items: items.map((i) => ({ slug: i.slug, quantity: i.quantity, variant: i.variant })),
        couponCode: coupon?.code,
        paymentMethod: payment,
        paymentTxnId: payment === "bKash" || payment === "Nagad" || payment === "Rocket" || payment === "OnlineBanking" ? txnId : undefined,
        pointsUsed,
        savePaymentMethod,
        saveAddress,
        deliveryArea,
        shippingAddress: {
          address: form.address,
          city: form.city,
          zip: form.zip,
          country: form.country,
          phone: form.phone,
        },
      }),
    });
    const data = await res.json();
    setBusy(false);
    if (!res.ok) {
      setError(data.error ?? "Failed to place order.");
      return;
    }
    clear();
    router.push(`/order-success?order=${data.orderNumber}`);
  };

  if (status !== "authenticated") {
    return (
      <div className="mx-auto max-w-3xl px-4 py-20">
        <LoadingSpinner label="Checking your login..." />
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-20 text-center">
        <p className="text-lg text-zinc-500">Your cart is empty — add something first.</p>
        <a href="/shop" className="mt-4 inline-block rounded-full bg-orange-600 px-6 py-3 text-sm font-bold text-white">Go Shopping →</a>
      </div>
    );
  }

  const isWallet = payment === "bKash" || payment === "Nagad" || payment === "Rocket";
  const isOnlineBanking = payment === "OnlineBanking";
  const isManualPayment = isWallet || isOnlineBanking;
  // The manual payment counts as submitted only for the current method and
  // the current total — if the total changes (points, coupon, cart), the
  // submitted state drops and the customer submits again with the same ID.
  const manualPaid =
    isManualPayment && manualSubmitted && submittedAmount === total && txnId.trim() !== "";
  const payableNow = manualPaid ? 0 : total;

  // Switching the payment method clears a manual-payment submission (it
  // belonged to the previous method).
  useEffect(() => {
    setManualSubmitted(false);
  }, [payment]);

  // Shared Transaction-ID submit UI for the manual methods (mobile wallet
  // and online banking): after sending the money the customer submits the
  // Transaction ID, and the amount left to pay becomes ৳0.
  const renderManualPaymentDetails = (detailsNode: React.ReactNode) =>
    manualPaid ? (
      <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3">
        <p className="text-sm font-bold text-emerald-700">✓ Payment submitted</p>
        <p className="mt-1 text-sm text-emerald-800">
          You paid <b>{formatPrice(total)}</b> via {paymentMethodLabel(payment)}.
        </p>
        <p className="mt-1 text-xs text-emerald-700">
          Transaction ID: <span className="font-mono font-bold">{txnId}</span>
        </p>
        <p className="mt-1 text-xs font-bold text-emerald-700">Amount to pay now: ৳0</p>
        <button
          type="button"
          onClick={() => setManualSubmitted(false)}
          className="mt-2 rounded-full border border-emerald-300 px-3 py-1 text-xs font-bold text-emerald-700"
        >
          Edit Transaction ID
        </button>
      </div>
    ) : (
      <>
        {detailsNode}
        <input
          value={txnId}
          onChange={(e) => setTxnId(e.target.value)}
          placeholder={`${paymentMethodLabel(payment)} Transaction ID`}
          className="mt-2 w-full rounded-lg border bg-white px-3 py-2.5 text-sm outline-none focus:border-orange-500"
        />
        <button
          type="button"
          disabled={!txnId.trim()}
          onClick={() => {
            setSubmittedAmount(total);
            setManualSubmitted(true);
          }}
          className="mt-2 w-full rounded-full bg-emerald-600 py-2.5 text-sm font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
        >
          Submit Transaction ID
        </button>
        <p className="mt-2 text-xs text-zinc-500">
          Submitting marks this order as paid — the amount to pay becomes ৳0. You can also place the order without submitting.
        </p>
      </>
    );

  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <h1 className="text-3xl font-black">Checkout</h1>
      <form onSubmit={placeOrder} className="mt-6 grid gap-8 lg:grid-cols-[1fr_360px]">
        <div className="space-y-6">
          <section className="rounded-2xl border border-zinc-100 bg-white p-6 shadow-sm">
            <h2 className="text-lg font-bold">Shipping Information</h2>
            {addresses.length > 0 && (
              <div className="mt-4 space-y-2">
                {addresses.map((a) => (
                  <label
                    key={a.id}
                    className={`flex cursor-pointer items-start gap-3 rounded-xl border p-4 ${selectedAddressId === a.id ? "border-orange-600 bg-orange-50" : ""}`}
                  >
                    <input
                      type="radio"
                      name="savedAddress"
                      checked={selectedAddressId === a.id}
                      onChange={() => pickAddress(a)}
                      className="mt-1"
                    />
                    <span className="flex-1">
                      <b>
                        {a.label || "Saved address"}
                        {a.isDefault && <span className="ml-2 rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-700">Default</span>}
                      </b>
                      <br />
                      <span className="text-sm text-zinc-500">
                        {a.name ? `${a.name}, ` : ""}{a.address}, {a.city} {a.zip}
                        {a.phone ? ` — ${a.phone}` : ""}
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        void deleteAddress(a);
                      }}
                      className="shrink-0 rounded-full border border-red-200 px-3 py-1 text-xs font-bold text-red-600 hover:bg-red-50"
                    >
                      Delete
                    </button>
                  </label>
                ))}
                <label
                  className={`flex cursor-pointer items-center gap-3 rounded-xl border p-4 ${selectedAddressId === null ? "border-orange-600 bg-orange-50" : ""}`}
                >
                  <input
                    type="radio"
                    name="savedAddress"
                    checked={selectedAddressId === null}
                    onChange={() => {
                      setSelectedAddressId(null);
                      setSaveAddress(true);
                      setForm((f) => ({ ...f, address: "", city: "", zip: "", phone: "" }));
                    }}
                  />
                  <span><b>Use a new address</b></span>
                </label>
              </div>
            )}
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Full name" className="rounded-lg border px-3 py-2.5 text-sm outline-none focus:border-orange-500" />
              <input required type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="Email" className="rounded-lg border px-3 py-2.5 text-sm outline-none focus:border-orange-500" />
              <input required value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} placeholder="Street address" className="rounded-lg border px-3 py-2.5 text-sm outline-none focus:border-orange-500 sm:col-span-2" />
              <input required value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} placeholder="City" className="rounded-lg border px-3 py-2.5 text-sm outline-none focus:border-orange-500" />
              <input required value={form.zip} onChange={(e) => setForm({ ...form, zip: e.target.value })} placeholder="ZIP / Postal code" className="rounded-lg border px-3 py-2.5 text-sm outline-none focus:border-orange-500" />
              <input value={form.country} onChange={(e) => setForm({ ...form, country: e.target.value })} placeholder="Country" className="rounded-lg border px-3 py-2.5 text-sm outline-none focus:border-orange-500" />
              <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="Phone (optional)" className="rounded-lg border px-3 py-2.5 text-sm outline-none focus:border-orange-500" />
            </div>
            {selectedAddressId === null && (
              <label className="mt-3 flex cursor-pointer items-center gap-2 text-sm text-zinc-600">
                <input type="checkbox" checked={saveAddress} onChange={(e) => setSaveAddress(e.target.checked)} />
                Save this address for next time
              </label>
            )}
            <h3 className="mt-5 text-sm font-bold">Delivery area</h3>
            <div className="mt-2 grid gap-3 sm:grid-cols-2">
              <label className={`flex cursor-pointer items-center gap-3 rounded-xl border p-4 ${deliveryArea === "inside-dhaka" ? "border-orange-600 bg-orange-50" : ""}`}>
                <input type="radio" name="deliveryArea" checked={deliveryArea === "inside-dhaka"} onChange={() => setDeliveryArea("inside-dhaka")} />
                <span><b>Inside Dhaka</b><br /><span className="text-sm text-zinc-500">Delivery charge {formatTaka(rates.insideDhaka)}</span></span>
              </label>
              <label className={`flex cursor-pointer items-center gap-3 rounded-xl border p-4 ${deliveryArea === "outside-dhaka" ? "border-orange-600 bg-orange-50" : ""}`}>
                <input type="radio" name="deliveryArea" checked={deliveryArea === "outside-dhaka"} onChange={() => setDeliveryArea("outside-dhaka")} />
                <span><b>Outside Dhaka</b><br /><span className="text-sm text-zinc-500">Delivery charge {formatTaka(rates.outsideDhaka)}</span></span>
              </label>
            </div>
          </section>

          <section className="rounded-2xl border border-zinc-100 bg-white p-6 shadow-sm">
            <h2 className="text-lg font-bold">Payment Method</h2>
            <div className="mt-4 space-y-3">
              <label className={`flex cursor-pointer items-center gap-3 rounded-xl border p-4 ${payment === "COD" ? "border-orange-600 bg-orange-50" : ""}`}>
                <input type="radio" name="payment" checked={payment === "COD"} onChange={() => setPayment("COD")} />
                <span><b>Cash on Delivery</b><br /><span className="text-sm text-zinc-500">Pay when your order arrives.</span></span>
              </label>
              {payment === "COD" && (
                <label className="ml-9 flex cursor-pointer items-center gap-2 text-sm text-zinc-600">
                  <input type="checkbox" checked={savePaymentMethod} onChange={(e) => setSavePaymentMethod(e.target.checked)} />
                  Save this payment method for next time
                </label>
              )}

              <div className={`rounded-xl border p-4 ${isWallet ? "border-orange-600 bg-orange-50/50" : ""}`}>
                <p className="text-sm font-bold">Mobile Wallet</p>
                <div className="mt-3 grid grid-cols-3 gap-2">
                  {WALLET_METHODS.map((w) => (
                    <button
                      key={w.key}
                      type="button"
                      onClick={() => setPayment(w.key)}
                      className={`rounded-xl border-2 px-2 py-3 text-sm font-black ${payment === w.key ? "border-zinc-900 bg-white" : "border-zinc-200 bg-white"}`}
                      style={{ color: w.color }}
                    >
                      {w.label}
                    </button>
                  ))}
                </div>
                {isWallet && (
                  <div className="mt-3">
                    {renderManualPaymentDetails(
                      (() => {
                        const num = walletNumbers[payment.toLowerCase() as keyof typeof walletNumbers];
                        return num ? (
                          <div className="rounded-xl border border-zinc-200 bg-white p-3">
                            <p className="text-sm">
                              Send <b>{formatPrice(total)}</b> to this {paymentMethodLabel(payment)} number (Send Money):
                            </p>
                            <div className="mt-2 flex items-center gap-2">
                              <span className="flex-1 rounded-lg bg-zinc-50 px-3 py-2 text-lg font-black tracking-wide">
                                {num}
                              </span>
                              <button
                                type="button"
                                onClick={() => copyText(num)}
                                className="shrink-0 rounded-lg bg-zinc-900 px-3 py-2 text-xs font-bold text-white"
                              >
                                {copied ? "Copied ✓" : "Copy"}
                              </button>
                            </div>
                            <p className="mt-2 text-xs text-zinc-500">
                              After sending, enter the Transaction ID below and submit it — the amount to pay becomes ৳0.
                            </p>
                          </div>
                        ) : (
                          <p className="text-xs text-zinc-500">
                            Pay with {paymentMethodLabel(payment)} after placing the order and enter the Transaction ID below (optional — you can also add it later).
                          </p>
                        );
                      })()
                    )}
                  </div>
                )}
              </div>

              <div className={`rounded-xl border p-4 ${isOnlineBanking ? "border-orange-600 bg-orange-50/50" : ""}`}>
                <button type="button" onClick={() => setPayment("OnlineBanking")} className="flex w-full items-center gap-3 text-left">
                  <input type="radio" name="payment" checked={isOnlineBanking} readOnly />
                  <span><b>Online Banking</b><br /><span className="text-sm text-zinc-500">Pay via NPSB / online bank transfer to our bank account.</span></span>
                </button>
                {isOnlineBanking && (
                  <div className="mt-3">
                    {renderManualPaymentDetails(
                      bankDetails.accountNumber ? (
                        <div className="rounded-xl border border-zinc-200 bg-white p-3">
                          <p className="text-sm">
                            Send <b>{formatPrice(total)}</b> to this bank account (NPSB transfer):
                          </p>
                          <div className="mt-2 space-y-1 text-sm">
                            {bankDetails.bankName && (
                              <p><span className="text-zinc-500">Bank:</span> <b>{bankDetails.bankName}</b></p>
                            )}
                            {bankDetails.accountName && (
                              <p><span className="text-zinc-500">Account name:</span> <b>{bankDetails.accountName}</b></p>
                            )}
                            <div className="flex items-center gap-2">
                              <span className="shrink-0 text-zinc-500">Account no:</span>
                              <span className="flex-1 rounded-lg bg-zinc-50 px-3 py-2 text-base font-black tracking-wide">
                                {bankDetails.accountNumber}
                              </span>
                              <button
                                type="button"
                                onClick={() => copyText(bankDetails.accountNumber)}
                                className="shrink-0 rounded-lg bg-zinc-900 px-3 py-2 text-xs font-bold text-white"
                              >
                                {copied ? "Copied ✓" : "Copy"}
                              </button>
                            </div>
                            {bankDetails.branch && (
                              <p><span className="text-zinc-500">Branch:</span> <b>{bankDetails.branch}</b></p>
                            )}
                            {bankDetails.routingNumber && (
                              <p><span className="text-zinc-500">Routing no:</span> <b>{bankDetails.routingNumber}</b></p>
                            )}
                          </div>
                          <p className="mt-2 text-xs text-zinc-500">
                            After sending, enter the Transaction ID below and submit it — the amount to pay becomes ৳0.
                          </p>
                        </div>
                      ) : (
                        <p className="text-xs text-zinc-500">
                          Online bank transfer — the shop&apos;s bank details are not set yet. You can still place the order and enter the Transaction ID once the admin shares the account details.
                        </p>
                      )
                    )}
                  </div>
                )}
              </div>

              <label className={`flex cursor-pointer items-center gap-3 rounded-xl border p-4 ${payment === "Balance" ? "border-orange-600 bg-orange-50" : ""} ${!balanceCoversAll ? "opacity-60" : ""}`}>
                <input
                  type="radio"
                  name="payment"
                  checked={payment === "Balance"}
                  disabled={!balanceCoversAll}
                  onChange={() => setPayment("Balance")}
                />
                <span>
                  <b>aatrend Balance</b> <span className="text-sm font-bold text-amber-600">({pointsBalance} points)</span>
                  <br />
                  <span className="text-sm text-zinc-500">
                    {balanceCoversAll
                      ? `Pay this whole order with your points (1 point = ৳${pointsRate}).`
                      : totalBeforePoints > 0
                        ? `You need ${Math.ceil((totalBeforePoints - Math.round(pointsBalance * pointsRate)) / pointsRate)} more points to pay with Balance.`
                        : "Earn points on orders, then pay with them."}
                  </span>
                </span>
              </label>
            </div>

            {payment !== "Balance" && pointsBalance > 0 && (
              <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4">
                <div className="flex items-center justify-between gap-3">
                  <p className="text-sm font-bold">Use your points <span className="text-amber-600">({pointsBalance} available, 1 point = ৳{pointsRate})</span></p>
                  <button
                    type="button"
                    onClick={() => setUsePoints(Math.min(pointsBalance, pointsToCover))}
                    className="rounded-full bg-zinc-900 px-3 py-1 text-xs font-bold text-white"
                  >
                    Use max
                  </button>
                </div>
                <input
                  type="number"
                  min={0}
                  max={Math.min(pointsBalance, pointsToCover)}
                  value={usePoints}
                  onChange={(e) => setUsePoints(Math.max(0, Math.min(Number(e.target.value) || 0, pointsBalance, pointsToCover)))}
                  className="mt-2 w-full rounded-lg border bg-white px-3 py-2.5 text-sm outline-none focus:border-orange-500"
                  placeholder="Points to use"
                />
                {usePoints > 0 && (
                  <p className="mt-2 text-xs font-semibold text-amber-700">
                    {usePoints} points = {formatPrice(Math.round(usePoints * pointsRate))} off
                  </p>
                )}
              </div>
            )}
          </section>

          {error && <p className="rounded-xl bg-red-50 p-4 text-sm text-red-600">{error}</p>}
          <button disabled={busy} className="w-full rounded-full bg-orange-600 py-4 text-base font-bold text-white hover:bg-orange-700 disabled:opacity-50">
            {busy ? "Placing order..." : `Confirm the order — ${formatPrice(payableNow)}`}
          </button>
          {manualPaid && (
            <p className="text-center text-sm font-semibold text-emerald-700">✓ You paid {formatPrice(total)} via {paymentMethodLabel(payment)} (Txn: {txnId}) — nothing more to pay.</p>
          )}
          {pointsUsed > 0 && (
            <p className="text-center text-sm text-amber-700">You&apos;ll use {pointsUsed} points ({formatPrice(pointsDiscount)} off) on this order.</p>
          )}
        </div>
        <aside className="h-fit rounded-2xl border border-zinc-100 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-bold">Checkout Summary</h2>
          <ul className="mt-4 space-y-3">
            {items.map((it) => {
              const sp = salePriceOf(it);
              return (
                <li key={`${it.slug}-${it.variant ?? ""}`} className="flex items-center gap-3 text-sm">
                  <img src={it.image} alt={it.name} className="h-12 w-12 rounded-lg object-cover" />
                  <span className="flex-1">
                    {it.name} × {it.quantity}
                    {sp < (it.originalPrice ?? it.price) && (
                      <span className="ml-2 rounded-full bg-red-100 px-2 py-0.5 text-[11px] font-bold text-red-700">Sale</span>
                    )}
                    {itemCovered(it.slug) && (
                      <span className="ml-2 rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-700">
                        🚚 Free shipping
                      </span>
                    )}
                  </span>
                  <span className="text-right">
                    {sp < (it.originalPrice ?? it.price) && (
                      <span className="mr-2 text-xs text-zinc-400 line-through">{formatPrice((it.originalPrice ?? it.price) * it.quantity)}</span>
                    )}
                    <b>{formatPrice(sp * it.quantity)}</b>
                  </span>
                </li>
              );
            })}
          </ul>
          <div className="mt-4 space-y-2 border-t pt-4 text-sm">
            <div className="flex justify-between"><span>Subtotal</span><span>{formatPrice(adjustedSubtotal)}</span></div>
            {saleSavings > 0 && <div className="flex justify-between text-red-600"><span>Sale savings</span><span>−{formatPrice(saleSavings)}</span></div>}
            {discount > 0 && <div className="flex justify-between text-green-600"><span>Discount ({coupon?.code})</span><span>−{formatPrice(discount)}</span></div>}
            <div className="flex justify-between">
              <span>Shipping ({deliveryArea === "inside-dhaka" ? "Inside Dhaka" : "Outside Dhaka"})</span>
              <span className={isFreeShipping ? "font-bold text-emerald-600" : ""}>
                {isFreeShipping ? "FREE 🚚" : formatTaka(shipping)}
              </span>
            </div>
            {isFreeShipping && (
              <p className="text-xs text-emerald-600">🎁 Free shipping campaign applied — every item in this order is covered.</p>
            )}
            {!isFreeShipping && isFreeShippingLive(freeShip) && items.some((i) => itemCovered(i.slug)) && (
              <p className="text-xs text-zinc-500">
                Some items in this cart ship free, but the order has non-covered items too — normal delivery
                rates apply. Remove the non-covered items to get free shipping.
              </p>
            )}
            {pointsUsed > 0 && (
              <div className="flex justify-between text-amber-700"><span>Points used ({pointsUsed} points)</span><span>−{formatPrice(pointsDiscount)}</span></div>
            )}
            {manualPaid && (
              <div className="flex justify-between text-emerald-700"><span>Paid via {paymentMethodLabel(payment)} ({txnId})</span><span>−{formatPrice(total)}</span></div>
            )}
            <div className="flex justify-between border-t pt-2 text-base font-black"><span>Total / Payable</span><span className={manualPaid ? "text-emerald-600" : ""}>{formatPrice(payableNow)}</span></div>
            {saleSavings + discount > 0 && (
              <p className="text-right text-xs font-bold text-green-600">You&apos;re saving {formatPrice(saleSavings + discount)}</p>
            )}
          </div>
          <div className="mt-4 flex gap-2">
            <input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="Coupon code" className="w-full rounded-lg border px-3 py-2 text-sm uppercase outline-none" />
            <button type="button" onClick={applyCoupon} className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-bold text-white">Apply</button>
          </div>
          {couponMsg && <p className={`mt-2 text-xs ${coupon ? "text-green-600" : "text-red-500"}`}>{couponMsg}</p>}
        </aside>
      </form>
    </div>
  );
}
