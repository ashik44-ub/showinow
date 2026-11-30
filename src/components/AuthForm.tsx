"use client";

import { signIn } from "next-auth/react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

export default function AuthForm({ mode }: { mode: "login" | "register" }) {
  const router = useRouter();
  const params = useSearchParams();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  // Registration is two steps: details first, then the 6-digit email code.
  const [step, setStep] = useState<1 | 2>(1);
  const [code, setCode] = useState("");
  const [resendIn, setResendIn] = useState(0);

  // Resend cooldown countdown (60s after each code).
  useEffect(() => {
    if (resendIn <= 0) return;
    const t = setTimeout(() => setResendIn((n) => n - 1), 1000);
    return () => clearTimeout(t);
  }, [resendIn]);

  const signInAndGo = async () => {
    const res = await signIn("credentials", { email, password, redirect: false });
    if (res?.error) {
      setError("Account created, but the automatic sign-in failed — please sign in.");
      return;
    }
    router.push(params.get("callbackUrl") || "/account");
    router.refresh();
  };

  const requestCode = async () => {
    setError("");
    setBusy(true);
    const res = await fetch("/api/auth/register/request", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, email, password }),
    });
    const data = await res.json();
    setBusy(false);
    if (!res.ok) {
      setError(data.error ?? "Failed to send the verification code.");
      return;
    }
    setStep(2);
    setCode("");
    setResendIn(60);
  };

  const verifyCode = async () => {
    setError("");
    setBusy(true);
    const res = await fetch("/api/auth/register/verify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, code }),
    });
    const data = await res.json();
    setBusy(false);
    if (!res.ok) {
      setError(data.error ?? "Verification failed.");
      return;
    }
    // Verified — the account now exists, so sign straight in.
    await signInAndGo();
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (mode === "register") {
      if (step === 1) {
        await requestCode();
      } else {
        await verifyCode();
      }
      return;
    }
    setBusy(true);
    const res = await signIn("credentials", { email, password, redirect: false });
    setBusy(false);
    if (res?.error) {
      setError("Invalid email or password.");
      return;
    }
    router.push(params.get("callbackUrl") || "/account");
    router.refresh();
  };

  return (
    <div className="mx-auto max-w-md px-4 py-16">
      <h1 className="text-center text-3xl font-black">
        {mode === "login" ? "Welcome Back" : step === 2 ? "Verify Your Email" : "Create Account"}
      </h1>
      <p className="mt-2 text-center text-sm text-zinc-500">
        {mode === "login"
          ? "Sign in to your aatrend account."
          : step === 2
            ? `We sent a 6-digit code to ${email}. It works for 10 minutes.`
            : "Join aatrend and start shopping."}
      </p>
      <form onSubmit={submit} className="mt-8 space-y-4 rounded-2xl border border-zinc-100 bg-white p-6 shadow-sm">
        {mode === "register" && step === 1 && (
          <>
            <div>
              <label className="mb-1 block text-sm font-medium">Full name</label>
              <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" className="w-full rounded-lg border px-3 py-2.5 text-sm outline-none focus:border-orange-500" />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium">Email</label>
              <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" className="w-full rounded-lg border px-3 py-2.5 text-sm outline-none focus:border-orange-500" />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium">Password</label>
              <input required type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" minLength={6} className="w-full rounded-lg border px-3 py-2.5 text-sm outline-none focus:border-orange-500" />
            </div>
          </>
        )}
        {mode === "register" && step === 2 && (
          <>
            <div>
              <label className="mb-1 block text-sm font-medium">Verification code</label>
              <input
                required
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                placeholder="6-digit code"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                className="w-full rounded-lg border px-3 py-2.5 text-center text-xl font-black tracking-[0.5em] outline-none focus:border-orange-500"
              />
              <p className="mt-1 text-xs text-zinc-500">
                Didn&apos;t get it? Check your spam folder, or{" "}
                <button
                  type="button"
                  disabled={resendIn > 0 || busy}
                  onClick={() => void requestCode()}
                  className="font-semibold text-orange-600 hover:underline disabled:text-zinc-400 disabled:no-underline"
                >
                  {resendIn > 0 ? `resend in ${resendIn}s` : "resend the code"}
                </button>
                .
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setStep(1);
                setError("");
              }}
              className="text-sm font-semibold text-orange-600 hover:underline"
            >
              ← Change name or email
            </button>
          </>
        )}
        {mode === "login" && (
          <>
            <div>
              <label className="mb-1 block text-sm font-medium">Email</label>
              <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" className="w-full rounded-lg border px-3 py-2.5 text-sm outline-none focus:border-orange-500" />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium">Password</label>
              <input required type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" className="w-full rounded-lg border px-3 py-2.5 text-sm outline-none focus:border-orange-500" />
              <p className="mt-1 text-right text-sm">
                <Link href="/forgot-password" className="font-semibold text-orange-600">Forgot password?</Link>
              </p>
            </div>
          </>
        )}
        {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">{error}</p>}
        <button disabled={busy} className="w-full rounded-full bg-orange-600 py-3 text-sm font-bold text-white hover:bg-orange-700 disabled:opacity-50">
          {busy
            ? "Please wait..."
            : mode === "login"
              ? "Sign In"
              : step === 2
                ? "Verify & Create Account"
                : "Send Verification Code"}
        </button>
        <p className="text-center text-sm text-zinc-500">
          {mode === "login" ? (
            <>No account yet? <Link href="/register" className="font-semibold text-orange-600">Register</Link></>
          ) : (
            <>Already have an account? <Link href="/login" className="font-semibold text-orange-600">Sign in</Link></>
          )}
        </p>
      </form>
    </div>
  );
}
