"use client";

import { useEffect, useRef, useState } from "react";
import LoadingSpinner from "@/components/LoadingSpinner";

interface Profile {
  name: string;
  email: string;
  role: string;
  profileImage: string;
  dob: string;
  gender: string;
  mobile: string;
  address: string;
  city: string;
  postcode: string;
}

const inputCls =
  "w-full rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2.5 text-sm outline-none focus:border-orange-500 focus:bg-white";
const labelCls = "mb-1 block text-sm font-medium text-zinc-700";

/**
 * My Account — Personal Information (Rokomari-style layout, aatrend's own
 * data). Name, date of birth, gender, mobile, email (read-only — email
 * change is not implemented), profile photo with upload, password change.
 * Everything saves through PATCH /api/account/profile.
 */
export default function PersonalInfoPage() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [isEnvAdmin, setIsEnvAdmin] = useState(false);

  const [name, setName] = useState("");
  const [dob, setDob] = useState("");
  const [gender, setGender] = useState("");
  const [mobile, setMobile] = useState("");
  const [photoUrl, setPhotoUrl] = useState("");
  const [preview, setPreview] = useState("");
  const [uploadState, setUploadState] = useState<"idle" | "uploading" | "done" | "error">("idle");
  const [uploadError, setUploadError] = useState("");

  const [oldPassword, setOldPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [pointsBalance, setPointsBalance] = useState(0);
  const [pointsRate, setPointsRate] = useState(1);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    fetch("/api/account/points")
      .then((r) => r.json())
      .then((d) => {
        if (typeof d.pointsBalance === "number") setPointsBalance(d.pointsBalance);
        if (typeof d.pointsRate === "number" && d.pointsRate > 0) setPointsRate(d.pointsRate);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    fetch("/api/account/profile")
      .then((r) => r.json())
      .then((d) => {
        if (d.profile) {
          const p = d.profile as Profile;
          setProfile(p);
          setIsEnvAdmin(!!d.isEnvAdmin);
          setName(p.name);
          setDob(p.dob);
          setGender(p.gender);
          setMobile(p.mobile);
          setPhotoUrl(p.profileImage);
          setPreview(p.profileImage);
        } else {
          setError(d.error ?? "Failed to load your profile.");
        }
      })
      .catch(() => setError("Failed to load your profile."))
      .finally(() => setLoading(false));
  }, []);

  const onPickPhoto = (file: File | undefined) => {
    if (!file) return;
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) {
      setUploadError("Please choose a JPG, PNG or WebP photo.");
      setUploadState("error");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setUploadError("Photo is too large — please choose one under 5 MB.");
      setUploadState("error");
      return;
    }
    setUploadError("");
    const reader = new FileReader();
    reader.onload = async () => {
      const dataUri = String(reader.result ?? "");
      setPreview(dataUri); // instant local preview
      setUploadState("uploading");
      try {
        const res = await fetch("/api/upload-image", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ image: dataUri }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.url) {
          setUploadError(data.error ?? "Photo upload failed. Please try again.");
          setUploadState("error");
          return;
        }
        setPhotoUrl(data.url);
        setPreview(data.url);
        setUploadState("done");
      } catch {
        setUploadError("Photo upload failed. Please try again.");
        setUploadState("error");
      }
    };
    reader.readAsDataURL(file);
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage("");
    setError("");
    if (newPassword && newPassword !== confirmPassword) {
      setError("New passwords do not match.");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/account/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          dob,
          gender,
          mobile,
          profileImage: photoUrl,
          oldPassword: newPassword ? oldPassword : undefined,
          newPassword: newPassword || undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? "Could not save your profile.");
        return;
      }
      setProfile(data.profile as Profile);
      setOldPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setMessage("Your profile has been saved.");
    } catch {
      setError("Could not save your profile. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <LoadingSpinner label="Loading your profile..." />;
  }
  if (!profile) {
    return <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-600">{error || "Failed to load your profile."}</p>;
  }

  return (
    <div>
      <div className="flex flex-wrap items-baseline gap-3">
        <h1 className="text-2xl font-black">Personal Information</h1>
        <span className="text-sm font-semibold text-orange-600">Change Information</span>
      </div>

      {isEnvAdmin && (
        <p className="mt-4 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800">
          You are signed in as the main admin. The admin account is managed from the server
          settings (.env.local) — profile editing here is for customer accounts.
        </p>
      )}

      {/* Points balance — admin-managed rate, earned on orders, spent at checkout. */}
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-5 shadow-sm">
        <div>
          <p className="text-sm font-bold text-amber-800">Your points balance</p>
          <p className="mt-1 text-2xl font-black text-amber-700">{pointsBalance} points</p>
          <p className="mt-1 text-xs text-amber-700/80">1 point = ৳{pointsRate} (worth ৳{Math.round(pointsBalance * pointsRate)}). Earn points on every order, then spend them at checkout.</p>
        </div>
        <a href="/account/payments" className="rounded-full bg-zinc-900 px-4 py-2 text-xs font-bold text-white">Points history →</a>
      </div>

      <form onSubmit={save} className="mt-6 space-y-6">
        {/* Name / DOB / Gender */}
        <div className="rounded-2xl border border-zinc-100 bg-white p-5 shadow-sm">
          <div>
            <label htmlFor="pi-name" className={labelCls}>Name</label>
            <input id="pi-name" value={name} onChange={(e) => setName(e.target.value)} className={inputCls} disabled={isEnvAdmin} />
          </div>
          <div className="mt-4">
            <label htmlFor="pi-dob" className={labelCls}>Your Date of Birth</label>
            <input id="pi-dob" type="date" value={dob} onChange={(e) => setDob(e.target.value)} className={inputCls} disabled={isEnvAdmin} />
          </div>
          <div className="mt-4">
            <label htmlFor="pi-gender" className={labelCls}>Your Gender</label>
            <select id="pi-gender" value={gender} onChange={(e) => setGender(e.target.value)} className={inputCls} disabled={isEnvAdmin}>
              <option value="">Select gender</option>
              <option value="Male">Male</option>
              <option value="Female">Female</option>
              <option value="Other">Other</option>
            </select>
          </div>
        </div>

        {/* Mobile */}
        <div className="rounded-2xl border border-zinc-100 bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-baseline gap-3">
            <h2 className="text-lg font-bold">Mobile Number</h2>
            <span className="text-sm font-semibold text-orange-600">Change Mobile Number</span>
          </div>
          <div className="mt-3">
            <input
              value={mobile}
              onChange={(e) => setMobile(e.target.value)}
              placeholder="01XXXXXXXXX"
              className={inputCls}
              disabled={isEnvAdmin}
            />
          </div>
        </div>

        {/* Email — read-only by design */}
        <div className="rounded-2xl border border-zinc-100 bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-baseline gap-3">
            <h2 className="text-lg font-bold">Email Address</h2>
            <span className="text-sm text-zinc-400">Change Email Address (coming soon)</span>
          </div>
          <div className="mt-3">
            <input value={profile.email} readOnly className={`${inputCls} cursor-not-allowed text-zinc-500`} />
            <p className="mt-2 text-xs text-zinc-500">
              Your email is your account identity and cannot be changed here yet.
            </p>
          </div>
        </div>

        {/* Profile picture */}
        <div className="rounded-2xl border border-zinc-100 bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-baseline gap-3">
            <h2 className="text-lg font-bold">Profile Picture</h2>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              disabled={isEnvAdmin}
              className="text-sm font-semibold text-orange-600 hover:underline disabled:opacity-50"
            >
              Change Profile Picture
            </button>
          </div>
          <p className="mt-1 text-sm text-zinc-500">Your Profile Photo</p>
          <div className="mt-3 flex items-center gap-4">
            {preview ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={preview} alt="Profile photo" className="h-20 w-20 rounded-full object-cover" />
            ) : (
              <span className="flex h-20 w-20 items-center justify-center rounded-full bg-orange-100 text-2xl font-bold text-orange-700">
                {(name || profile.email || "U").charAt(0).toUpperCase()}
              </span>
            )}
            <div className="text-sm">
              {uploadState === "uploading" && <p className="text-zinc-500">Uploading photo...</p>}
              {uploadState === "done" && <p className="font-semibold text-green-700">Photo uploaded ✓ — save the form below to keep it.</p>}
              {uploadState === "error" && <p className="text-red-600">{uploadError}</p>}
              {uploadState === "idle" && <p className="text-zinc-500">JPG, PNG or WebP, up to 5 MB.</p>}
              <input
                ref={fileRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => {
                  onPickPhoto(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
            </div>
          </div>
        </div>

        {/* Password */}
        <div className="rounded-2xl border border-zinc-100 bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-baseline gap-3">
            <h2 className="text-lg font-bold">Password</h2>
            <span className="text-sm font-semibold text-orange-600">Change Password</span>
          </div>
          <div className="mt-3 space-y-4">
            <div>
              <label htmlFor="pi-old" className={labelCls}>Your Current Password</label>
              <input id="pi-old" type="password" value={oldPassword} onChange={(e) => setOldPassword(e.target.value)} className={inputCls} disabled={isEnvAdmin} autoComplete="current-password" />
            </div>
            <div>
              <label htmlFor="pi-new" className={labelCls}>New Password</label>
              <input id="pi-new" type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} placeholder="At least 6 characters" className={inputCls} disabled={isEnvAdmin} autoComplete="new-password" />
            </div>
            <div>
              <label htmlFor="pi-confirm" className={labelCls}>Confirm New Password</label>
              <input id="pi-confirm" type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} className={inputCls} disabled={isEnvAdmin} autoComplete="new-password" />
            </div>
            <p className="text-xs text-zinc-500">Leave the password fields empty to keep your current password.</p>
          </div>
        </div>

        {message && <p className="rounded-xl bg-green-50 px-4 py-3 text-sm font-semibold text-green-700">{message}</p>}
        {error && <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-600">{error}</p>}

        <button
          type="submit"
          disabled={saving || isEnvAdmin}
          className="w-full rounded-full bg-orange-600 py-3 text-sm font-bold text-white hover:bg-orange-700 disabled:opacity-50 md:w-auto md:px-10"
        >
          {saving ? "Saving..." : "Save Changes"}
        </button>
      </form>
    </div>
  );
}
