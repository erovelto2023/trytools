"use client";

import { useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Camera, Check, Loader2, Trash2 } from "lucide-react";

export type ProfileFields = {
  name: string;
  email: string;
  avatar: string;
  bio: string;
  location: string;
  website: string;
  company: string;
  phone: string;
};

/** Cuts the middle of a photo into a small square, so the stored image stays light. */
async function squarePhoto(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("This browser cannot prepare the photo.");

  const scale = Math.max(size / bitmap.width, size / bitmap.height);
  const width = bitmap.width * scale;
  const height = bitmap.height * scale;
  context.drawImage(bitmap, (size - width) / 2, (size - height) / 2, width, height);
  bitmap.close();
  return canvas.toDataURL("image/jpeg", 0.85);
}

export default function ProfileForm({ initial }: { initial: ProfileFields }) {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [fields, setFields] = useState<ProfileFields>(initial);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const set = (key: keyof ProfileFields) => (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setFields((previous) => ({ ...previous, [key]: event.target.value }));
  };

  async function pickPhoto(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    setError("");
    setNotice("");
    if (!file.type.startsWith("image/")) {
      setError("Choose an image file, such as a JPG or PNG.");
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      setError("That photo is larger than 8 MB. Choose a smaller one.");
      return;
    }

    try {
      const avatar = await squarePhoto(file);
      setFields((previous) => ({ ...previous, avatar }));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "This photo could not be read.");
    }
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;

    setSaving(true);
    setError("");
    setNotice("");

    try {
      const response = await fetch("/api/account/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(fields),
      });
      const data = (await response.json().catch(() => ({}))) as {
        profile?: ProfileFields;
        error?: string;
      };
      if (!response.ok || !data.profile) {
        throw new Error(data.error || "Could not save your profile.");
      }

      setFields(data.profile);
      setNotice("Profile saved.");
      /* The header shows the name and photo, so ask the server for them again. */
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save your profile.");
    } finally {
      setSaving(false);
    }
  }

  const initialLetter = fields.name.trim().charAt(0).toUpperCase() || "?";

  return (
    <form onSubmit={save} className="card p-6 sm:p-8">
      <div className="flex flex-wrap items-center gap-5">
        <div className="relative">
          {fields.avatar ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={fields.avatar}
              alt={fields.name ? `${fields.name} profile photo` : "Profile photo"}
              className="h-20 w-20 rounded-2xl object-cover ring-1 ring-slate-200"
            />
          ) : (
            <span className="grid h-20 w-20 place-items-center rounded-2xl bg-brand-100 text-2xl font-semibold text-brand-700 ring-1 ring-brand-200">
              {initialLetter}
            </span>
          )}
          <span className="absolute -right-1.5 -bottom-1.5 grid h-8 w-8 place-items-center rounded-full border border-slate-200 bg-white text-slate-500 shadow-sm">
            <Camera className="h-4 w-4" aria-hidden="true" />
          </span>
        </div>

        <div className="min-w-0">
          <p className="text-sm font-semibold text-slate-900">Profile photo</p>
          <p className="mt-1 max-w-sm text-xs leading-5 text-slate-500">
            A square photo works best. It is resized to 256 by 256 pixels before it is saved.
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="btn-secondary h-9 px-3 text-xs"
            >
              <Camera className="h-3.5 w-3.5" /> {fields.avatar ? "Change photo" : "Add photo"}
            </button>
            {fields.avatar && (
              <button
                type="button"
                onClick={() => setFields((previous) => ({ ...previous, avatar: "" }))}
                className="btn-secondary h-9 px-3 text-xs text-rose-700"
              >
                <Trash2 className="h-3.5 w-3.5" /> Remove
              </button>
            )}
          </div>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            onChange={(event) => void pickPhoto(event)}
            className="hidden"
          />
        </div>
      </div>

      <div className="mt-7 grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className="text-xs font-semibold tracking-wide text-slate-500 uppercase">Name</span>
          <input
            value={fields.name}
            onChange={set("name")}
            required
            maxLength={80}
            autoComplete="name"
            className="field mt-1.5 w-full"
          />
        </label>

        <label className="block">
          <span className="text-xs font-semibold tracking-wide text-slate-500 uppercase">Email</span>
          <input
            type="email"
            value={fields.email}
            onChange={set("email")}
            required
            maxLength={160}
            autoComplete="email"
            className="field mt-1.5 w-full"
          />
          <span className="mt-1 block text-[11px] leading-4 text-slate-400">
            Saved keys and research move with a new address.
          </span>
        </label>

        <label className="block">
          <span className="text-xs font-semibold tracking-wide text-slate-500 uppercase">Company</span>
          <input
            value={fields.company}
            onChange={set("company")}
            maxLength={80}
            autoComplete="organization"
            placeholder="Optional"
            className="field mt-1.5 w-full"
          />
        </label>

        <label className="block">
          <span className="text-xs font-semibold tracking-wide text-slate-500 uppercase">Location</span>
          <input
            value={fields.location}
            onChange={set("location")}
            maxLength={80}
            autoComplete="address-level2"
            placeholder="City or country"
            className="field mt-1.5 w-full"
          />
        </label>

        <label className="block">
          <span className="text-xs font-semibold tracking-wide text-slate-500 uppercase">Website</span>
          <input
            value={fields.website}
            onChange={set("website")}
            maxLength={200}
            autoComplete="url"
            placeholder="your-site.com"
            className="field mt-1.5 w-full"
          />
        </label>

        <label className="block">
          <span className="text-xs font-semibold tracking-wide text-slate-500 uppercase">Phone</span>
          <input
            type="tel"
            value={fields.phone}
            onChange={set("phone")}
            maxLength={40}
            autoComplete="tel"
            placeholder="Optional"
            className="field mt-1.5 w-full"
          />
        </label>

        <label className="block sm:col-span-2">
          <span className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold tracking-wide text-slate-500 uppercase">About</span>
            <span className="text-[11px] text-slate-400">{fields.bio.length}/500</span>
          </span>
          <textarea
            value={fields.bio}
            onChange={set("bio")}
            maxLength={500}
            rows={4}
            placeholder="What do you use TryTools for?"
            className="field mt-1.5 w-full resize-y"
          />
        </label>
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <button type="submit" disabled={saving} className="btn-primary">
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
          {saving ? "Saving…" : "Save profile"}
        </button>
        {error && <p className="text-xs text-rose-600">{error}</p>}
        {!error && notice && <p className="text-xs text-emerald-700">{notice}</p>}
      </div>
    </form>
  );
}
