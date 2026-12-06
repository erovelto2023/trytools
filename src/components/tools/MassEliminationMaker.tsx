"use client";

import { useState } from "react";
import {
  BookOpen,
  CheckCircle2,
  Download,
  Eye,
  EyeOff,
  FileText,
  Layers3,
  Loader2,
  RefreshCw,
  Users,
  XCircle,
} from "lucide-react";
import {
  defaultMassEliminationSettings,
  generateMassEliminationBook,
} from "@/lib/mass-elimination/engine";
import { downloadMassEliminationPdf } from "@/lib/mass-elimination/pdf";
import {
  MASS_CLUE_COMPLEXITIES,
  MASS_CLUE_KINDS,
  MASS_CLUE_SECTIONS,
  MASS_DIFFICULTIES,
  MASS_MYSTERY_TYPES,
  massMysteryNoun,
} from "@/lib/mass-elimination/types";
import type {
  MassBookDesign,
  MassClueKind,
  MassEliminationBook,
  MassEliminationSettings,
} from "@/lib/mass-elimination/types";
import { ErrorNote, Hint, Input, Select, Stat, TextArea, Toggle } from "./ui";

const initialSettings = defaultMassEliminationSettings();

const CLUE_KIND_DETAILS: Record<MassClueKind, string> = {
  "Name characteristics": "Letters, length, vowels and the unique sequence.",
  "Syllable characteristics": "How many syllables the answer's first name contains.",
  "Phonetic clues": "Opening sounds and sound-alike relationships.",
  "Rhyming relationships": "Names that rhyme with, or sound unlike, the answer.",
  "Word patterns": "Repeated letters, first and last letters, and letter shapes.",
  "Initial combinations": "First-and-last letter pairs and their order.",
  "Anagrams and hidden words": "Words hidden inside the answer or rearranged from it.",
  "Letter frequency": "Which letters repeat most often in the answer.",
  "Page characteristics": "Page numbers, repeated names and page contents.",
  Proximity: "Distance from named anchors in the register.",
  "Alphabetical relationships": "Whether the name comes before or after a reference.",
  "External knowledge": "Presidents, the Kardashian family and the Beatles.",
  "Chapter relationships": "Chapter titles, positions and chapter contents.",
  "Book layout relationships": "Facing pages and other printed-page relationships.",
  "Page positions": "Thirds and bands of the page, not printed columns.",
  "Entry positions": "The answer's place in the printed sequence of names.",
  "Boundary positions": "First or last entries and chapter boundaries.",
  "Page density and distribution": "Exact page counts, halves and page-to-page comparisons.",
  "Position symmetry": "Mirrored positions across facing pages.",
  "Combination clues": "Two true facts combined into a single harder question.",
  "Shared characteristics": "Letters shared with named reference candidates.",
  "Group membership": "Belonging to a defined name or page group.",
  "Relative ranking": "The answer's rank on its page by length or alphabet.",
  "Nearest neighbor": "Which named reference the answer sits closest to.",
  "Exclusion relationships": "Traits or initials the answer does not share.",
  "Multiple reference relationships": "Conditions involving two or more reference names.",
  "Page mathematics": "Divisibility, factors and arithmetic on the page number.",
  "Number sequences": "Prime, Fibonacci and other page-number sequences.",
  "Digit relationships": "Digit sums, products and digit positions.",
  "Counting patterns": "Exact counts of initials, vowels or name lengths on a page.",
  "Odd and even patterns": "Page, chapter and position parity.",
  "Pattern recognition": "Repeated numerical patterns across page numbers.",
  "Geographical knowledge": "Country and city names hidden in the answer.",
  "Historical and literary references": "Shared first names with historical or literary figures.",
  "Pop culture and sports references": "Shared first names with musicians, actors or athletes.",
  "Scientific knowledge": "Shared first names with scientists or element symbols.",
  "Cipher and decoding": "A small letter shift that reveals the answer's initial.",
  "Acrostics": "Initial letters from reference names reveal the answer's opening letter.",
  "Conditional logic": "If the answer has one trait, it must also have another.",
  "Negative logic": "The answer satisfies none of several listed traits.",
  "Cross-chapter deductions": "Comparisons between the answer's chapter and reference chapters.",
};

const COVER_STYLES = [
  { value: "classic", label: "Classic — warm paper and centered type" },
  { value: "modern", label: "Modern — left-aligned with an accent bar" },
  { value: "minimal", label: "Minimal — clean white with a thin frame" },
];

const PRINT_PRESETS = [
  { value: "digital", label: "Digital — US Letter 8.5 × 11 in" },
  { value: "kdp-6x9", label: "Amazon KDP — 6 × 9 in" },
];

const PAGE_BORDERS = [
  { value: "none", label: "No border" },
  { value: "hairline", label: "Single hairline" },
  { value: "double", label: "Double rule" },
];

const PAGE_NOTE_LINES = [
  { value: "0", label: "No ruled lines" },
  { value: "3", label: "3 ruled lines" },
  { value: "4", label: "4 ruled lines" },
  { value: "5", label: "5 ruled lines" },
  { value: "8", label: "8 ruled lines" },
];

const PAGE_SIZE_VARIATIONS = [
  { value: "0", label: "Fixed page size" },
  { value: "10", label: "Slight variation (+10%)" },
  { value: "25", label: "Moderate variation (+25%)" },
  { value: "40", label: "Wide variation (+40%)" },
];

export default function MassEliminationMaker() {
  const [settings, setSettings] = useState<MassEliminationSettings>(initialSettings);
  const [book, setBook] = useState<MassEliminationBook | null>(null);
  const [busy, setBusy] = useState<"book" | "key" | null>(null);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState("");
  const [answerVisible, setAnswerVisible] = useState(false);

  function update<K extends keyof MassEliminationSettings>(key: K, value: MassEliminationSettings[K]) {
    setSettings((current) => ({ ...current, [key]: value }));
    setAnswerVisible(false);
  }

  function toggleClueKind(kind: MassClueKind) {
    if (kind === "Name characteristics") return;
    setSettings((current) => {
      const hasKind = current.clueKinds.includes(kind);
      return {
        ...current,
        clueKinds: hasKind
          ? current.clueKinds.filter((item) => item !== kind)
          : MASS_CLUE_KINDS.filter((item) => item === kind || current.clueKinds.includes(item)),
      };
    });
    setAnswerVisible(false);
  }

  function updateMystery(value: MassEliminationSettings["mystery"]) {
    setSettings((current) => {
      const currentType = MASS_MYSTERY_TYPES.find((item) => item.value === current.mystery);
      const nextType = MASS_MYSTERY_TYPES.find((item) => item.value === value);
      const titleIsDefault = currentType ? current.title === currentType.title : false;
      return {
        ...current,
        mystery: value,
        title: titleIsDefault && nextType ? nextType.title : current.title,
      };
    });
    setAnswerVisible(false);
  }

  function updateDesign<K extends keyof MassBookDesign>(key: K, value: MassBookDesign[K]) {
    setSettings((current) => ({
      ...current,
      design: { ...current.design, [key]: value },
    }));
    setAnswerVisible(false);
  }

  async function generate() {
    setGenerating(true);
    setError("");
    try {
      await new Promise((resolve) => setTimeout(resolve, 0));
      const next = generateMassEliminationBook(settings);
      setBook(next);
      setAnswerVisible(false);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not generate the mystery book.");
    } finally {
      setGenerating(false);
    }
  }

  async function exportPdf(answersOnly: boolean) {
    if (!book) return;
    setBusy(answersOnly ? "key" : "book");
    setError("");
    try {
      await downloadMassEliminationPdf(book, { answersOnly });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not export the PDF.");
    } finally {
      setBusy(null);
    }
  }

  const pageCount = settings.chapters * 5;
  const nameCount = pageCount * settings.namesPerPage;
  const nameCountLabel = settings.pageSizeVariation > 0 ? `${nameCount.toLocaleString()}+` : nameCount.toLocaleString();
  const mysteryNoun = massMysteryNoun(settings.mystery);
  const difficulty =
    MASS_DIFFICULTIES.find((item) => item.value === settings.difficulty) ?? MASS_DIFFICULTIES[2];

  return (
    <div className="space-y-5">
      <div className="card overflow-hidden">
        <div className="border-b border-amber-200/70 bg-[#fbf7ee] p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-5">
            <div className="max-w-3xl">
              <p className="text-[11px] font-semibold tracking-[0.16em] text-amber-700 uppercase">
                Mass elimination mystery
              </p>
              <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
                Mass Elimination Mystery Book Maker
              </h1>
              <p className="mt-2 text-sm leading-6 text-slate-600">
                Build one mystery book with a long register of first names, printed one after another across
                virtual pages and chapters. The questions leave exactly one {mysteryNoun}; readers cross off names
                until only the answer survives. No last names are used.
              </p>
            </div>
            <div className="rounded-xl border border-amber-200 bg-white px-4 py-3 text-[11px] leading-5 text-amber-900 shadow-sm">
              <strong className="block">Questions, not portraits.</strong>
              No grids. No illustrations. Just a register, the clues and one answer.
            </div>
          </div>
        </div>

        {!book ? (
          <div className="p-5 sm:p-6">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="sm:col-span-2">
                <Input
                  label="Book title"
                  value={settings.title}
                  onChange={(event) => update("title", event.target.value)}
                />
              </div>
              <div className="sm:col-span-2">
                <Input
                  label="Subtitle"
                  value={settings.subtitle}
                  onChange={(event) => update("subtitle", event.target.value)}
                />
              </div>
              <Input
                label="Chapters"
                type="number"
                min={6}
                max={12}
                value={settings.chapters}
                onChange={(event) =>
                  update("chapters", Math.max(6, Math.min(12, Number(event.target.value) || 8)))
                }
                hint="Five virtual pages per chapter."
              />
              <Input
                label="Minimum names per page"
                type="number"
                min={40}
                max={240}
                value={settings.namesPerPage}
                onChange={(event) =>
                  update("namesPerPage", Math.max(40, Math.min(240, Number(event.target.value) || 240)))
                }
                hint="The minimum size. Variation can add names, creating pages with different counts."
              />
              <Select
                label="Page size variation"
                value={String(settings.pageSizeVariation)}
                onChange={(event) => update("pageSizeVariation", Number(event.target.value))}
                options={PAGE_SIZE_VARIATIONS}
              />
              <Input
                label="Questions"
                type="number"
                min={18}
                max={30}
                value={settings.questionCount}
                onChange={(event) =>
                  update("questionCount", Math.max(18, Math.min(30, Number(event.target.value) || 18)))
                }
                hint="Every question is true for the answer."
              />
              <Input
                label="Seed"
                type="number"
                value={settings.seed}
                onChange={(event) => update("seed", Math.round(Number(event.target.value) || 1))}
                hint="The same seed rebuilds the same book."
              />
              <div className="sm:col-span-2">
                <Input
                  label="Solution name"
                  value={settings.answerName}
                  onChange={(event) => update("answerName", event.target.value)}
                  placeholder="Leave blank to let the seed choose"
                  maxLength={14}
                  hint={`Type the first name you want as the ${mysteryNoun}. Reference names (Asasha, Anna, Zach, Kim, Franklin, John, Paul, George, Ringo, Nora) are reserved.`}
                />
              </div>
              <div className="sm:col-span-2">
                <Select
                  label="Mystery objective"
                  value={settings.mystery}
                  onChange={(event) => updateMystery(event.target.value as MassEliminationSettings["mystery"])}
                  options={MASS_MYSTERY_TYPES.map((item) => ({ value: item.value, label: item.label }))}
                />
              </div>
              <div className="sm:col-span-2">
                <Select
                  label="Difficulty"
                  value={settings.difficulty}
                  onChange={(event) =>
                    update("difficulty", event.target.value as MassEliminationSettings["difficulty"])
                  }
                  options={MASS_DIFFICULTIES.map((item) => ({ value: item.value, label: item.label }))}
                />
                <p className="mt-1.5 text-[11px] text-slate-400">
                  {difficulty.detail} Clue complexity controls the combination mix.
                </p>
              </div>
              <div className="sm:col-span-2">
                <Select
                  label="Clue complexity"
                  value={settings.clueComplexity}
                  onChange={(event) =>
                    update("clueComplexity", event.target.value as MassEliminationSettings["clueComplexity"])
                  }
                  options={MASS_CLUE_COMPLEXITIES.map((item) => ({ value: item.value, label: item.label }))}
                />
                <p className="mt-1.5 text-[11px] text-slate-400">
                  {MASS_CLUE_COMPLEXITIES.find((item) => item.value === settings.clueComplexity)?.detail}
                </p>
              </div>
            </div>

            <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50/60 p-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <p className="text-[11px] font-semibold tracking-[0.14em] text-slate-500 uppercase">
                    Question types
                  </p>
                  <p className="mt-1 text-[12px] text-slate-600">
                    Choose the clue families this book may use.
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-[11px] font-medium text-slate-500">
                    {settings.clueKinds.length} of {MASS_CLUE_KINDS.length} selected
                  </span>
                  <button
                    type="button"
                    className="text-[11px] font-semibold text-amber-700 underline-offset-2 hover:underline"
                    onClick={() => update("clueKinds", [...MASS_CLUE_KINDS])}
                  >
                    Select all
                  </button>
                </div>
              </div>
              <div className="mt-3 space-y-4">
                {MASS_CLUE_SECTIONS.map((section) => {
                  const selectedInSection = section.kinds.filter((kind) =>
                    settings.clueKinds.includes(kind)
                  ).length;
                  return (
                    <div key={section.title}>
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <p className="text-[10px] font-semibold tracking-[0.12em] text-slate-500 uppercase">
                          {section.title}
                        </p>
                        <span className="text-[10px] text-slate-400">
                          {selectedInSection} of {section.kinds.length}
                        </span>
                      </div>
                      <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                        {section.kinds.map((kind) => {
                          const checked = settings.clueKinds.includes(kind);
                          const required = kind === "Name characteristics";
                          return (
                            <label
                              key={kind}
                              className={`flex cursor-pointer items-start gap-2.5 rounded-lg border px-3 py-2.5 transition ${
                                checked
                                  ? "border-amber-300 bg-white shadow-xs"
                                  : "border-slate-200 bg-white/60 hover:border-slate-300"
                              } ${required ? "cursor-default" : ""}`}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                disabled={required}
                                onChange={() => toggleClueKind(kind)}
                                className="mt-0.5 h-3.5 w-3.5 shrink-0 accent-amber-600"
                              />
                              <span>
                                <span className="block text-[12px] font-medium text-slate-800">
                                  {kind}
                                  {required ? " (required)" : ""}
                                </span>
                                <span className="mt-0.5 block text-[10px] leading-4 text-slate-400">
                                  {CLUE_KIND_DETAILS[kind]}
                                </span>
                              </span>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="mt-3">
                <Hint>
                  Name characteristics stays on because its unique letter sequence is the final clue that
                  guarantees exactly one name survives. Page characteristics adds page-size and repeated-name
                  clues. Clue complexity controls the combination mix; the seed rotates which selected families
                  appear first.
                </Hint>
              </div>
            </div>

            <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50/60 p-4">
              <div>
                <p className="text-[11px] font-semibold tracking-[0.14em] text-slate-500 uppercase">
                  Book design
                </p>
                <p className="mt-1 text-[12px] text-slate-600">
                  Shape the cover, front matter, clue pages, page frames and back matter. The table of contents
                  uses the actual PDF page numbers.
                </p>
              </div>

              <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <div>
                  <Select
                    label="Print preset"
                    value={settings.design.printPreset}
                    onChange={(event) =>
                      updateDesign("printPreset", event.target.value as MassBookDesign["printPreset"])
                    }
                    options={PRINT_PRESETS}
                  />
                  <p className="mt-1.5 text-[11px] text-slate-400">
                    KDP uses a 6 × 9 in trim, 0.75 in head/foot margins, and a mirrored gutter sized from the
                    finished page count. Bleed adds 0.125 in to the page size.
                  </p>
                </div>
                {settings.design.printPreset === "kdp-6x9" && (
                  <Toggle
                    label="Include 0.125 in bleed"
                    checked={settings.design.kdpBleed}
                    onChange={(value) => updateDesign("kdpBleed", value)}
                  />
                )}
                <Select
                  label="Cover style"
                  value={settings.design.coverStyle}
                  onChange={(event) =>
                    updateDesign("coverStyle", event.target.value as MassBookDesign["coverStyle"])
                  }
                  options={COVER_STYLES}
                />
                <div>
                  <Input
                    label="Accent colour"
                    type="color"
                    value={settings.design.accentColor}
                    onChange={(event) => updateDesign("accentColor", event.target.value)}
                  />
                  <p className="mt-1.5 text-[11px] text-slate-400">Used for cover, borders and headings.</p>
                </div>
                <Select
                  label="Interior page border"
                  value={settings.design.pageBorder}
                  onChange={(event) =>
                    updateDesign("pageBorder", event.target.value as MassBookDesign["pageBorder"])
                  }
                  options={PAGE_BORDERS}
                />
                <div className="sm:col-span-2 lg:col-span-3">
                  <Input
                    label="Cover tagline"
                    value={settings.design.coverTagline}
                    onChange={(event) => updateDesign("coverTagline", event.target.value)}
                    hint="Printed beneath the cover subtitle."
                  />
                </div>
              </div>

              <div className="mt-4 rounded-lg border border-slate-200 bg-white/70 p-3">
                <p className="text-[11px] font-semibold tracking-[0.12em] text-slate-500 uppercase">
                  Register page notes
                </p>
                <p className="mt-1 text-[11px] text-slate-500">
                  Adds a small note panel to the spare space at the bottom of every name-register page.
                </p>
                <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  <Toggle
                    label="Page note panel"
                    checked={settings.design.showRegisterPageExtras}
                    onChange={(value) => updateDesign("showRegisterPageExtras", value)}
                  />
                  <Select
                    label="Blank note lines"
                    value={String(settings.design.pageNoteLines)}
                    onChange={(event) => updateDesign("pageNoteLines", Number(event.target.value))}
                    options={PAGE_NOTE_LINES}
                  />
                  <Input
                    label="Page note heading"
                    value={settings.design.pageNoteHeading}
                    onChange={(event) => updateDesign("pageNoteHeading", event.target.value)}
                  />
                  <div className="sm:col-span-2">
                    <TextArea
                      label="Note printed on every register page"
                      value={settings.design.pageNoteText}
                      onChange={(event) => updateDesign("pageNoteText", event.target.value)}
                      rows={2}
                      placeholder="Optional: add a clue tip, a reminder or a page-specific instruction"
                    />
                  </div>
                </div>
              </div>

              <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <Toggle
                  label="White print-friendly pages"
                  checked={settings.design.printFriendlyPages}
                  onChange={(value) => updateDesign("printFriendlyPages", value)}
                />
                <Toggle label="Table of contents" checked={settings.design.showToc} onChange={(value) => updateDesign("showToc", value)} />
                <Toggle label="Copyright page" checked={settings.design.showCopyright} onChange={(value) => updateDesign("showCopyright", value)} />
                <Toggle label="Notes pages" checked={settings.design.showNotesPage} onChange={(value) => updateDesign("showNotesPage", value)} />
                <Toggle label="Clue-type labels" checked={settings.design.showClueTypes} onChange={(value) => updateDesign("showClueTypes", value)} />
                <Toggle label="Answer-key audit" checked={settings.design.showAudit} onChange={(value) => updateDesign("showAudit", value)} />
              </div>
              <p className="mt-2 text-[11px] text-slate-400">
                White pages are safest for Amazon KDP-style printing. Turn this off for a decorative, coloured PDF.
              </p>

              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <TextArea
                    label="Copyright text"
                    value={settings.design.copyrightText}
                    onChange={(event) => updateDesign("copyrightText", event.target.value)}
                    rows={3}
                  />
                </div>
                <TextArea
                  label="Dedication"
                  value={settings.design.dedication}
                  onChange={(event) => updateDesign("dedication", event.target.value)}
                  rows={2}
                  placeholder="Optional dedication"
                />
                <TextArea
                  label="Introduction note"
                  value={settings.design.introduction}
                  onChange={(event) => updateDesign("introduction", event.target.value)}
                  rows={2}
                  placeholder="Optional note before the rules"
                />
                <Input
                  label="Clue page heading"
                  value={settings.design.cluesHeading}
                  onChange={(event) => updateDesign("cluesHeading", event.target.value)}
                />
                <Input
                  label="Answer-key heading"
                  value={settings.design.answerKeyHeading}
                  onChange={(event) => updateDesign("answerKeyHeading", event.target.value)}
                />
                <div className="sm:col-span-2">
                  <TextArea
                    label="Clue page introduction"
                    value={settings.design.cluesIntro}
                    onChange={(event) => updateDesign("cluesIntro", event.target.value)}
                    rows={2}
                  />
                </div>
                <Input
                  label="Back-matter heading"
                  value={settings.design.backMatterHeading}
                  onChange={(event) => updateDesign("backMatterHeading", event.target.value)}
                />
                <Input
                  label="Notes heading"
                  value={settings.design.notesHeading}
                  onChange={(event) => updateDesign("notesHeading", event.target.value)}
                />
                <div className="sm:col-span-2">
                  <TextArea
                    label="Back-matter text"
                    value={settings.design.backMatterText}
                    onChange={(event) => updateDesign("backMatterText", event.target.value)}
                    rows={3}
                  />
                </div>
              </div>
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-amber-100 bg-amber-50/60 px-4 py-3">
              <div className="flex flex-wrap items-center gap-3 text-[12px] text-slate-600">
                <span className="inline-flex items-center gap-1.5 font-medium text-slate-800">
                  <Users className="h-3.5 w-3.5 text-amber-700" />
                  {nameCountLabel} names
                </span>
                <span className="text-amber-700/40">/</span>
                <span>{pageCount} pages</span>
                <span className="text-amber-700/40">/</span>
                <span>{settings.questionCount} questions</span>
              </div>
              <button type="button" className="btn-primary" onClick={() => void generate()} disabled={generating}>
                {generating ? <Loader2 className="h-4 w-4 animate-spin" /> : <BookOpen className="h-4 w-4" />}
                {generating ? "Building the mystery..." : "Generate mystery book"}
              </button>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <Hint>
                Each book is checked for exactly one surviving name. Questions use name, page, proximity,
                chapter and reference-book logic.
              </Hint>
            </div>
            <div className="mt-3">
              <ErrorNote message={error} />
            </div>
          </div>
        ) : (
          <>
            <div className="p-5 sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <p className="text-[11px] font-semibold tracking-[0.16em] text-amber-700 uppercase">
                    Verified mystery book
                  </p>
                  <h2 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">{book.title}</h2>
                  <p className="mt-1 text-sm text-slate-500">{book.subtitle}</p>
                  <p className="mt-2 text-[11px] text-slate-400">
                    {book.author} · seed {book.settings.seed} · {book.settings.questionCount} questions ·{" "}
                    {book.settings.clueKinds.length} clue types
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button type="button" className="btn-secondary" onClick={() => setBook(null)}>
                    <RefreshCw className="h-4 w-4" /> Edit setup
                  </button>
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => void exportPdf(true)}
                    disabled={Boolean(busy)}
                  >
                    {busy === "key" ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileText className="h-4 w-4" />}
                    Answer key PDF
                  </button>
                  <button
                    type="button"
                    className="btn-primary"
                    onClick={() => void exportPdf(false)}
                    disabled={Boolean(busy)}
                  >
                    {busy === "book" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
                    PDF interior
                  </button>
                </div>
              </div>

              <div className="mt-5 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                <Stat label="Names" value={book.quality.totals.candidates.toLocaleString()} />
                <Stat label="Questions" value={book.quality.totals.clues} />
                <Stat label="Pages" value={book.quality.totals.pages} />
                <Stat label="Chapters" value={book.quality.totals.chapters} />
              </div>

              <div className="mt-4 flex items-center gap-2 text-[12px] text-emerald-700">
                {book.quality.valid ? <CheckCircle2 className="h-4 w-4" /> : <XCircle className="h-4 w-4 text-rose-600" />}
                {book.quality.valid
                  ? "Exactly one name survives the full set of questions."
                  : "The questions need attention before export."}
              </div>
              <div className="mt-3">
                <ErrorNote message={error} />
              </div>
            </div>

            <div className="border-t border-slate-100 p-5 sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-[11px] font-semibold tracking-[0.16em] text-amber-700 uppercase">
                    The register
                  </p>
                  <h3 className="mt-1 text-lg font-semibold text-slate-900">
                    {book.candidates.length.toLocaleString()} names across {book.pages.length} virtual pages
                  </h3>
                </div>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setAnswerVisible((visible) => !visible)}
                >
                  {answerVisible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  {answerVisible ? "Hide answer" : "Reveal answer"}
                </button>
              </div>

              <div className="mt-4 grid gap-3 md:grid-cols-2">
                <div className="rounded-xl bg-slate-50 p-4">
                  <p className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase">Book map</p>
                  <div className="mt-3 space-y-2">
                    {book.chapters.map((chapter) => (
                      <div key={chapter.number} className="flex items-center justify-between gap-3 text-[12px]">
                        <span className="truncate text-slate-700">
                          <span className="mr-2 font-semibold text-slate-900">{chapter.number}.</span>
                          {chapter.title}
                        </span>
                        <span className="shrink-0 text-slate-400">pp. {chapter.pageStart}–{chapter.pageEnd}</span>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="rounded-xl bg-[#fbf7ee] p-4 text-[12px] leading-6 text-slate-600">
                  <p className="text-[11px] font-semibold tracking-wide text-amber-800 uppercase">At a glance</p>
                  <p className="mt-2">
                    Every question is true for the {massMysteryNoun(book.settings.mystery)}. Page clues refer to
                    the printed page numbers; facing pages are paired 1–2, 3–4, and so on.
                  </p>
                  <p className="mt-2">
                    The register contains one repeated first name. Each printed entry is a separate candidate.
                  </p>
                  <p className="mt-2">
                    References include US presidents' first names, the Kardashian family and all four Beatles.
                  </p>
                </div>
              </div>

              {answerVisible ? (
                <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-[12px] leading-6 text-emerald-900">
                  <strong>The {massMysteryNoun(book.settings.mystery)} is {book.answerName}.</strong>{" "}
                  {(() => {
                    const answer = book.candidates.find((candidate) => candidate.id === book.answerId);
                    const chapter = book.chapters.find((item) => item.number === answer?.chapterNumber);
                    return `Page ${answer?.pageNumber ?? "?"}${chapter ? `, Chapter ${chapter.number}: ${chapter.title}` : ""}.`;
                  })()}
                </div>
              ) : null}
            </div>
          </>
        )}
      </div>

      {book ? (
        <div className="card p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-[11px] font-semibold tracking-[0.16em] text-amber-700 uppercase">
                The questions
              </p>
              <h3 className="mt-1 text-lg font-semibold text-slate-900">
                {book.clues.length} questions, one answer
              </h3>
              <p className="mt-1 text-[12px] text-slate-500">
                All questions are true for the {massMysteryNoun(book.settings.mystery)}. The answer is kept out of this list.
              </p>
            </div>
            <div className="flex items-center gap-1.5 rounded-lg bg-amber-50 px-2.5 py-1.5 text-[11px] font-medium text-amber-800">
              <Layers3 className="h-3.5 w-3.5" />
              {book.pages.length} virtual pages
            </div>
          </div>

          <div className="mt-4 grid gap-2.5 lg:grid-cols-2">
            {book.clues.map((clue) => (
              <div key={clue.number} className="rounded-xl border border-slate-200 bg-white px-3.5 py-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold text-amber-700">{String(clue.number).padStart(2, "0")}</span>
                  <span className="truncate text-[9px] font-semibold tracking-wide text-slate-400 uppercase">
                    {clue.kind}
                  </span>
                </div>
                <p className="mt-1.5 text-[12px] leading-5 text-slate-700">{clue.text}</p>
              </div>
            ))}
          </div>

          <p className="mt-4 text-[11px] leading-5 text-slate-400">
            The PDF prints the full register in page order, the questions, a separate answer key and the rule-out
            audit. Everything is generated locally in your browser.
          </p>
        </div>
      ) : null}
    </div>
  );
}
