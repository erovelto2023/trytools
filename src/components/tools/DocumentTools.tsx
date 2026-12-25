"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Download, FileText, Loader2, Plus, QrCode, Trash2, Upload } from "lucide-react";
import {
  COLUMN_GAP_OPTIONS,
  DEFAULT_BUSINESS_PLAN_INPUT,
  DEFAULT_MENU,
  DEFAULT_RESUME,
  MAX_PDF_BYTES,
  MENU_CURRENCIES,
  PDF_PREVIEW_ROWS,
  XLSX_MIME,
  buildResumeText,
  buildXlsx,
  businessPlanFileName,
  businessPlanToMarkdown,
  formatBytes,
  formatMenuPrice,
  gapForColumnGap,
  generateBusinessPlan,
  isValidMenuLink,
  menuFileName,
  menuQrFileName,
  menuToHtml,
  menuToText,
  normalizeMenu,
  parseSkills,
  resumeFileName,
  tableFromTextItems,
  tableToCsv,
  type BusinessPlan,
  type BusinessPlanInput,
  type ColumnGapId,
  type MenuData,
  type PdfTextPage,
  type ResumeData,
  type ResumeEducation,
  type ResumeExperience,
} from "@/lib/document-tools";
import { buildResumePdf } from "@/lib/resumePdf";
import { CopyButton, DownloadLink, ErrorNote, Hint, Input, Segmented, Select, Stat, TextArea, Toggle, ToolPanel } from "./ui";

/* ------------------------------------------------------------------ */
/* Shared                                                              */
/* ------------------------------------------------------------------ */

/** Starts a browser download for a Blob without leaving the page. */
function saveBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

const sectionTitle = "text-[11px] font-semibold tracking-wider text-slate-500 uppercase";

function describePdfError(caught: unknown): string {
  const error = caught as { name?: string; message?: string } | null;
  const text = `${error?.name ?? ""} ${error?.message ?? ""}`;
  if (error?.name === "PasswordException" || /password/i.test(text)) {
    return "This PDF is password protected. Remove the password and try again.";
  }
  if (/invalid pdf|missing pdf|no pdf|structure|format/i.test(text)) {
    return "This file is not a valid PDF.";
  }
  return error?.message ? `Could not read this PDF: ${error.message}` : "Could not read this PDF.";
}

/* ------------------------------------------------------------------ */
/* 94. PDF to Excel Converter                                          */
/* ------------------------------------------------------------------ */

type RawPdfTextItem = { str?: string; transform?: number[]; width?: number; height?: number };

export function PdfToExcelConverter() {
  const [file, setFile] = useState<File | null>(null);
  const [pages, setPages] = useState<PdfTextPage[]>([]);
  const [pageCount, setPageCount] = useState(0);
  const [gapId, setGapId] = useState<ColumnGapId>("normal");
  const [header, setHeader] = useState(true);
  const [busy, setBusy] = useState(false);
  const [exportBusy, setExportBusy] = useState(false);
  const [error, setError] = useState("");
  const runRef = useRef(0);

  const rows = useMemo(() => tableFromTextItems(pages, gapForColumnGap(gapId)), [pages, gapId]);
  const csv = useMemo(() => tableToCsv(rows), [rows]);
  const columns = rows[0]?.length ?? 0;
  const preview = rows.slice(0, PDF_PREVIEW_ROWS);
  const stem = file ? file.name.replace(/\.pdf$/i, "") || "document" : "document";

  function resetFile() {
    runRef.current += 1;
    setFile(null);
    setPages([]);
    setPageCount(0);
    setBusy(false);
    setError("");
  }

  async function chooseFile(files: File[]) {
    const next = files[0];
    if (!next) return;
    setError("");
    if (next.type !== "application/pdf" && !/\.pdf$/i.test(next.name)) {
      setError("Choose a PDF file (.pdf).");
      return;
    }
    if (next.size > MAX_PDF_BYTES) {
      setError(`This PDF is ${formatBytes(next.size)}. Choose a file under ${formatBytes(MAX_PDF_BYTES)}.`);
      return;
    }
    const run = runRef.current + 1;
    runRef.current = run;
    setFile(next);
    setPages([]);
    setPageCount(0);
    setBusy(true);

    let task: { destroy?: () => Promise<void> } | null = null;
    try {
      const pdfjs = await import("pdfjs-dist");
      pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
      const loading = pdfjs.getDocument({ data: await next.arrayBuffer() });
      task = loading as unknown as { destroy?: () => Promise<void> };
      const doc = await loading.promise;
      if (runRef.current !== run) return;
      setPageCount(doc.numPages);

      const collected: PdfTextPage[] = [];
      for (let number = 1; number <= doc.numPages; number += 1) {
        if (runRef.current !== run) break;
        const page = await doc.getPage(number);
        const content = await page.getTextContent();
        const items = content.items as unknown as RawPdfTextItem[];
        const pageItems = items
          .filter((item) => typeof item.str === "string" && item.str.trim() && Array.isArray(item.transform))
          .map((item) => ({
            str: item.str as string,
            x: Number(item.transform?.[4]) || 0,
            y: Number(item.transform?.[5]) || 0,
            width: Number(item.width) || 0,
            height: Number(item.height) || 10,
          }));
        collected.push(pageItems);
        page.cleanup();
      }
      if (runRef.current !== run) return;
      setPages(collected);
      if (tableFromTextItems(collected, gapForColumnGap(gapId)).length === 0) {
        setError("This PDF has no selectable text. Scanned pages need OCR, which this tool does not do.");
      }
    } catch (caught) {
      if (runRef.current === run) {
        setError(describePdfError(caught));
        setFile(null);
        setPages([]);
        setPageCount(0);
      }
    } finally {
      if (task?.destroy) {
        try {
          await task.destroy();
        } catch {
          /* The worker may already be closed. */
        }
      }
      if (runRef.current === run) setBusy(false);
    }
  }

  async function downloadXlsx() {
    if (!rows.length || exportBusy) return;
    setExportBusy(true);
    setError("");
    try {
      const bytes = await buildXlsx(rows, stem, header);
      saveBlob(new Blob([bytes as unknown as BlobPart], { type: XLSX_MIME }), `${stem}.xlsx`);
    } catch {
      setError("Could not build the Excel file. Try again.");
    } finally {
      setExportBusy(false);
    }
  }

  function downloadCsv() {
    if (!rows.length) return;
    saveBlob(new Blob([csv], { type: "text/csv;charset=utf-8" }), `${stem}.csv`);
  }

  const hasPanel = file && pageCount > 0;

  return (
    <ToolPanel>
      <label
        className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50/60 px-6 py-8 text-center transition hover:border-brand-300 hover:bg-brand-50/40"
        onDragOver={(event) => event.preventDefault()}
        onDrop={(event) => {
          event.preventDefault();
          void chooseFile([...event.dataTransfer.files]);
        }}
      >
        <span className="grid h-11 w-11 place-items-center rounded-xl bg-white text-brand-600 shadow-sm ring-1 ring-slate-200">
          <Upload className="h-5 w-5" />
        </span>
        <span className="mt-3 text-sm font-semibold text-slate-800">
          {file ? "Choose another PDF" : "Choose a PDF"}
        </span>
        <span className="mt-1 text-[12px] text-slate-500">
          Pick a PDF with a table, or drop it here. Nothing is uploaded.
        </span>
        <input
          type="file"
          accept="application/pdf,.pdf"
          className="hidden"
          aria-label="Choose a PDF"
          onChange={(event) => {
            const files = [...(event.target.files ?? [])];
            event.target.value = "";
            void chooseFile(files);
          }}
        />
      </label>

      {busy && (
        <p className="mt-4 flex items-center gap-2 text-[12px] text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin" /> Reading the PDF…
        </p>
      )}

      {error && (
        <div className="mt-4">
          <ErrorNote message={error} />
        </div>
      )}

      {hasPanel && (
        <>
          <div className="mt-5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3">
            <div className="flex min-w-0 items-center gap-3">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-slate-200 bg-white text-slate-400">
                <FileText className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <p className="truncate text-[12.5px] font-medium text-slate-800">{file.name}</p>
                <p className="text-[11px] text-slate-500">
                  {pageCount} {pageCount === 1 ? "page" : "pages"} · {formatBytes(file.size)}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={resetFile}
              className="text-[12px] font-medium text-slate-500 transition hover:text-rose-600"
            >
              Remove file
            </button>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <div>
              <p className="label">Column gap</p>
              <Segmented
                label="Column gap"
                value={gapId}
                onChange={(value) => setGapId(value as ColumnGapId)}
                options={COLUMN_GAP_OPTIONS.map((option) => ({ value: option.id, label: option.label }))}
              />
            </div>
            <div className="sm:pt-5">
              <Toggle label="First row is header" checked={header} onChange={setHeader} />
            </div>
          </div>

          <div className="mt-4 grid grid-cols-3 gap-2">
            <Stat label="Pages" value={pageCount} />
            <Stat label="Rows" value={rows.length} />
            <Stat label="Columns" value={columns} />
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void downloadXlsx()}
              disabled={!rows.length || exportBusy}
              className="btn-primary"
            >
              {exportBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
              {exportBusy ? "Building Excel file…" : "Download .xlsx"}
            </button>
            <button type="button" onClick={downloadCsv} disabled={!rows.length} className="btn-secondary">
              <Download className="h-4 w-4" /> Download .csv
            </button>
            <CopyButton value={rows.length ? csv : ""} label="Copy CSV" />
          </div>

          {rows.length === 0 ? (
            <p className="mt-4 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600">
              No table rows were found on these pages.
            </p>
          ) : (
            <>
              <div className="mt-4 overflow-auto rounded-xl border border-slate-200">
                <table className="w-full min-w-max border-collapse text-left text-[12.5px]" aria-label="Extracted table preview">
                  <thead className="sticky top-0 bg-slate-100 text-slate-600">
                    <tr>
                      {(header ? preview[0] ?? [] : Array.from({ length: columns }, (_, index) => `Column ${index + 1}`)).map(
                        (cell, index) => (
                          <th key={index} className="border-b border-slate-200 px-3 py-2 font-semibold whitespace-nowrap">
                            {cell || " "}
                          </th>
                        )
                      )}
                    </tr>
                  </thead>
                  <tbody>
                    {(header ? preview.slice(1) : preview).map((row, rowIndex) => (
                      <tr key={rowIndex} className="odd:bg-slate-50/50">
                        {row.map((cell, cellIndex) => (
                          <td
                            key={cellIndex}
                            className="max-w-[320px] border-b border-slate-100 px-3 py-2 align-top break-words text-slate-700 last:border-b-0"
                          >
                            {cell}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {rows.length > PDF_PREVIEW_ROWS && (
                <p className="mt-2 text-[11.5px] text-slate-500">
                  Showing the first {PDF_PREVIEW_ROWS} rows of {rows.length}. The download includes every row.
                </p>
              )}
            </>
          )}
        </>
      )}

      <div className="mt-3">
        <Hint>
          Each page is read in your browser and text on the same line becomes a row. If two columns merge, pick a
          tighter gap; if one column splits, pick a wider gap. Scanned PDFs need OCR and are not supported.
        </Hint>
      </div>
    </ToolPanel>
  );
}

/* ------------------------------------------------------------------ */
/* 95. Resume Builder                                                  */
/* ------------------------------------------------------------------ */

const PAPER = { backgroundColor: "#ffffff", color: "#1e293b" } as const;
const PAPER_HEADING = { color: "#0f172a", borderBottom: "1px solid #cbd5e1" } as const;

function PaperHeading({ children }: { children: ReactNode }) {
  return (
    <p
      className="mt-5 mb-2 pb-1 text-[10.5px] font-bold tracking-[0.14em] uppercase"
      style={PAPER_HEADING}
    >
      {children}
    </p>
  );
}

export function ResumeBuilder() {
  const [resume, setResume] = useState<ResumeData>(DEFAULT_RESUME);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  function update<K extends keyof ResumeData>(key: K, value: ResumeData[K]) {
    setResume((current) => ({ ...current, [key]: value }));
  }

  function updateExperience(index: number, patch: Partial<ResumeExperience>) {
    setResume((current) => ({
      ...current,
      experience: current.experience.map((item, itemIndex) => (itemIndex === index ? { ...item, ...patch } : item)),
    }));
  }

  function addExperience() {
    setResume((current) => ({
      ...current,
      experience: [...current.experience, { role: "", company: "", dates: "", description: "" }],
    }));
  }

  function removeExperience(index: number) {
    setResume((current) => ({ ...current, experience: current.experience.filter((_, itemIndex) => itemIndex !== index) }));
  }

  function updateEducation(index: number, patch: Partial<ResumeEducation>) {
    setResume((current) => ({
      ...current,
      education: current.education.map((item, itemIndex) => (itemIndex === index ? { ...item, ...patch } : item)),
    }));
  }

  function addEducation() {
    setResume((current) => ({ ...current, education: [...current.education, { degree: "", school: "", dates: "" }] }));
  }

  function removeEducation(index: number) {
    setResume((current) => ({ ...current, education: current.education.filter((_, itemIndex) => itemIndex !== index) }));
  }

  async function downloadPdf() {
    if (busy) return;
    if (!resume.name.trim()) {
      setError("Add your full name before downloading the PDF.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const blob = await buildResumePdf(resume);
      saveBlob(blob, resumeFileName(resume.name));
    } catch (caught) {
      setError(
        (caught as Error).message
          ? `Could not make the PDF. ${(caught as Error).message}`
          : "Could not make the PDF. Try again."
      );
    } finally {
      setBusy(false);
    }
  }

  const jobs = resume.experience;
  const schools = resume.education;
  const contact = [resume.email, resume.phone, resume.location, resume.website]
    .map((part) => part.trim())
    .filter(Boolean)
    .join(" · ");
  const summary = resume.summary.trim();

  return (
    <ToolPanel>
      <div className="grid gap-6 lg:grid-cols-2">
        {/* ---------------- Form ---------------- */}
        <div className="grid content-start gap-4">
          <section className="grid gap-3 rounded-xl border border-slate-200 p-4">
            <h3 className={sectionTitle}>Your details</h3>
            <div className="grid gap-3 sm:grid-cols-2">
              <Input
                label="Full name"
                value={resume.name}
                maxLength={80}
                placeholder="Jordan Avery"
                onChange={(event) => update("name", event.target.value)}
              />
              <Input
                label="Job title"
                value={resume.title}
                maxLength={90}
                placeholder="Marketing Manager"
                onChange={(event) => update("title", event.target.value)}
              />
              <Input
                label="Email"
                type="email"
                value={resume.email}
                maxLength={120}
                placeholder="you@example.com"
                onChange={(event) => update("email", event.target.value)}
              />
              <Input
                label="Phone"
                value={resume.phone}
                maxLength={40}
                placeholder="(555) 014-2386"
                onChange={(event) => update("phone", event.target.value)}
              />
              <Input
                label="Location"
                value={resume.location}
                maxLength={80}
                placeholder="Austin, TX"
                onChange={(event) => update("location", event.target.value)}
              />
              <Input
                label="Website or LinkedIn"
                value={resume.website}
                maxLength={120}
                placeholder="linkedin.com/in/you"
                onChange={(event) => update("website", event.target.value)}
              />
            </div>
            <TextArea
              label="Professional summary"
              rows={4}
              maxLength={900}
              value={resume.summary}
              placeholder="Two or three lines about your experience and what you are looking for."
              onChange={(event) => update("summary", event.target.value)}
            />
          </section>

          <section className="grid gap-3 rounded-xl border border-slate-200 p-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className={sectionTitle}>Experience</h3>
              <button type="button" onClick={addExperience} className="btn-secondary !px-3 !py-1.5 text-[12px]">
                <Plus className="h-3.5 w-3.5" /> Add role
              </button>
            </div>
            {jobs.map((job, index) => (
              <div key={index} className="grid gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[12px] font-semibold text-slate-600">Role {index + 1}</p>
                  <button
                    type="button"
                    aria-label={`Remove experience ${index + 1}`}
                    title="Remove role"
                    onClick={() => removeExperience(index)}
                    className="grid h-8 w-8 place-items-center rounded-lg border border-slate-200 text-slate-500 transition hover:border-rose-300 hover:text-rose-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  <Input
                    label="Job title"
                    value={job.role}
                    maxLength={90}
                    placeholder="Marketing Manager"
                    onChange={(event) => updateExperience(index, { role: event.target.value })}
                  />
                  <Input
                    label="Company"
                    value={job.company}
                    maxLength={90}
                    placeholder="Company name"
                    onChange={(event) => updateExperience(index, { company: event.target.value })}
                  />
                </div>
                <Input
                  label="Dates"
                  value={job.dates}
                  maxLength={50}
                  placeholder="2021 – Present"
                  onChange={(event) => updateExperience(index, { dates: event.target.value })}
                />
                <TextArea
                  label="Achievements"
                  rows={3}
                  maxLength={900}
                  value={job.description}
                  placeholder={"One achievement per line\nGrew organic traffic by 62% in 18 months"}
                  onChange={(event) => updateExperience(index, { description: event.target.value })}
                />
              </div>
            ))}
            {jobs.length === 0 && <p className="text-[12px] text-slate-500">No roles yet. Press Add role.</p>}
          </section>

          <section className="grid gap-3 rounded-xl border border-slate-200 p-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className={sectionTitle}>Education</h3>
              <button type="button" onClick={addEducation} className="btn-secondary !px-3 !py-1.5 text-[12px]">
                <Plus className="h-3.5 w-3.5" /> Add education
              </button>
            </div>
            {schools.map((item, index) => (
              <div key={index} className="grid gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[12px] font-semibold text-slate-600">Education {index + 1}</p>
                  <button
                    type="button"
                    aria-label={`Remove education ${index + 1}`}
                    title="Remove education"
                    onClick={() => removeEducation(index)}
                    className="grid h-8 w-8 place-items-center rounded-lg border border-slate-200 text-slate-500 transition hover:border-rose-300 hover:text-rose-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  <Input
                    label="Degree or certificate"
                    value={item.degree}
                    maxLength={90}
                    placeholder="B.A. Communications"
                    onChange={(event) => updateEducation(index, { degree: event.target.value })}
                  />
                  <Input
                    label="School"
                    value={item.school}
                    maxLength={90}
                    placeholder="University name"
                    onChange={(event) => updateEducation(index, { school: event.target.value })}
                  />
                </div>
                <Input
                  label="Dates"
                  value={item.dates}
                  maxLength={50}
                  placeholder="2014 – 2018"
                  onChange={(event) => updateEducation(index, { dates: event.target.value })}
                />
              </div>
            ))}
            {schools.length === 0 && <p className="text-[12px] text-slate-500">No education yet. Press Add education.</p>}
          </section>

          <section className="grid gap-3 rounded-xl border border-slate-200 p-4">
            <h3 className={sectionTitle}>Skills</h3>
            <Input
              label="Skills (comma separated)"
              value={resume.skills}
              maxLength={400}
              placeholder="Marketing strategy, SEO, Email marketing"
              onChange={(event) => update("skills", event.target.value)}
            />
          </section>

          {error && <ErrorNote message={error} />}

          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={() => void downloadPdf()} disabled={busy} className="btn-primary">
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
              {busy ? "Making the PDF…" : "Download PDF"}
            </button>
            <CopyButton value={buildResumeText(resume)} label="Copy as text" />
          </div>
          <Hint>Nothing is uploaded. The PDF is built in your browser and uses real, selectable text.</Hint>
        </div>

        {/* ---------------- Paper preview ---------------- */}
        <div>
          <p className="label">Preview</p>
          <div
            aria-label="Resume preview"
            className="rounded-xl border p-6 shadow-sm sm:p-8"
            style={{ ...PAPER, borderColor: "#e2e8f0" }}
          >
            <p className="text-[26px] leading-tight font-bold" style={{ color: "#0f172a" }}>
              {resume.name.trim() || "Your Name"}
            </p>
            {resume.title.trim() && (
              <p className="mt-1 text-[13px] font-medium" style={{ color: "#334155" }}>
                {resume.title.trim()}
              </p>
            )}
            {contact && (
              <p className="mt-1.5 text-[11px] leading-5 break-words" style={{ color: "#64748b" }}>
                {contact}
              </p>
            )}

            {summary && (
              <>
                <PaperHeading>Summary</PaperHeading>
                <p className="text-[11.5px] leading-5 whitespace-pre-line" style={{ color: "#334155" }}>
                  {summary}
                </p>
              </>
            )}

            {jobs.filter((job) => job.role.trim() || job.company.trim() || job.description.trim() || job.dates.trim())
              .length > 0 && (
              <>
                <PaperHeading>Experience</PaperHeading>
                <div className="space-y-3">
                  {jobs.map((job, index) => {
                    const bullets = job.description
                      .split("\n")
                      .map((line) => line.replace(/^\s*(?:[•\-*]\s*)+/, "").trim())
                      .filter(Boolean);
                    if (!job.role.trim() && !job.company.trim() && !job.description.trim() && !job.dates.trim()) return null;
                    return (
                      <div key={index}>
                        <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                          <p className="text-[12.5px] font-semibold" style={{ color: "#0f172a" }}>
                            {job.role.trim() || "Role"}
                          </p>
                          {job.dates.trim() && (
                            <p className="text-[10.5px] font-medium whitespace-nowrap" style={{ color: "#64748b" }}>
                              {job.dates.trim()}
                            </p>
                          )}
                        </div>
                        {job.company.trim() && (
                          <p className="text-[11.5px]" style={{ color: "#475569" }}>
                            {job.company.trim()}
                          </p>
                        )}
                        {bullets.length > 0 && (
                          <ul className="mt-1 list-disc space-y-0.5 pl-4 text-[11.5px] leading-5" style={{ color: "#334155" }}>
                            {bullets.map((line, lineIndex) => (
                              <li key={lineIndex}>{line}</li>
                            ))}
                          </ul>
                        )}
                      </div>
                    );
                  })}
                </div>
              </>
            )}

            {schools.filter((item) => item.degree.trim() || item.school.trim() || item.dates.trim()).length > 0 && (
              <>
                <PaperHeading>Education</PaperHeading>
                <div className="space-y-2">
                  {schools.map((item, index) => {
                    if (!item.degree.trim() && !item.school.trim() && !item.dates.trim()) return null;
                    return (
                      <div key={index} className="flex flex-wrap items-baseline justify-between gap-x-3">
                        <div className="min-w-0">
                          <p className="text-[12px] font-semibold" style={{ color: "#0f172a" }}>
                            {item.degree.trim() || "Qualification"}
                          </p>
                          {item.school.trim() && (
                            <p className="text-[11px]" style={{ color: "#475569" }}>
                              {item.school.trim()}
                            </p>
                          )}
                        </div>
                        {item.dates.trim() && (
                          <p className="text-[10.5px] font-medium whitespace-nowrap" style={{ color: "#64748b" }}>
                            {item.dates.trim()}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              </>
            )}

            {parseSkills(resume.skills).length > 0 && (
              <>
                <PaperHeading>Skills</PaperHeading>
                <p className="text-[11.5px] leading-5" style={{ color: "#334155" }}>
                  {parseSkills(resume.skills).join(" · ")}
                </p>
              </>
            )}
          </div>
          <p className="mt-2 text-[11px] text-slate-500">
            This preview stays white like printed paper in every theme. The PDF uses the same single-column layout.
          </p>
        </div>
      </div>
    </ToolPanel>
  );
}

/* ------------------------------------------------------------------ */
/* 96. Business Plan Generator                                         */
/* ------------------------------------------------------------------ */

const PLAN_FIELDS: { key: keyof BusinessPlanInput; label: string; placeholder: string; area?: boolean; rows?: number; hint?: string; half?: boolean }[] = [
  { key: "businessName", label: "Business name", placeholder: "Riverbend Coffee Roasters" },
  { key: "pitch", label: "One-line pitch", placeholder: "What the business does and who it helps", area: true, rows: 2 },
  { key: "industry", label: "Industry", placeholder: "Food and beverage — coffee roasting" },
  { key: "customers", label: "Target customers", placeholder: "Who buys, where they are and what they need", area: true, rows: 2 },
  { key: "products", label: "Products or services", placeholder: "One per line", area: true, rows: 3, hint: "One product or service per line." },
  { key: "pricing", label: "Pricing and revenue model", placeholder: "How you charge and why customers will pay", area: true, rows: 2 },
  { key: "startupCosts", label: "Startup costs ($)", placeholder: "38000", half: true },
  { key: "monthlyCosts", label: "Monthly running costs ($)", placeholder: "4200", half: true },
  { key: "averagePrice", label: "Average sale price ($)", placeholder: "18", half: true },
  { key: "funding", label: "Funding needed ($)", placeholder: "25000", half: true },
  { key: "location", label: "Location or online", placeholder: "Shop, roastery or online store" },
  { key: "team", label: "Team", placeholder: "Founder and key roles", area: true, rows: 2 },
  { key: "goals", label: "First-year goals", placeholder: "One goal per line", area: true, rows: 3, hint: "One goal per line." },
];

const MONEY_KEYS = new Set<keyof BusinessPlanInput>(["startupCosts", "monthlyCosts", "averagePrice", "funding"]);

export function BusinessPlanGenerator() {
  const [input, setInput] = useState<BusinessPlanInput>(DEFAULT_BUSINESS_PLAN_INPUT);
  const [plan, setPlan] = useState<BusinessPlan | null>(null);

  function setField(key: keyof BusinessPlanInput, value: string) {
    setInput((current) => ({ ...current, [key]: value }));
  }

  const markdown = plan ? businessPlanToMarkdown(plan) : "";

  return (
    <ToolPanel>
      <div className="grid gap-4">
        <div className="grid gap-3 sm:grid-cols-2">
          {PLAN_FIELDS.map((field) => (
            <div key={field.key} className={field.half ? "" : "sm:col-span-2"}>
              {field.area ? (
                <TextArea
                  label={field.label}
                  rows={field.rows ?? 2}
                  hint={field.hint}
                  value={input[field.key]}
                  placeholder={field.placeholder}
                  onChange={(event) => setField(field.key, event.target.value)}
                />
              ) : (
                <Input
                  label={field.label}
                  hint={field.hint}
                  value={input[field.key]}
                  placeholder={field.placeholder}
                  inputMode={MONEY_KEYS.has(field.key) ? "decimal" : undefined}
                  onChange={(event) => setField(field.key, event.target.value)}
                />
              )}
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setPlan(generateBusinessPlan(input))}
            className="btn-primary"
          >
            <FileText className="h-4 w-4" /> Generate plan
          </button>
          {plan && <CopyButton value={markdown} label="Copy as Markdown" />}
          {plan && (
            <button
              type="button"
              onClick={() =>
                saveBlob(
                  new Blob([markdown], { type: "text/markdown;charset=utf-8" }),
                  businessPlanFileName(input.businessName)
                )
              }
              className="btn-secondary"
            >
              <Download className="h-4 w-4" /> Download .md
            </button>
          )}
        </div>
        <Hint>
          The plan is built from your answers with a clear template. Blank fields show prompts to fill in. Numbers in
          the Financial Plan are simple sums, not financial advice. Nothing leaves your browser.
        </Hint>

        {plan ? (
          <article className="rounded-xl border border-slate-200 bg-slate-50/60 p-5 sm:p-6" aria-label="Business plan">
            <h2 className="text-xl font-semibold tracking-tight break-words text-slate-900">{plan.title}</h2>
            <ol className="mt-4 space-y-5">
              {plan.sections.map((section, index) => (
                <li key={section.heading}>
                  <h3 className="text-[15px] font-semibold text-slate-900">
                    {index + 1}. {section.heading}
                  </h3>
                  <div className="mt-1.5 space-y-1.5">
                    {section.body.map((line, lineIndex) =>
                      line.startsWith("• ") ? (
                        <p key={lineIndex} className="flex gap-2 text-sm leading-6 text-slate-700">
                          <span aria-hidden="true" className="text-brand-600">
                            •
                          </span>
                          <span className="min-w-0 break-words">{line.slice(2)}</span>
                        </p>
                      ) : (
                        <p key={lineIndex} className="text-sm leading-6 break-words text-slate-700">
                          {line}
                        </p>
                      )
                    )}
                  </div>
                </li>
              ))}
            </ol>
          </article>
        ) : (
          <p className="rounded-xl border border-dashed border-slate-200 px-4 py-6 text-center text-sm text-slate-500">
            Fill in the form and press Generate plan to build your structured business plan.
          </p>
        )}
      </div>
    </ToolPanel>
  );
}

/* ------------------------------------------------------------------ */
/* 97. QR Menu Builder                                                 */
/* ------------------------------------------------------------------ */

export function QrMenuBuilder() {
  const [menu, setMenu] = useState<MenuData>(DEFAULT_MENU);
  const [link, setLink] = useState("");
  const [qr, setQr] = useState("");
  const [qrBusy, setQrBusy] = useState(false);
  const [qrError, setQrError] = useState("");

  const clean = useMemo(() => normalizeMenu(menu), [menu]);
  const textMenu = useMemo(() => menuToText(menu), [menu]);
  const linkValue = link.trim();
  const linkInvalid = linkValue.length > 0 && !isValidMenuLink(linkValue);

  useEffect(() => {
    if (!linkValue || !isValidMenuLink(linkValue)) {
      setQr("");
      setQrError("");
      setQrBusy(false);
      return;
    }
    let cancelled = false;
    setQrBusy(true);
    const timer = window.setTimeout(async () => {
      try {
        const QRCode = (await import("qrcode")).default;
        const dataUrl = await QRCode.toDataURL(linkValue, { width: 480, margin: 2 });
        if (!cancelled) {
          setQr(dataUrl);
          setQrError("");
        }
      } catch {
        if (!cancelled) {
          setQr("");
          setQrError("Could not make the QR code. Check the link and try again.");
        }
      } finally {
        if (!cancelled) setQrBusy(false);
      }
    }, 250);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [linkValue]);

  function updateField(key: "restaurant" | "tagline" | "currency", value: string) {
    setMenu((current) => ({ ...current, [key]: value }));
  }

  function updateSection(sectionIndex: number, patch: Partial<{ title: string }>) {
    setMenu((current) => ({
      ...current,
      sections: current.sections.map((section, index) =>
        index === sectionIndex ? { ...section, ...patch } : section
      ),
    }));
  }

  function addSection() {
    setMenu((current) => ({
      ...current,
      sections: [...current.sections, { title: "New section", items: [{ name: "", description: "", price: "" }] }],
    }));
  }

  function removeSection(sectionIndex: number) {
    setMenu((current) => ({ ...current, sections: current.sections.filter((_, index) => index !== sectionIndex) }));
  }

  function updateItem(sectionIndex: number, itemIndex: number, patch: Partial<{ name: string; description: string; price: string }>) {
    setMenu((current) => ({
      ...current,
      sections: current.sections.map((section, index) =>
        index === sectionIndex
          ? { ...section, items: section.items.map((item, i) => (i === itemIndex ? { ...item, ...patch } : item)) }
          : section
      ),
    }));
  }

  function addItem(sectionIndex: number) {
    setMenu((current) => ({
      ...current,
      sections: current.sections.map((section, index) =>
        index === sectionIndex ? { ...section, items: [...section.items, { name: "", description: "", price: "" }] } : section
      ),
    }));
  }

  function removeItem(sectionIndex: number, itemIndex: number) {
    setMenu((current) => ({
      ...current,
      sections: current.sections.map((section, index) =>
        index === sectionIndex ? { ...section, items: section.items.filter((_, i) => i !== itemIndex) } : section
      ),
    }));
  }

  function downloadHtml() {
    saveBlob(new Blob([menuToHtml(menu)], { type: "text/html;charset=utf-8" }), menuFileName(menu.restaurant));
  }

  return (
    <ToolPanel>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,380px)]">
        {/* ---------------- Form ---------------- */}
        <div className="grid content-start gap-4">
          <section className="grid gap-3 rounded-xl border border-slate-200 p-4">
            <h3 className={sectionTitle}>Restaurant</h3>
            <div className="grid gap-3 sm:grid-cols-2">
              <Input
                label="Restaurant name"
                value={menu.restaurant}
                maxLength={80}
                placeholder="Green Olive Café"
                onChange={(event) => updateField("restaurant", event.target.value)}
              />
              <Select
                label="Currency symbol"
                value={menu.currency}
                onChange={(event) => updateField("currency", event.target.value)}
                options={MENU_CURRENCIES.map((item) => ({ value: item.value, label: item.label }))}
              />
            </div>
            <Input
              label="Tagline"
              value={menu.tagline}
              maxLength={120}
              placeholder="Fresh Mediterranean plates, made each morning"
              onChange={(event) => updateField("tagline", event.target.value)}
            />
          </section>

          {menu.sections.map((section, sectionIndex) => (
            <section key={sectionIndex} className="grid gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3 sm:p-4">
              <div className="flex items-end gap-2">
                <div className="min-w-0 flex-1">
                  <Input
                    aria-label={`Section ${sectionIndex + 1} title`}
                    placeholder="Section title, e.g. Starters"
                    value={section.title}
                    maxLength={60}
                    onChange={(event) => updateSection(sectionIndex, { title: event.target.value })}
                  />
                </div>
                <button
                  type="button"
                  aria-label={`Remove section ${sectionIndex + 1}`}
                  title="Remove section"
                  onClick={() => removeSection(sectionIndex)}
                  className="mb-0.5 grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-slate-200 bg-white text-slate-500 transition hover:border-rose-300 hover:text-rose-600"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>

              <div className="grid gap-2">
                {section.items.map((item, itemIndex) => (
                  <div key={itemIndex} className="rounded-xl border border-slate-200 bg-white p-2.5">
                    <div className="grid items-center gap-2 sm:grid-cols-[minmax(0,1fr)_104px_38px]">
                      <input
                        className="field"
                        aria-label={`Section ${sectionIndex + 1} item ${itemIndex + 1} name`}
                        placeholder="Item name"
                        value={item.name}
                        maxLength={80}
                        onChange={(event) => updateItem(sectionIndex, itemIndex, { name: event.target.value })}
                      />
                      <input
                        className="field sm:text-right"
                        aria-label={`Section ${sectionIndex + 1} item ${itemIndex + 1} price`}
                        placeholder="Price"
                        inputMode="decimal"
                        value={item.price}
                        maxLength={20}
                        onChange={(event) => updateItem(sectionIndex, itemIndex, { price: event.target.value })}
                      />
                      <button
                        type="button"
                        aria-label={`Remove item ${itemIndex + 1} from section ${sectionIndex + 1}`}
                        title="Remove item"
                        onClick={() => removeItem(sectionIndex, itemIndex)}
                        className="grid h-10 w-10 place-items-center justify-self-end rounded-xl border border-slate-200 text-slate-500 transition hover:border-rose-300 hover:text-rose-600 sm:h-9 sm:w-9"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <input
                      className="field mt-2"
                      aria-label={`Section ${sectionIndex + 1} item ${itemIndex + 1} description`}
                      placeholder="Description (optional)"
                      value={item.description}
                      maxLength={140}
                      onChange={(event) => updateItem(sectionIndex, itemIndex, { description: event.target.value })}
                    />
                  </div>
                ))}
              </div>

              <div>
                <button
                  type="button"
                  onClick={() => addItem(sectionIndex)}
                  className="btn-secondary !px-3 !py-1.5 text-[12px]"
                >
                  <Plus className="h-3.5 w-3.5" /> Add item to section {sectionIndex + 1}
                </button>
              </div>
            </section>
          ))}

          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={addSection} className="btn-secondary">
              <Plus className="h-4 w-4" /> Add section
            </button>
            <button type="button" onClick={downloadHtml} className="btn-primary">
              <Download className="h-4 w-4" /> Download menu HTML
            </button>
            <CopyButton value={textMenu} label="Copy text menu" />
          </div>
          <Hint>
            The download is one ready-to-open HTML file with your menu and styling inside it. Host it on any web
            address, then paste that link in the QR panel.
          </Hint>
        </div>

        {/* ---------------- Preview and QR ---------------- */}
        <div>
          <p className="label">Menu preview</p>
          <div
            aria-label="Menu preview"
            className="rounded-2xl border p-6 shadow-sm"
            style={{ backgroundColor: "#f7f3ea", color: "#2a241c", borderColor: "#e2d8c6", fontFamily: "Georgia, 'Times New Roman', serif" }}
          >
            <div className="pb-4 text-center" style={{ borderBottom: "2px solid #2a241c" }}>
              <p className="text-[24px] leading-tight font-semibold break-words" style={{ color: "#2a241c" }}>
                {clean.restaurant || "Your Restaurant"}
              </p>
              {clean.tagline && (
                <p className="mt-1 text-[13px] italic break-words" style={{ color: "#6b5e4c" }}>
                  {clean.tagline}
                </p>
              )}
            </div>

            {clean.sections.length === 0 && (
              <p className="mt-6 text-center text-[13px]" style={{ color: "#6b5e4c" }}>
                Add a section and at least one item to see the menu here.
              </p>
            )}

            {clean.sections.map((section, index) => (
              <div key={index} className="mt-5">
                {section.title && (
                  <p
                    className="pb-1.5 text-[11px] font-bold tracking-[0.16em] uppercase"
                    style={{ color: "#6b4f2a", borderBottom: "1px solid #d9cdb8" }}
                  >
                    {section.title}
                  </p>
                )}
                <ul className="mt-1">
                  {section.items.map((item, itemIndex) => (
                    <li key={itemIndex} className="py-1.5">
                      <div className="flex items-baseline gap-2">
                        <span className="text-[14px] font-semibold break-words" style={{ color: "#2a241c" }}>
                          {item.name || "Item"}
                        </span>
                        <span
                          className="min-w-4 flex-1"
                          style={{ borderBottom: "1px dotted #b7a88f", transform: "translateY(-3px)" }}
                        />
                        <span className="text-[13px] font-semibold whitespace-nowrap" style={{ color: "#6b4f2a" }}>
                          {formatMenuPrice(item.price, clean.currency)}
                        </span>
                      </div>
                      {item.description && (
                        <p className="mt-0.5 text-[12px] break-words" style={{ color: "#6b5e4c" }}>
                          {item.description}
                        </p>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          <div className="mt-4 rounded-xl border border-slate-200 p-4">
            <div className="flex items-center gap-2">
              <QrCode className="h-4 w-4 text-slate-500" />
              <h3 className="text-sm font-semibold text-slate-800">QR code for your menu</h3>
            </div>
            <p className="mt-1 text-[12px] leading-5 text-slate-500">
              Host the downloaded menu file on any web address, paste the link here, and the QR code opens it. The QR
              code holds the link only, so the menu stays in your control.
            </p>
            <div className="mt-3">
              <Input
                label="Menu link (optional)"
                placeholder="https://example.com/menu"
                value={link}
                maxLength={300}
                onChange={(event) => setLink(event.target.value)}
              />
            </div>
            {linkInvalid && (
              <div className="mt-2">
                <ErrorNote message="Enter a full link that starts with http:// or https://." />
              </div>
            )}
            {qrBusy && (
              <p className="mt-3 flex items-center gap-2 text-[12px] text-slate-500">
                <Loader2 className="h-4 w-4 animate-spin" /> Making QR code…
              </p>
            )}
            {qrError && (
              <div className="mt-2">
                <ErrorNote message={qrError} />
              </div>
            )}
            {qr && !qrBusy && (
              <div className="mt-3 flex flex-col items-center gap-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={qr}
                  alt="QR code for the menu link"
                  className="h-40 w-40 rounded-xl border border-slate-200 bg-white p-2"
                />
                <DownloadLink href={qr} filename={menuQrFileName(menu.restaurant)} label="Download QR PNG" />
              </div>
            )}
            {!linkValue && (
              <p className="mt-2 text-[11.5px] text-slate-500">
                No link yet. Download the menu HTML, upload it to your site, then paste the link above.
              </p>
            )}
          </div>
        </div>
      </div>
    </ToolPanel>
  );
}

