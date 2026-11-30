"use client";

import { useState } from "react";

interface ImageUploadProps {
  label: string;
  name: string;
  onUpload: (url: string) => void;
}

/**
 * File input that uploads straight to Cloudinary and hands the hosted
 * URL back — mirrors the fashions project's UploadImage component:
 * FileReader.readAsDataURL -> POST /api/upload { image: base64 } ->
 * the response body IS the URL string.
 */
export default function ImageUpload({ label, name, onUpload }: ImageUploadProps) {
  const [loading, setLoading] = useState(false);
  const [url, setUrl] = useState("");
  const [error, setError] = useState("");

  const convertBase64 = (file: File) =>
    new Promise<string>((resolve, reject) => {
      const fileReader = new FileReader();
      fileReader.readAsDataURL(file);
      fileReader.onload = () => resolve(fileReader.result as string);
      fileReader.onerror = (err) => reject(err);
    });

  const uploadImage = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files;
    if (!files || files.length === 0) return;
    setError("");
    setLoading(true);
    try {
      const base64 = await convertBase64(files[0]);
      const res = await fetch("/api/upload", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ image: base64 }),
      });
      if (!res.ok) throw new Error(await res.text());
      const imageUrl = await res.text();
      setUrl(imageUrl);
      onUpload(imageUrl);
    } catch {
      setError("Failed to upload image, please try again!");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <label htmlFor={name} className="mb-1 block text-sm font-medium">
        {label}
      </label>
      <input
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={uploadImage}
        name={name}
        id={name}
        className="w-full rounded-lg border px-3 py-2.5 text-sm outline-none focus:border-orange-500"
      />
      {loading && (
        <div className="mt-2 text-sm text-blue-600">
          <p>Uploading...</p>
        </div>
      )}
      {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
      {url && (
        <div className="mt-2">
          <p className="text-sm text-green-700">Image uploaded successfully!</p>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={url} alt="uploaded image" className="mt-1 max-h-48 w-auto rounded-lg border" />
        </div>
      )}
    </div>
  );
}
