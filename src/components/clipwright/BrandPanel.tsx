"use client";

import { useRef, useState } from "react";
import { Download, Palette, RotateCcw, ShieldCheck, Upload } from "lucide-react";
import {
  backupText,
  parseBackup,
  type BrandKit,
  type Project,
} from "@/lib/clipwright";
import {
  ConfirmButton,
  Field,
  downloadText,
  inputClass,
  panelClass,
  primaryBtn,
  secondaryBtn,
} from "./ui";

const SWATCHES = ["#5aa9ff", "#ff8a5b", "#6cc7ff", "#a78bfa", "#f5c84c", "#7fd0ff"];

export default function BrandPanel({
  brand,
  onChange,
  projects,
  previous,
  onRestore,
  onRestorePrevious,
  onClearAll,
}: {
  brand: BrandKit;
  onChange: (brand: BrandKit) => void;
  projects: readonly Project[];
  previous: { projects: Project[]; brand: BrandKit | null } | null;
  onRestore: (projects: Project[], brand: BrandKit | null) => void;
  onRestorePrevious: () => void;
  onClearAll: () => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<{ projects: Project[]; brand: BrandKit | null; name: string } | null>(null);
  const [note, setNote] = useState("");
  const [clearNote, setClearNote] = useState("");
  const [error, setError] = useState("");

  function setField(field: keyof BrandKit, value: string) {
    onChange({ ...brand, [field]: value });
  }

  async function handleBackupFile(file: File | null | undefined) {
    if (!file) return;
    setError("");
    setNote("");
    setClearNote("");
    try {
      const raw = await file.text();
      const parsed = parseBackup(raw);
      if (!parsed) {
        setPending(null);
        setError("That file is not a Clipwright Studio backup.");
        return;
      }
      setPending({ projects: parsed.projects, brand: parsed.brand, name: file.name });
    } catch {
      setPending(null);
      setError("The backup file could not be read.");
    } finally {
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  function restoreNow() {
    if (!pending) return;
    onRestore(pending.projects, pending.brand);
    setPending(null);
    setNote(`Restored ${pending.projects.length} ${pending.projects.length === 1 ? "project" : "projects"} from the backup.`);
  }

  return (
    <div className="space-y-5">
      <section className={`${panelClass} p-4 sm:p-5`} aria-label="Brand kit">
        <div className="flex items-start gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#132843] text-[#5aa9ff]">
            <Palette className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-lg font-semibold tracking-tight text-[#eaf2ff]">Brand kit</h2>
            <p className="mt-0.5 text-[13px] leading-5 text-[#8fa7c7]">
              These words fill the placeholders in video templates. The accent colour is used in the preview.
            </p>
          </div>
        </div>

        <div className="mt-4 grid gap-4 lg:grid-cols-[1fr_300px]">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Brand name">
              <input
                aria-label="Brand name"
                className={inputClass}
                value={brand.name}
                maxLength={60}
                placeholder="e.g. Northstar"
                onChange={(event) => setField("name", event.target.value)}
              />
            </Field>
            <Field label="Audience">
              <input
                aria-label="Audience"
                className={inputClass}
                value={brand.audience}
                maxLength={120}
                placeholder="e.g. busy team leads"
                onChange={(event) => setField("audience", event.target.value)}
              />
            </Field>
            <Field label="What you offer" className="sm:col-span-2">
              <input
                aria-label="What you offer"
                className={inputClass}
                value={brand.offer}
                maxLength={140}
                placeholder="e.g. a weekly report that writes itself"
                onChange={(event) => setField("offer", event.target.value)}
              />
            </Field>
            <Field label="Tone and voice notes" className="sm:col-span-2">
              <textarea
                aria-label="Tone and voice notes"
                className={`${inputClass} min-h-[70px] leading-5`}
                rows={2}
                value={brand.tone}
                maxLength={200}
                placeholder="e.g. Short sentences. Warm, direct, never pushy."
                onChange={(event) => setField("tone", event.target.value)}
              />
            </Field>
            <div className="sm:col-span-2">
              <span className="mb-1.5 block text-[11px] font-semibold tracking-wider text-[#8fa7c7] uppercase">Accent colour</span>
              <div className="flex flex-wrap items-center gap-2">
                {SWATCHES.map((color) => (
                  <button
                    key={color}
                    type="button"
                    aria-label={`Use accent ${color}`}
                    aria-pressed={brand.accent === color}
                    onClick={() => setField("accent", color)}
                    className={`h-8 w-8 rounded-full border-2 transition ${
                      brand.accent === color ? "border-white" : "border-transparent hover:border-[#35557f]"
                    }`}
                    style={{ backgroundColor: color }}
                  />
                ))}
                <label className="ml-1 flex items-center gap-2 text-[12px] text-[#9db4d2]">
                  <input
                    aria-label="Accent colour"
                    type="color"
                    value={brand.accent}
                    onChange={(event) => setField("accent", event.target.value)}
                    className="h-8 w-10 cursor-pointer rounded border border-[#223650] bg-transparent"
                  />
                  {brand.accent}
                </label>
              </div>
            </div>
          </div>

          <div
            className="rounded-2xl border bg-[#091423] p-4"
            style={{ borderColor: `${brand.accent}66`, boxShadow: `inset 0 0 60px ${brand.accent}12` }}
          >
            <p className="text-[10px] font-semibold tracking-[0.18em] uppercase" style={{ color: brand.accent }}>
              Preview
            </p>
            <p className="mt-2 text-xl font-semibold tracking-tight text-white">{brand.name || "Your brand"}</p>
            <p className="mt-1 text-[13px] leading-5 text-[#b3c9e4]">
              {brand.offer || "Add what you offer. Template lines will use it as the promise."}
            </p>
            <div className="mt-4 flex flex-wrap gap-1.5">
              <span className="rounded-full border border-[#223650] px-2 py-0.5 text-[11px] text-[#c5d8f0]">
                {brand.audience || "your audience"}
              </span>
              {brand.tone && (
                <span className="rounded-full border border-[#223650] px-2 py-0.5 text-[11px] text-[#9db4d2]">{brand.tone}</span>
              )}
            </div>
            <div className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-[#16263d]">
              <div className="h-full w-2/3 rounded-full" style={{ backgroundColor: brand.accent }} />
            </div>
          </div>
        </div>
        <p className="mt-3 text-[12px] text-[#6f88a8]">Saved automatically in this browser.</p>
      </section>

      <section className={`${panelClass} p-4 sm:p-5`} aria-label="Backup and restore">
        <h2 className="text-lg font-semibold tracking-tight text-[#eaf2ff]">Backup and restore</h2>
        <p className="mt-0.5 max-w-2xl text-[13px] leading-5 text-[#8fa7c7]">
          Data lives in this browser only. Download a backup file to keep a copy or move your work to another browser.
          Video files added under Cuts are not part of the backup. This browser also keeps one older copy of your data
          from just before the latest change.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            className={secondaryBtn}
            onClick={() => downloadText("clipwright-backup.json", backupText(projects, brand), "application/json")}
          >
            <Download className="h-4 w-4" aria-hidden="true" /> Download backup
          </button>
          <button type="button" className={secondaryBtn} onClick={() => fileRef.current?.click()}>
            <Upload className="h-4 w-4" aria-hidden="true" /> Restore from backup
          </button>
          <input
            ref={fileRef}
            type="file"
            accept=".json,application/json"
            className="sr-only"
            aria-label="Choose a backup file"
            onChange={(event) => void handleBackupFile(event.target.files?.[0])}
          />
        </div>
        {error && (
          <p role="alert" className="mt-3 rounded-lg border border-[#5a3243] bg-[#2a1a26] px-3 py-2 text-[13px] text-[#ffb9b0]">
            {error}
          </p>
        )}
        {pending && (
          <div className="mt-3 rounded-xl border border-[#22456f] bg-[#0c2140] p-3.5">
            <p className="text-[13px] font-medium text-[#cfe5ff]">
              {pending.name} has {pending.projects.length} {pending.projects.length === 1 ? "project" : "projects"}. Replace
              the current {projects.length} {projects.length === 1 ? "project" : "projects"} and brand kit?
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              <button type="button" className={primaryBtn} onClick={restoreNow}>
                Replace data
              </button>
              <button type="button" className={secondaryBtn} onClick={() => setPending(null)}>
                Cancel
              </button>
            </div>
          </div>
        )}
        {note && (
          <p role="status" className="mt-3 rounded-lg border border-[#234b80] bg-[#0d2240] px-3 py-2 text-[12px] text-[#a9d1ff]">
            {note}
          </p>
        )}
        {previous && (
          <div className="mt-4 rounded-xl border border-[#223650] bg-[#0c1729] p-3.5" aria-label="Older copy">
            <p className="text-[13px] font-medium text-[#d5e3f7]">Older copy from the last change</p>
            <p className="mt-0.5 text-[12px] leading-5 text-[#8fa7c7]">
              Saved in this browser before your latest change: {previous.projects.length}{" "}
              {previous.projects.length === 1 ? "project" : "projects"}
              {previous.brand && previous.brand.name ? `, brand kit ${previous.brand.name}` : ""}.
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              <ConfirmButton
                label="Restore older copy"
                confirmLabel="Confirm: restore older copy"
                ariaLabel="Restore older copy"
                className={secondaryBtn}
                onConfirm={onRestorePrevious}
              />
            </div>
          </div>
        )}
      </section>

      <section className={`${panelClass} p-4 sm:p-5`} aria-label="Privacy and local data">
        <div className="flex items-start gap-3">
          <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#7fd0ff]" aria-hidden="true" />
          <div>
            <h2 className="text-base font-semibold tracking-tight text-[#eaf2ff]">Private by design</h2>
            <p className="mt-0.5 max-w-2xl text-[13px] leading-5 text-[#8fa7c7]">
              Clipwright Studio has no account and no server. Projects, brand details, and local video files stay in
              this browser. Templates and clip suggestions use simple rules on this device, not an AI service.
            </p>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[#16263d] pt-4">
          <ConfirmButton
            label="Delete all local data"
            confirmLabel="Confirm: delete everything"
            onConfirm={() => {
              onClearAll();
              setPending(null);
              setError("");
              setNote("");
              setClearNote("All local projects and brand details were removed.");
            }}
            className={secondaryBtn}
          />
          <span className="text-[12px] text-[#6f88a8]">Removes every project, the brand kit, and saved clip choices.</span>
        </div>
        {clearNote && (
          <p role="status" className="mt-3 inline-flex items-center gap-1.5 text-[12px] text-[#a9d1ff]">
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" /> {clearNote}
          </p>
        )}
      </section>
    </div>
  );
}
