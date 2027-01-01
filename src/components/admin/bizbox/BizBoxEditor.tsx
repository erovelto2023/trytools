"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Check,
  ExternalLink,
  FileText,
  Loader2,
  RotateCcw,
  Save,
  Trash2,
  Upload,
} from "lucide-react";

export type EditorFile = {
  id: string;
  name: string;
  mime: string;
  size: number;
  kind: string;
  section: string;
  description: string;
  createdAt: string;
};

export type EditorFields = {
  title: string;
  whoPays: string;
  pricing: string;
  tool: string;
  videoUrl: string;
  overview: string;
  videoGuide: string;
  playbook: string;
  steps: string;
  articles: string;
  scripts: string;
};

const FILE_SECTIONS = [
  "Training video",
  "Playbook and book",
  "Workbook and worksheets",
  "Templates and scripts",
  "Documentation",
  "Other",
];

type Props = {
  day: number;
  slug: string;
  unlockLabel: string;
  open: boolean;
  edited: boolean;
  initialFields: EditorFields;
  initialFiles: EditorFile[];
};

function formatBytes(size: number): string {
  if (!Number.isFinite(size) || size <= 0) return "";
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${Math.round(size / 1024)} KB`;
  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
}

/** Admin editor for one Business in a Box day: text, video link and files. */
export default function BizBoxEditor({
  day,
  slug,
  unlockLabel,
  open,
  edited,
  initialFields,
  initialFiles,
}: Props) {
  const router = useRouter();
  const [fields, setFields] = useState<EditorFields>(initialFields);
  const [saved, setSaved] = useState(initialFields);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [resetting, setResetting] = useState(false);

  const [files, setFiles] = useState<EditorFile[]>(initialFiles);
  const [section, setSection] = useState(FILE_SECTIONS[0]);
  const [description, setDescription] = useState("");
  const [uploading, setUploading] = useState(false);
  const [fileError, setFileError] = useState("");
  const [fileBusy, setFileBusy] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);

  const dirty = (Object.keys(fields) as (keyof EditorFields)[]).some((key) => fields[key] !== saved[key]);

  function set(key: keyof EditorFields, value: string) {
    setFields((prev) => ({ ...prev, [key]: value }));
    setMessage("");
  }

  async function save() {
    if (saving) return;
    if (!fields.title.trim()) {
      setError("The business name cannot be empty.");
      return;
    }
    setSaving(true);
    setMessage("");
    setError("");
    try {
      const response = await fetch(`/api/admin/bizbox/${day}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fields }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(data.error ?? "Could not save the box. Try again.");
        return;
      }
      setSaved(fields);
      setMessage("Saved. Members see these changes at once.");
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  async function reset() {
    if (resetting) return;
    const ok = window.confirm(
      "Reset this box to the generated content? Your text edits for this day will be removed. Uploaded files stay."
    );
    if (!ok) return;
    setResetting(true);
    setMessage("");
    setError("");
    try {
      const response = await fetch(`/api/admin/bizbox/${day}`, { method: "DELETE" });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(data.error ?? "Could not reset the box.");
        return;
      }
      window.location.reload();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setResetting(false);
    }
  }

  async function upload() {
    if (uploading) return;
    const input = fileInput.current;
    const file = input?.files?.[0];
    if (!file) {
      setFileError("Choose a file to upload.");
      return;
    }
    setUploading(true);
    setFileError("");
    try {
      const body = new FormData();
      body.set("file", file);
      body.set("section", section);
      body.set("description", description);
      const response = await fetch(`/api/admin/bizbox/${day}/files`, { method: "POST", body });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.file) {
        setFileError(data.error ?? "Could not upload the file.");
        return;
      }
      setFiles((prev) => [...prev, data.file as EditorFile]);
      setDescription("");
      if (input) input.value = "";
      router.refresh();
    } catch {
      setFileError("Network error. Please try again.");
    } finally {
      setUploading(false);
    }
  }

  async function removeFile(id: string, name: string) {
    if (fileBusy) return;
    const ok = window.confirm(`Delete "${name}" from this box? Members will no longer be able to download it.`);
    if (!ok) return;
    setFileBusy(id);
    setFileError("");
    try {
      const response = await fetch(`/api/admin/bizbox/${day}/files/${id}`, { method: "DELETE" });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setFileError(data.error ?? "Could not delete the file.");
        return;
      }
      setFiles((prev) => prev.filter((item) => item.id !== id));
      router.refresh();
    } catch {
      setFileError("Network error. Please try again.");
    } finally {
      setFileBusy("");
    }
  }

  const textAreas: { key: keyof EditorFields; label: string; hint: string; rows: number }[] = [
    {
      key: "overview",
      label: "Overview (how to use this box)",
      hint: "Everyone can read this on the box page, including free visitors. Markdown is allowed.",
      rows: 8,
    },
    {
      key: "videoGuide",
      label: "Training video lesson plan",
      hint: "The lesson outline, 6-module map and recording script shown under the video.",
      rows: 16,
    },
    {
      key: "playbook",
      label: "Step-by-step guide (Steps 1–13)",
      hint: "Concept, audience, keywords, 100 blog titles, 100 video ideas, giveaway, tool, product ladder, core offer, first 10 clients and delivery. Use ## for step headings.",
      rows: 30,
    },
    {
      key: "steps",
      label: "30-day launch plan (Step 14)",
      hint: "The day-by-day launch plan.",
      rows: 24,
    },
    {
      key: "articles",
      label: "PLR kit and 90-day growth (Steps 15–16)",
      hint: "Ebook outline, workbook, 4 articles, FAQ, rebranding and the 90-day plan.",
      rows: 20,
    },
    {
      key: "scripts",
      label: "AI prompts, scripts and swipes (Step 17)",
      hint: "13 AI prompts, DM and email scripts, offer post, proposal, invoice lines, testimonial ask and 15 post ideas.",
      rows: 24,
    },
  ];

  return (
    <div>
      <Link
        href="/admin/bizbox"
        className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-slate-500 hover:text-slate-900"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" /> All boxes
      </Link>

      <div className="mt-3 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold tracking-wider text-brand-600 uppercase">
            Day {day} of 365 · {open ? "Open now" : `Opens ${unlockLabel}`}
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">{fields.title || "Untitled box"}</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link href={`/business-in-a-box/${slug}`} target="_blank" className="btn-secondary">
            View page <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
          <button type="button" onClick={() => void save()} disabled={saving || !dirty} className="btn-primary">
            {saving ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Save className="h-4 w-4" aria-hidden="true" />
            )}
            Save changes
          </button>
        </div>
      </div>

      <p className="mt-2 text-[12px] text-slate-500">
        {error ? (
          <span role="alert" className="text-rose-700">{error}</span>
        ) : message ? (
          <span role="status" className="text-emerald-700">{message}</span>
        ) : dirty ? (
          "You have unsaved changes."
        ) : edited ? (
          "This box has admin edits."
        ) : (
          "Showing the generated content."
        )}
      </p>

      <section className="card mt-5 p-5">
        <h2 className="text-base font-semibold tracking-tight text-slate-900">Basics</h2>
        <p className="mt-0.5 text-[12px] text-slate-500">
          Shown to everyone as the basic info. Keep each line short.
        </p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="block sm:col-span-2">
            <span className="label">Business name</span>
            <input
              value={fields.title}
              onChange={(event) => set("title", event.target.value)}
              maxLength={160}
              className="field"
            />
          </label>
          <label className="block">
            <span className="label">Who pays</span>
            <input value={fields.whoPays} onChange={(event) => set("whoPays", event.target.value)} className="field" />
          </label>
          <label className="block">
            <span className="label">How they charge (first revenue)</span>
            <input value={fields.pricing} onChange={(event) => set("pricing", event.target.value)} className="field" />
          </label>
          <label className="block">
            <span className="label">Custom tool to build</span>
            <input value={fields.tool} onChange={(event) => set("tool", event.target.value)} className="field" />
          </label>
          <label className="block">
            <span className="label">Training video link (optional)</span>
            <input
              value={fields.videoUrl}
              onChange={(event) => set("videoUrl", event.target.value)}
              placeholder="https://www.youtube.com/watch?v=… or https://…/lesson.mp4"
              className="field"
            />
          </label>
        </div>
        <p className="mt-2 text-[11.5px] leading-5 text-slate-400">
          The video link takes a YouTube, Vimeo or MP4 address. You can also upload a video file under
          Files and resources below; it plays in the Training video section.
        </p>
      </section>

      {textAreas.map((item) => (
        <section key={item.key} className="card mt-4 p-5">
          <label htmlFor={`box-${item.key}`} className="block">
            <span className="text-base font-semibold tracking-tight text-slate-900">{item.label}</span>
            <span className="mt-0.5 block text-[12px] text-slate-500">{item.hint} Leave it empty to hide the section.</span>
          </label>
          <textarea
            id={`box-${item.key}`}
            value={fields[item.key]}
            onChange={(event) => set(item.key, event.target.value)}
            rows={item.rows}
            spellCheck={false}
            className="field mt-3 font-mono text-[12px] leading-6"
          />
        </section>
      ))}


      <section className="card mt-6 p-5">
        <div className="flex items-center gap-2">
          <Upload className="h-4 w-4 text-brand-500" aria-hidden="true" />
          <h2 className="text-base font-semibold tracking-tight text-slate-900">Files and resources</h2>
        </div>
        <p className="mt-1 text-[12px] leading-5 text-slate-500">
          Add PDFs, workbooks, spreadsheets, documents, images, audio or video for this box. Files
          are private: only members whose plan can open the box can download them. Maximum 50 MB per file.
        </p>

        <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_200px]">
          <label className="block">
            <span className="label">File</span>
            <input
              ref={fileInput}
              type="file"
              accept=".pdf,.epub,.doc,.docx,.xls,.xlsx,.csv,.ppt,.pptx,.txt,.md,.json,.png,.jpg,.jpeg,.webp,.gif,.svg,.mp3,.wav,.ogg,.m4a,.mp4,.mov,.webm,.zip"
              className="field file:mr-3 file:rounded-full file:border-0 file:bg-slate-100 file:px-3 file:py-1.5 file:text-[12px] file:font-semibold file:text-slate-700"
            />
          </label>
          <label className="block">
            <span className="label">Section</span>
            <select value={section} onChange={(event) => setSection(event.target.value)} className="field appearance-none pr-8">
              {FILE_SECTIONS.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </label>
          <label className="block sm:col-span-2">
            <span className="label">Short description (optional)</span>
            <input
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              maxLength={400}
              placeholder="What is this file and when do I use it?"
              className="field"
            />
          </label>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => void upload()} disabled={uploading} className="btn-primary">
            {uploading ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Upload className="h-4 w-4" aria-hidden="true" />
            )}
            Upload file
          </button>
          {fileError && (
            <p role="alert" className="text-[12px] text-rose-700">
              {fileError}
            </p>
          )}
        </div>

        <div className="mt-5 border-t border-slate-100 pt-4">
          <p className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
            Uploaded files ({files.length})
          </p>
          {files.length === 0 ? (
            <p className="mt-2 text-[12.5px] text-slate-500">No files in this box yet.</p>
          ) : (
            <ul className="mt-2 divide-y divide-slate-100">
              {files.map((file) => (
                <li key={file.id} className="flex flex-wrap items-center gap-3 py-2.5">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-600">
                    <FileText className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] font-medium text-slate-900">{file.name}</span>
                    <span className="block text-[11px] text-slate-400">
                      {file.section} · {file.kind.toUpperCase()}
                      {formatBytes(file.size) ? ` · ${formatBytes(file.size)}` : ""}
                      {file.description ? ` · ${file.description}` : ""}
                    </span>
                  </span>
                  <a
                    href={`/api/bizbox/files/${file.id}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded-lg px-2.5 py-1.5 text-[11px] font-medium text-slate-600 hover:bg-slate-100"
                  >
                    Open
                  </a>
                  <button
                    type="button"
                    onClick={() => void removeFile(file.id, file.name)}
                    disabled={fileBusy === file.id}
                    className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-medium text-rose-600 hover:bg-rose-50 disabled:opacity-60"
                  >
                    {fileBusy === file.id ? (
                      <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                    ) : (
                      <Trash2 className="h-3 w-3" aria-hidden="true" />
                    )}
                    Delete
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3">
        <div className="min-w-0">
          {error ? (
            <p role="alert" className="text-[12px] text-rose-700">{error}</p>
          ) : message ? (
            <p role="status" className="inline-flex items-center gap-1.5 text-[12px] text-emerald-700">
              <Check className="h-3.5 w-3.5" aria-hidden="true" /> {message}
            </p>
          ) : (
            <p className="text-[12px] text-slate-500">
              {dirty ? "You have unsaved changes." : edited ? "This box has admin edits." : "Showing the generated content."}
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => void reset()} disabled={resetting || saving} className="btn-secondary">
            {resetting ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
            )}
            Reset to generated
          </button>
          <button type="button" onClick={() => void save()} disabled={saving || !dirty} className="btn-primary">
            {saving ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Save className="h-4 w-4" aria-hidden="true" />
            )}
            Save changes
          </button>
        </div>
      </div>
    </div>
  );
}
