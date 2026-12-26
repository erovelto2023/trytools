"use client";

import { useEffect, useRef, useState } from "react";
import {
  CheckCircle2,
  Download,
  Film,
  History,
  Play,
  RotateCcw,
  Save,
  Scissors,
  Send,
  Sparkles,
  Square,
  Upload,
} from "lucide-react";
import {
  PROMPTER_AI_ACTIONS,
  PROMPTER_FONTS,
  PROMPTER_SHORTCUTS,
  insertMarkup,
  keyLabel,
  prompterModeLabel,
  type PrompterDisplay,
  type PrompterPreset,
  type PrompterProposal,
  type PrompterScript,
  type PrompterShortcutId,
  type PrompterShortcutMap,
} from "@/lib/clipwright-prompter";
import type { Project, PrompterRecording, PrompterVersion } from "@/lib/clipwright";
import { compareScripts, type DiffRow } from "@/lib/clipwright-storyboard";
import { ConfirmButton, CopyButton, Field, ghostBtn, inputClass, panelClass, primaryBtn, secondaryBtn } from "./ui";

const smallBtn =
  "inline-flex items-center justify-center gap-1 rounded-lg border border-[#1e3552] bg-[#0f1f35] px-2 py-1 text-[11px] font-medium text-[#a9c0dd] transition hover:border-[#2c4b73] hover:bg-[#142b47] hover:text-[#eaf2ff] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5aa9ff] disabled:cursor-not-allowed disabled:opacity-40 motion-reduce:transition-none";

/* ------------------------------------------------------------------ */
/* Script editor                                                       */
/* ------------------------------------------------------------------ */

export type ScriptEditorPanelProps = {
  text: string;
  parsed: PrompterScript;
  sourceLabel: string;
  sourceDetail: string;
  newerStoryboard: boolean;
  canUndo: boolean;
  canRedo: boolean;
  onChange: (next: string) => void;
  onUndo: () => void;
  onRedo: () => void;
  onImportStoryboard: () => void;
  onImportFile: (file: File | null | undefined) => void;
  onNewScript: () => void;
  onSaveVersion: () => void;
  onNotice: (message: string) => void;
};

export function ScriptEditorPanel({
  text,
  parsed,
  sourceLabel,
  sourceDetail,
  newerStoryboard,
  canUndo,
  canRedo,
  onChange,
  onUndo,
  onRedo,
  onImportStoryboard,
  onImportFile,
  onNewScript,
  onSaveVersion,
  onNotice,
}: ScriptEditorPanelProps) {
  const areaRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [find, setFind] = useState("");
  const [replace, setReplace] = useState("");
  const [matchCase, setMatchCase] = useState(false);
  const [wholeWord, setWholeWord] = useState(false);
  const [showFind, setShowFind] = useState(false);
  const [findNote, setFindNote] = useState("");

  function applyFormat(kind: "heading" | "subheading" | "break" | "speaker" | "pause" | "say") {
    const area = areaRef.current;
    const start = area?.selectionStart ?? text.length;
    const end = area?.selectionEnd ?? text.length;
    const inserts: Record<typeof kind, { before: string; after: string; placeholder: string }> = {
      heading: { before: "\n# ", after: "", placeholder: "Scene heading" },
      subheading: { before: "\n## ", after: "", placeholder: "Subheading" },
      break: { before: "\n---\n", after: "", placeholder: "" },
      speaker: { before: "\n[speaker: ", after: "]", placeholder: "Name" },
      pause: { before: "\n[pause 2s]\n", after: "", placeholder: "" },
      say: { before: "[say: ", after: "]", placeholder: "word = sounds like" },
    };
    const config = inserts[kind];
    const result = insertMarkup(text, start, end, config.before, config.after, config.placeholder);
    onChange(result.text);
    setFindNote("");
    window.setTimeout(() => {
      const node = areaRef.current;
      if (!node) return;
      node.focus();
      try {
        node.setSelectionRange(result.selectionStart, result.selectionEnd);
      } catch {
        /* Selection is optional. */
      }
    }, 0);
  }

  async function pasteFromClipboard() {
    try {
      if (!navigator.clipboard?.readText) throw new Error("No clipboard read");
      const clip = await navigator.clipboard.readText();
      if (!clip.trim()) {
        onNotice("The clipboard has no text.");
        return;
      }
      const area = areaRef.current;
      const start = area?.selectionStart ?? text.length;
      const end = area?.selectionEnd ?? text.length;
      const next = `${text.slice(0, start)}${clip.slice(0, 20000)}${text.slice(end)}`;
      onChange(next);
      onNotice("Pasted the clipboard text at the cursor.");
    } catch {
      onNotice("The browser blocked clipboard reading. Click the editor and press Ctrl+V to paste.");
      areaRef.current?.focus();
    }
  }

  async function copyText() {
    try {
      if (!navigator.clipboard?.writeText) throw new Error("No clipboard write");
      await navigator.clipboard.writeText(text);
      onNotice("Copied the script to the clipboard.");
    } catch {
      onNotice("The browser blocked the clipboard. Select the text and press Ctrl+C.");
    }
  }

  function findNext() {
    const area = areaRef.current;
    if (!area || !find) {
      setFindNote("Type the words to find first.");
      return;
    }
    const haystack = matchCase ? text : text.toLowerCase();
    const needle = matchCase ? find : find.toLowerCase();
    const from = area.selectionEnd > area.selectionStart ? area.selectionEnd : area.selectionStart;
    let index = haystack.indexOf(needle, from);
    let wrapped = false;
    if (index < 0) {
      index = haystack.indexOf(needle);
      wrapped = index >= 0;
    }
    if (index < 0) {
      setFindNote(`"${find}" was not found.`);
      return;
    }
    area.focus();
    try {
      area.setSelectionRange(index, index + find.length);
    } catch {
      /* Selection is optional. */
    }
    setFindNote(`Found "${find}"${wrapped ? " (from the top)" : ""} at character ${index + 1}.`);
  }

  function replaceAll() {
    if (!find) {
      setFindNote("Type the words to replace first.");
      return;
    }
    const flags = `g${matchCase ? "" : "i"}`;
    const escaped = find.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const pattern = new RegExp(wholeWord ? `\\b${escaped}\\b` : escaped, flags);
    let count = 0;
    const next = text.replace(pattern, () => {
      count += 1;
      return replace;
    });
    if (count === 0) {
      setFindNote(`"${find}" was not found. Nothing changed.`);
      return;
    }
    onChange(next);
    setFindNote(`Replaced ${count} ${count === 1 ? "match" : "matches"}. Use Undo to bring the old text back.`);
    onNotice(`Replaced ${count} ${count === 1 ? "match" : "matches"}.`);
  }

  return (
    <section className={`${panelClass} space-y-3 p-3 sm:p-4`} aria-label="Script editor">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold tracking-tight text-[#eaf2ff]">Script editor</h2>
          <p className="mt-0.5 text-[11px] leading-4 text-[#8fa7c7]">
            Source: {sourceLabel} · {sourceDetail}
          </p>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full border border-[#22b88a]/35 bg-[#22b88a]/10 px-2 py-0.5 text-[10px] font-semibold text-[#22b88a]" title="Every change is saved with this project in this browser.">
          <Save className="h-3 w-3" aria-hidden="true" /> Autosaved
        </span>
      </div>

      {newerStoryboard && (
        <p className="rounded-lg border border-[#f0a64a]/40 bg-[#f0a64a]/10 px-2.5 py-1.5 text-[11px] leading-4 text-[#f6cf9a]" role="status">
          The Storyboard has newer edits. Your Prompter script was not changed. Use Import storyboard script to bring in the new version. The current text is saved as a version first.
        </p>
      )}

      <div className="flex flex-wrap items-center gap-1.5" role="toolbar" aria-label="Script editor tools">
        <button type="button" className={smallBtn} onClick={onUndo} disabled={!canUndo} aria-label="Undo script edit" title="Undo">
          Undo
        </button>
        <button type="button" className={smallBtn} onClick={onRedo} disabled={!canRedo} aria-label="Redo script edit" title="Redo">
          Redo
        </button>
        <button type="button" className={smallBtn} aria-pressed={showFind} onClick={() => setShowFind((value) => !value)}>
          Find &amp; replace
        </button>
        <button type="button" className={smallBtn} onClick={copyText} title="Copy the whole script">
          Copy
        </button>
        <button type="button" className={smallBtn} onClick={() => void pasteFromClipboard()} title="Paste text from the clipboard at the cursor">
          Paste
        </button>
        <CopyButton label="Copy clean" title="Copy narration script" text={parsed.spokenWords.join(" ")} className={smallBtn} />
      </div>

      {showFind && (
        <div className="space-y-2 rounded-xl border border-[#1c3049] bg-[#0c1729] p-2.5" aria-label="Find and replace">
          <div className="grid gap-2 sm:grid-cols-2">
            <input aria-label="Find in script" className={inputClass} value={find} placeholder="Find…" onChange={(event) => setFind(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") findNext(); }} />
            <input aria-label="Replace with" className={inputClass} value={replace} placeholder="Replace with…" onChange={(event) => setReplace(event.target.value)} />
          </div>
          <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#c3d4ea]">
            <label className="flex items-center gap-1.5">
              <input type="checkbox" checked={matchCase} onChange={(event) => setMatchCase(event.target.checked)} className="h-3.5 w-3.5 accent-[#308CF0]" /> Match case
            </label>
            <label className="flex items-center gap-1.5">
              <input type="checkbox" checked={wholeWord} onChange={(event) => setWholeWord(event.target.checked)} className="h-3.5 w-3.5 accent-[#308CF0]" /> Whole words
            </label>
            <button type="button" className={smallBtn} onClick={findNext}>
              Find next
            </button>
            <button type="button" className={smallBtn} onClick={replaceAll}>
              Replace all
            </button>
            {findNote && <span className="text-[11px] text-[#8fb3dd]" role="status">{findNote}</span>}
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-1.5" role="toolbar" aria-label="Script formatting">
        <button type="button" className={smallBtn} aria-label="Insert heading" onClick={() => applyFormat("heading")}># Heading</button>
        <button type="button" className={smallBtn} aria-label="Insert subheading" onClick={() => applyFormat("subheading")}>## Subheading</button>
        <button type="button" className={smallBtn} aria-label="Insert scene break" onClick={() => applyFormat("break")}>Scene break</button>
        <button type="button" className={smallBtn} aria-label="Insert speaker label" onClick={() => applyFormat("speaker")}>Speaker</button>
        <button type="button" className={smallBtn} aria-label="Insert pause marker" onClick={() => applyFormat("pause")}>Pause</button>
        <button type="button" className={smallBtn} aria-label="Insert pronunciation note" onClick={() => applyFormat("say")}>Pronunciation</button>
      </div>

      <textarea
        ref={areaRef}
        aria-label="Script editor text"
        className={`${inputClass} min-h-[230px] font-mono text-[12px] leading-6`}
        rows={11}
        value={text}
        spellCheck={false}
        placeholder={"Write or paste your script here.\n\n# Opening\nHello and welcome.\n\n[pause 2s]\n---\n## Scene 2 · Demo\nShow the simple way."}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={(event) => {
          if (!(event.ctrlKey || event.metaKey) || event.altKey) return;
          const key = event.key.toLowerCase();
          if (key === "z") {
            event.preventDefault();
            if (event.shiftKey) onRedo();
            else onUndo();
          } else if (key === "y") {
            event.preventDefault();
            onRedo();
          }
        }}
      />

      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#8fa7c7]" aria-label="Script counts">
        <span>{parsed.wordCount} words</span>
        <span>{text.length} characters</span>
        <span>about {Math.floor(parsed.readingSeconds / 60)}:{String(parsed.readingSeconds % 60).padStart(2, "0")} to read</span>
        <span>{parsed.sceneCount} {parsed.sceneCount === 1 ? "scene" : "scenes"}</span>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <ConfirmButton
          label="Import storyboard script"
          confirmLabel="Replace the script text?"
          ariaLabel="Import script from Storyboard"
          className={secondaryBtn}
          onConfirm={onImportStoryboard}
          immediate={!text.trim()}
        />
        <button type="button" className={secondaryBtn} aria-label="Import script file" onClick={() => fileRef.current?.click()}>
          <Upload className="h-3.5 w-3.5" aria-hidden="true" /> Import file
        </button>
        <input
          ref={fileRef}
          type="file"
          accept=".txt,.md,.srt,text/plain,text/markdown"
          aria-label="Choose script file"
          className="sr-only"
          tabIndex={-1}
          onChange={(event) => {
            const file = event.target.files?.[0];
            onImportFile(file);
            event.target.value = "";
          }}
        />
        <ConfirmButton
          label="New script"
          confirmLabel="Clear the script text?"
          ariaLabel="Start a new script"
          className={ghostBtn}
          onConfirm={() => {
            onNewScript();
            window.setTimeout(() => areaRef.current?.focus(), 0);
          }}
          title="Save the current text as a version, then start with an empty script."
        />
        <button type="button" className={secondaryBtn} onClick={onSaveVersion} aria-label="Save script version">
          <History className="h-3.5 w-3.5" aria-hidden="true" /> Save version
        </button>
      </div>
      <p className="text-[11px] leading-4 text-[#6f88a8]">
        Markup: <code># heading</code>, <code>---</code> scene break, <code>[pause 2s]</code>, <code>[speaker: Name]</code>, and <code>[say: word = hint]</code>. Headings, speaker labels, pauses and notes are never read as spoken words.
      </p>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* AI assistance                                                       */
/* ------------------------------------------------------------------ */

export function AiAssistPanel({
  text,
  consent,
  onConsent,
  proposal,
  busy,
  onRun,
  onAccept,
  onSaveAsVersion,
  onDiscard,
}: {
  text: string;
  consent: boolean;
  onConsent: (value: boolean) => void;
  proposal: PrompterProposal | null;
  busy: string;
  onRun: (action: string) => void;
  onAccept: () => void;
  onSaveAsVersion: () => void;
  onDiscard: () => void;
}) {
  const [showCompare, setShowCompare] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!proposal) setShowCompare(false);
  }, [proposal]);

  const rows: DiffRow[] = proposal && proposal.kind === "text" ? compareScripts(text, proposal.text) : [];

  return (
    <section className={`${panelClass} space-y-3 p-3 sm:p-4`} aria-label="AI script assistance">
      <div>
        <h2 className="flex items-center gap-2 text-sm font-semibold tracking-tight text-[#eaf2ff]">
          <Sparkles className="h-4 w-4 text-[#5aa9ff]" aria-hidden="true" /> AI script assistance
        </h2>
        <p className="mt-0.5 text-[11px] leading-4 text-[#8fa7c7]">
          The assistant runs in this browser with clear rules. No script or recording leaves this device. It always shows a proposal first and never changes your text until you accept it.
        </p>
      </div>

      <label className="flex items-start gap-2 rounded-lg border border-[#1c3049] bg-[#0c1729] px-2.5 py-2 text-[12px] leading-4 text-[#c3d4ea]">
        <input type="checkbox" aria-label="Allow AI assistance" checked={consent} onChange={(event) => onConsent(event.target.checked)} className="mt-0.5 h-4 w-4 shrink-0 accent-[#308CF0]" />
        <span>
          I allow AI script assistance on this device. I understand the assistant runs locally and sends nothing to an external AI service.
        </span>
      </label>

      <div className="flex flex-wrap gap-1.5" role="group" aria-label="AI actions">
        {PROMPTER_AI_ACTIONS.map((action) => (
          <button
            key={action.id}
            type="button"
            className={action.id === "feedback" ? secondaryBtn : smallBtn}
            aria-label={`Run AI action: ${action.label}`}
            title={consent ? action.hint : "Turn on AI assistance consent first."}
            disabled={!consent || busy !== "" || !text.trim()}
            onClick={() => {
              setError("");
              onRun(action.id);
            }}
          >
            {busy === action.id ? "Working…" : action.label}
          </button>
        ))}
      </div>
      {!consent && <p className="text-[11px] text-[#f0a64a]">Turn on consent above to use the script assistance.</p>}
      {!text.trim() && <p className="text-[11px] text-[#6f88a8]">Write or import a script first.</p>}

      {proposal ? (
        <div className="space-y-2 rounded-xl border border-[#1c3049] bg-[#0c1729] p-2.5" aria-label="AI proposal">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-[12px] font-semibold text-[#eaf2ff]">{proposal.label}</p>
            <span className="rounded-full border border-[#1e3552] bg-[#101d31] px-2 py-0.5 text-[10px] text-[#93a9c5]">{proposal.summary}</span>
          </div>
          {proposal.kind === "text" ? (
            <>
              <pre className="max-h-52 overflow-auto rounded-lg border border-[#1c3049] bg-[#08111f] p-2.5 font-sans text-[12px] leading-5 whitespace-pre-wrap text-[#c3d4ea]">{proposal.text}</pre>
              {proposal.notes.length > 0 && (
                <ul className="list-disc space-y-0.5 pl-4 text-[11px] leading-4 text-[#9db4d2]">
                  {proposal.notes.map((note, index) => (
                    <li key={index}>{note}</li>
                  ))}
                </ul>
              )}
              <div className="flex flex-wrap gap-1.5">
                <ConfirmButton label="Accept proposal" confirmLabel="Replace the script text?" ariaLabel="Accept AI script proposal" className={primaryBtn} onConfirm={onAccept} disabled={busy !== ""} />
                <button type="button" className={secondaryBtn} onClick={onSaveAsVersion}>
                  Save as version
                </button>
                <button type="button" className={secondaryBtn} aria-pressed={showCompare} onClick={() => setShowCompare((value) => !value)}>
                  {showCompare ? "Hide comparison" : "Compare"}
                </button>
                <button type="button" className={ghostBtn} onClick={onDiscard}>
                  Discard
                </button>
              </div>
              <p className="text-[10px] text-[#6f88a8]">Nothing has changed yet. Accepting saves your current text as a version first.</p>
              {showCompare && (
                <div className="space-y-1" aria-label="AI comparison">
                  <p className="text-[10px] text-[#6f88a8]">Current script on the left, proposal on the right.</p>
                  {rows.map((row, index) => (
                    <div key={index} className={`grid gap-1 rounded border px-1.5 py-1 text-[11px] leading-4 sm:grid-cols-2 ${row.kind === "same" ? "border-[#1c3049] bg-[#101d31]" : row.kind === "added" ? "border-[#22b88a]/35 bg-[#22b88a]/5" : row.kind === "removed" ? "border-[#ff7a90]/35 bg-[#ff7a90]/5" : "border-[#f0a64a]/35 bg-[#f0a64a]/5"}`}>
                      <p className={row.kind === "same" ? "text-[#93a9c5]" : "text-[#e6b0bb]"}>{row.before || "—"}</p>
                      <p className={row.kind === "same" ? "text-[#93a9c5]" : "text-[#bfe9da]"}>{row.after || "—"}</p>
                    </div>
                  ))}
                </div>
              )}
            </>
          ) : (
            <>
              <ul className="space-y-1 text-[12px] leading-5 text-[#c3d4ea]">
                {proposal.notes.map((note, index) => (
                  <li key={index} className="flex items-start gap-1.5">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#5aa9ff]" aria-hidden="true" />
                    <span>{note}</span>
                  </li>
                ))}
              </ul>
              <p className="text-[11px] text-[#6f88a8]">Delivery feedback is advice only. Your script did not change.</p>
              <button type="button" className={secondaryBtn} onClick={onDiscard}>
                Close feedback
              </button>
            </>
          )}
        </div>
      ) : (
        <p className="text-[11px] leading-4 text-[#6f88a8]">{busy ? "Writing a proposal…" : "Pick an action to stage a proposal. You can compare it, accept it, save it as a version, or discard it."}</p>
      )}
      {error && <p role="alert" className="text-[11px] text-[#ffb9b0]">{error}</p>}
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Version history                                                     */
/* ------------------------------------------------------------------ */

export function PrompterVersionsPanel({
  versions,
  currentText,
  onRestore,
  onDelete,
}: {
  versions: readonly PrompterVersion[];
  currentText: string;
  onRestore: (version: PrompterVersion) => void;
  onDelete: (version: PrompterVersion) => void;
}) {
  const [compareId, setCompareId] = useState("");
  useEffect(() => {
    if (compareId && !versions.some((version) => version.id === compareId)) setCompareId("");
  }, [compareId, versions]);
  return (
    <section className={`${panelClass} space-y-2 p-3 sm:p-4`} aria-label="Script version history">
      <div className="flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-sm font-semibold tracking-tight text-[#eaf2ff]">
          <History className="h-4 w-4 text-[#5aa9ff]" aria-hidden="true" /> Script versions
        </h2>
        <span className="text-[11px] text-[#6f88a8]">{versions.length} / 20</span>
      </div>
      {versions.length === 0 ? (
        <p className="text-[12px] leading-5 text-[#93a9c5]">
          No saved versions yet. Use Save version in the script editor. A version is also saved before you accept an AI proposal, restore a version, import the Storyboard, or start a new script.
        </p>
      ) : (
        <ul className="max-h-[360px] space-y-2 overflow-auto pr-1">
          {versions.map((version) => (
            <li key={version.id} className="rounded-lg border border-[#1c3049] bg-[#101d31] px-2.5 py-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <p className="text-[12px] font-semibold text-[#eaf2ff]">{version.label}</p>
                <span className="rounded-full border border-[#1e3552] bg-[#0c1729] px-1.5 py-0.5 text-[10px] text-[#93a9c5]">{version.origin}</span>
                <span className="ml-auto text-[10px] text-[#6f88a8]">{version.text.length} characters</span>
              </div>
              <p className="mt-1 line-clamp-2 text-[11px] leading-4 text-[#93a9c5]">{version.text}</p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                <button type="button" className={smallBtn} aria-label={`Compare version ${version.label}`} aria-pressed={compareId === version.id} onClick={() => setCompareId(compareId === version.id ? "" : version.id)}>
                  Compare
                </button>
                <ConfirmButton label="Restore" confirmLabel="Replace the current script?" ariaLabel={`Restore version ${version.label}`} className={smallBtn} onConfirm={() => onRestore(version)} />
                <ConfirmButton label="Delete" confirmLabel="Confirm delete" ariaLabel={`Delete version ${version.label}`} className={smallBtn} onConfirm={() => onDelete(version)} />
              </div>
              {compareId === version.id && (
                <div className="mt-2 space-y-1" aria-label={`Comparison with ${version.label}`}>
                  <p className="text-[10px] text-[#6f88a8]">Current script on the left, this version on the right.</p>
                  {compareScripts(currentText, version.text).map((row, index) => (
                    <div key={index} className={`grid gap-1 rounded border px-1.5 py-1 text-[11px] leading-4 sm:grid-cols-2 ${row.kind === "same" ? "border-[#1c3049] bg-[#0c1729]" : "border-[#f0a64a]/35 bg-[#f0a64a]/5"}`}>
                      <p className={row.kind === "same" ? "text-[#93a9c5]" : "text-[#e6b0bb]"}>{row.before || "—"}</p>
                      <p className={row.kind === "same" ? "text-[#93a9c5]" : "text-[#bfe9da]"}>{row.after || "—"}</p>
                    </div>
                  ))}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Settings and properties                                             */
/* ------------------------------------------------------------------ */

export function PrompterSettingsPanel({
  display,
  onDisplay,
  presets,
  onSavePreset,
  onApplyPreset,
  onDeletePreset,
  shortcuts,
  armedShortcut,
  onArmShortcut,
  onResetShortcuts,
  readingMode,
  onReadingMode,
  countdownBeforeRead,
  onCountdownBeforeRead,
}: {
  display: PrompterDisplay;
  onDisplay: (patch: Partial<PrompterDisplay>) => void;
  presets: readonly PrompterPreset[];
  onSavePreset: (name: string) => void;
  onApplyPreset: (id: string) => void;
  onDeletePreset: (id: string) => void;
  shortcuts: PrompterShortcutMap;
  armedShortcut: PrompterShortcutId | "";
  onArmShortcut: (id: PrompterShortcutId | "") => void;
  onResetShortcuts: () => void;
  readingMode: "continuous" | "scene";
  onReadingMode: (mode: "continuous" | "scene") => void;
  countdownBeforeRead: number;
  onCountdownBeforeRead: (seconds: number) => void;
}) {
  const [presetName, setPresetName] = useState("");
  return (
    <section className={`${panelClass} space-y-4 p-3 sm:p-4`} aria-label="Settings and properties">
      <div>
        <h2 className="text-sm font-semibold tracking-tight text-[#eaf2ff]">Settings and properties</h2>
        <p className="mt-0.5 text-[11px] leading-4 text-[#8fa7c7]">Display, reading behaviour, visual presets and keyboard shortcuts. Changes save in this browser.</p>
      </div>

      <div className="rounded-xl border border-[#1c3049] bg-[#0c1729] p-3">
        <h3 className="text-[11px] font-semibold tracking-wider text-[#6f88a8] uppercase">Appearance</h3>
        <div className="mt-2 grid gap-3 sm:grid-cols-2">
          <Field label="Font family">
            <select aria-label="Font family" className={inputClass} value={display.fontFamily} onChange={(event) => onDisplay({ fontFamily: event.target.value as PrompterDisplay["fontFamily"] })}>
              {PROMPTER_FONTS.map((font) => (
                <option key={font.id} value={font.id}>
                  {font.label}
                </option>
              ))}
            </select>
          </Field>
          <Field label={`Font size · ${display.fontSize}px`}>
            <input aria-label="Font size" type="range" min={24} max={140} step={2} value={display.fontSize} onChange={(event) => onDisplay({ fontSize: Number(event.target.value) })} className="w-full accent-[#5aa9ff]" />
          </Field>
          <Field label="Font color">
            <input type="color" aria-label="Font color" className="h-8 w-14 cursor-pointer rounded border border-[#1e3552] bg-[#0c1729]" value={display.fontColor} onChange={(event) => onDisplay({ fontColor: event.target.value })} />
          </Field>
          <Field label="Background color">
            <input type="color" aria-label="Background color" className="h-8 w-14 cursor-pointer rounded border border-[#1e3552] bg-[#0c1729]" value={display.background} onChange={(event) => onDisplay({ background: event.target.value })} />
          </Field>
          <Field label={`Text width · ${display.maxWidth}px`}>
            <input aria-label="Text width" type="range" min={420} max={1400} step={20} value={display.maxWidth} onChange={(event) => onDisplay({ maxWidth: Number(event.target.value) })} className="w-full accent-[#5aa9ff]" />
          </Field>
          <Field label={`Line spacing · ${display.lineHeight}`}>
            <input aria-label="Line spacing" type="range" min={1} max={2.4} step={0.05} value={display.lineHeight} onChange={(event) => onDisplay({ lineHeight: Number(event.target.value) })} className="w-full accent-[#5aa9ff]" />
          </Field>
          <Field label={`Paragraph spacing · ${display.paragraphSpacing}`}>
            <input aria-label="Paragraph spacing" type="range" min={0} max={2.4} step={0.1} value={display.paragraphSpacing} onChange={(event) => onDisplay({ paragraphSpacing: Number(event.target.value) })} className="w-full accent-[#5aa9ff]" />
          </Field>
          <Field label="Alignment">
            <select aria-label="Text alignment" className={inputClass} value={display.align} onChange={(event) => onDisplay({ align: event.target.value === "left" ? "left" : "center" })}>
              <option value="center">Center</option>
              <option value="left">Left</option>
            </select>
          </Field>
          <Field label="Highlight color">
            <input type="color" aria-label="Highlight color" className="h-8 w-14 cursor-pointer rounded border border-[#1e3552] bg-[#0c1729]" value={display.highlightColor} onChange={(event) => onDisplay({ highlightColor: event.target.value })} />
          </Field>
          <label className="flex items-center gap-2 pt-5 text-[12px] text-[#c3d4ea]">
            <input type="checkbox" aria-label="Reading guide" checked={display.guide} onChange={(event) => onDisplay({ guide: event.target.checked })} className="h-4 w-4 accent-[#308CF0]" /> Reading guide
          </label>
          <label className="flex items-center gap-2 pt-5 text-[12px] text-[#c3d4ea]">
            <input type="checkbox" aria-label="Mirror mode" checked={display.mirror} onChange={(event) => onDisplay({ mirror: event.target.checked })} className="h-4 w-4 accent-[#308CF0]" /> Mirror mode
          </label>
        </div>
      </div>

      <div className="rounded-xl border border-[#1c3049] bg-[#0c1729] p-3">
        <h3 className="text-[11px] font-semibold tracking-wider text-[#6f88a8] uppercase">Reading</h3>
        <div className="mt-2 grid gap-3 sm:grid-cols-2">
          <Field label={`Reading position · ${display.readingPosition}% from the top`}>
            <input aria-label="Reading position" type="range" min={15} max={60} step={1} value={display.readingPosition} onChange={(event) => onDisplay({ readingPosition: Number(event.target.value) })} className="w-full accent-[#5aa9ff]" />
          </Field>
          <Field label={`Vertical text position · ${display.textTop}%`}>
            <input aria-label="Vertical text position" type="range" min={5} max={50} step={1} value={display.textTop} onChange={(event) => onDisplay({ textTop: Number(event.target.value) })} className="w-full accent-[#5aa9ff]" />
          </Field>
          <Field label="Reading mode">
            <select aria-label="Settings reading mode" className={inputClass} value={readingMode} onChange={(event) => onReadingMode(event.target.value === "scene" ? "scene" : "continuous")}>
              <option value="continuous">Continuous</option>
              <option value="scene">Scene by scene</option>
            </select>
          </Field>
          <Field label="Scroll countdown">
            <select aria-label="Scroll countdown" className={inputClass} value={countdownBeforeRead} onChange={(event) => onCountdownBeforeRead(Number(event.target.value))}>
              <option value={0}>Off</option>
              <option value={3}>3 seconds</option>
              <option value={5}>5 seconds</option>
            </select>
          </Field>
        </div>
      </div>

      <div className="rounded-xl border border-[#1c3049] bg-[#0c1729] p-3">
        <h3 className="text-[11px] font-semibold tracking-wider text-[#6f88a8] uppercase">Display presets</h3>
        <div className="mt-2 flex flex-wrap items-end gap-2">
          <Field label="Preset name" className="min-w-[160px] flex-1">
            <input aria-label="Preset name" className={inputClass} value={presetName} maxLength={40} placeholder="e.g. Big mirror rig" onChange={(event) => setPresetName(event.target.value)} />
          </Field>
          <button
            type="button"
            className={secondaryBtn}
            aria-label="Save display preset"
            onClick={() => {
              onSavePreset(presetName);
              setPresetName("");
            }}
          >
            Save preset
          </button>
        </div>
        {presets.length === 0 ? (
          <p className="mt-2 text-[11px] text-[#6f88a8]">No presets yet. Set the look you like, type a name, then save it.</p>
        ) : (
          <ul className="mt-2 space-y-1.5">
            {presets.map((preset) => (
              <li key={preset.id} className="flex flex-wrap items-center gap-2 rounded-lg border border-[#1c3049] bg-[#101d31] px-2 py-1.5">
                <span className="text-[12px] text-[#eaf2ff]">{preset.name}</span>
                <span className="text-[11px] text-[#6f88a8]">
                  {preset.display.fontSize}px · {preset.display.fontFamily} {preset.display.mirror ? "· mirrored" : ""}
                </span>
                <span className="ml-auto flex gap-1.5">
                  <button type="button" className={smallBtn} aria-label={`Apply preset ${preset.name}`} onClick={() => onApplyPreset(preset.id)}>
                    Apply
                  </button>
                  <ConfirmButton label="Delete" confirmLabel="Confirm delete" ariaLabel={`Delete preset ${preset.name}`} className={smallBtn} onConfirm={() => onDeletePreset(preset.id)} />
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="rounded-xl border border-[#1c3049] bg-[#0c1729] p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-[11px] font-semibold tracking-wider text-[#6f88a8] uppercase">Keyboard shortcuts</h3>
          <button type="button" className={ghostBtn} onClick={onResetShortcuts} aria-label="Reset shortcuts">
            Reset shortcuts
          </button>
        </div>
        <p className="mt-1 text-[11px] text-[#6f88a8]">Click a key button, then press the new key. Shortcuts work when the teleprompter has focus. Escape always leaves full screen.</p>
        <ul className="mt-2 grid gap-1.5">
          {PROMPTER_SHORTCUTS.map((item) => (
            <li key={item.id} className="flex items-center justify-between gap-2 rounded-lg border border-[#1c3049] bg-[#101d31] px-2 py-1.5 text-[12px]">
              <span className="min-w-0">
                <span className="block truncate text-[#c3d4ea]">{item.label}</span>
                <span className="block truncate text-[10px] text-[#6f88a8]">{item.hint}</span>
              </span>
              <button
                type="button"
                className={armedShortcut === item.id ? primaryBtn : smallBtn}
                aria-label={`Set key for ${item.label}`}
                title="Click, then press the new key"
                onClick={() => onArmShortcut(armedShortcut === item.id ? "" : item.id)}
              >
                {armedShortcut === item.id ? "Press a key…" : keyLabel(shortcuts[item.id])}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Recordings library                                                  */
/* ------------------------------------------------------------------ */

export function RecordingsLibrary({
  project,
  playback,
  playbackError,
  busyId,
  onPlay,
  onRename,
  onSave,
  onDelete,
  onDownload,
  onRetake,
  onSendCuts,
  onSendEditor,
}: {
  project: Project;
  playback: { id: string; url: string } | null;
  playbackError: string;
  busyId: string;
  onPlay: (recording: PrompterRecording) => void;
  onRename: (id: string, name: string) => void;
  onSave: (id: string) => void;
  onDelete: (recording: PrompterRecording) => void;
  onDownload: (recording: PrompterRecording) => void;
  onRetake: (recording: PrompterRecording) => void;
  onSendCuts: (recording: PrompterRecording) => void;
  onSendEditor: (recording: PrompterRecording) => void;
}) {
  const recordings = [...project.prompterRecordings].sort((a, b) => b.createdAt - a.createdAt);
  return (
    <section className={`${panelClass} space-y-3 p-3 sm:p-4`} aria-label="Recordings library">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold tracking-tight text-[#eaf2ff]">Recordings library</h2>
          <p className="mt-0.5 text-[11px] leading-4 text-[#8fa7c7]">
            Every take for this project stays in this browser. Draft takes are kept after a reload so you can recover them.
          </p>
        </div>
        <span className="rounded-full border border-[#1e3552] bg-[#0c1729] px-2 py-0.5 text-[11px] text-[#93a9c5]">{recordings.length} {recordings.length === 1 ? "take" : "takes"}</span>
      </div>

      {playbackError && !playback && (
        <p role="alert" className="rounded-lg border border-[#5a3243] bg-[#2a1a26] px-3 py-2 text-[12px] text-[#ffb9b0]">
          {playbackError}
        </p>
      )}

      {recordings.length === 0 ? (
        <p className="rounded-xl border border-dashed border-[#223650] px-4 py-6 text-center text-[12px] text-[#8fa7c7]">
          No recordings yet. Pick a recording mode above and record your first take. Takes from every scene and mode appear here.
        </p>
      ) : (
        <ul className="space-y-2.5">
          {recordings.map((recording) => {
            const audio = recording.mode === "voiceover" || recording.mime.startsWith("audio/");
            const date = recording.createdAt > 0 ? new Date(recording.createdAt).toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }) : "Unknown date";
            const playing = playback?.id === recording.id;
            const sceneLabel = recording.sceneId ? `${recording.sceneNumber > 0 ? `Scene ${recording.sceneNumber}` : "Scene"}${recording.sceneTitle ? ` · ${recording.sceneTitle}` : ""}` : "Whole script";
            return (
              <li key={recording.id} className="rounded-xl border border-[#1c3049] bg-[#0c1729] p-2.5" aria-label={`Recording ${recording.name}`}>
                <div className="flex flex-wrap items-start gap-3">
                  <div className="relative h-16 w-24 shrink-0 overflow-hidden rounded-lg border border-[#1e3552] bg-[radial-gradient(circle_at_25%_20%,#308CF055,transparent_65%),#08111f]">
                    {recording.thumb ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={recording.thumb} alt={`Thumbnail of ${recording.name}`} className="h-full w-full object-cover" />
                    ) : (
                      <div className="flex h-full flex-col items-center justify-center gap-0.5 text-[#8fc4ff]">
                        {audio ? <Film className="h-4 w-4" aria-hidden="true" /> : <Play className="h-4 w-4" aria-hidden="true" />}
                        <span className="text-[9px] font-semibold tracking-wider uppercase">{prompterModeLabel(recording.mode)}</span>
                      </div>
                    )}
                    <span className="absolute bottom-1 left-1 rounded bg-black/70 px-1 text-[9px] font-semibold text-[#eaf2ff]">{recording.duration.toFixed(1)}s</span>
                  </div>

                  <div className="min-w-0 flex-1 basis-52 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <input
                        aria-label={`Rename recording ${recording.name}`}
                        className="min-w-[140px] flex-1 rounded-lg border border-transparent bg-transparent px-1 py-0.5 text-[12px] font-semibold text-[#eaf2ff] hover:border-[#1e3552] focus:border-[#308CF0] focus:outline-none"
                        value={recording.name}
                        maxLength={120}
                        onChange={(event) => onRename(recording.id, event.target.value)}
                      />
                      <span className={`rounded-full border px-1.5 py-0.5 text-[10px] font-semibold ${recording.saved ? "border-[#22b88a]/40 bg-[#22b88a]/10 text-[#22b88a]" : "border-[#f0a64a]/40 bg-[#f0a64a]/10 text-[#f0a64a]"}`}>
                        {recording.saved ? "Saved" : "Draft"}
                      </span>
                      <span className="rounded-full border border-[#1e3552] bg-[#101d31] px-1.5 py-0.5 text-[10px] text-[#93a9c5]">Take {recording.take}</span>
                      {recording.sentToCuts && <span className="rounded-full border border-[#308CF0]/40 bg-[#308CF0]/10 px-1.5 py-0.5 text-[10px] text-[#8fc4ff]">In Cuts</span>}
                      {recording.sentToEditor && <span className="rounded-full border border-[#c9a7ff]/40 bg-[#c9a7ff]/10 px-1.5 py-0.5 text-[10px] text-[#c9a7ff]">In Editor</span>}
                    </div>
                    <p className="flex flex-wrap gap-x-2 gap-y-0.5 px-1 text-[11px] text-[#93a9c5]">
                      <span>{project.name || recording.projectName}</span>
                      <span>·</span>
                      <span>{sceneLabel}</span>
                      <span>·</span>
                      <span>{prompterModeLabel(recording.mode)}</span>
                      <span>·</span>
                      <span>{recording.extension.toUpperCase()}</span>
                      <span>·</span>
                      <span>{date}</span>
                    </p>
                  </div>
                </div>

                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  <button type="button" className={playing ? primaryBtn : smallBtn} aria-label={playing ? "Stop recording playback" : `Play recording ${recording.name}`} onClick={() => onPlay(recording)}>
                    {playing ? <Square className="h-3 w-3" aria-hidden="true" /> : <Play className="h-3 w-3" aria-hidden="true" />}
                    {playing ? "Stop playback" : "Play"}
                  </button>
                  {!recording.saved && (
                    <button type="button" className={secondaryBtn} aria-label={`Save recording ${recording.name}`} onClick={() => onSave(recording.id)}>
                      <Save className="h-3.5 w-3.5" aria-hidden="true" /> Save
                    </button>
                  )}
                  <button type="button" className={smallBtn} aria-label={`Download recording ${recording.name}`} disabled={busyId === recording.id} onClick={() => onDownload(recording)}>
                    <Download className="h-3 w-3" aria-hidden="true" /> Download
                  </button>
                  <button type="button" className={smallBtn} aria-label={`Retake ${recording.name}`} onClick={() => onRetake(recording)}>
                    <RotateCcw className="h-3 w-3" aria-hidden="true" /> Retake
                  </button>
                  <button type="button" className={smallBtn} aria-label={`Send ${recording.name} to Cuts`} disabled={busyId === recording.id} onClick={() => onSendCuts(recording)} title={audio ? "Audio takes go to the project media library, which Cuts and Editor can use." : "Add this take as a video clip in Cuts."}>
                    <Scissors className="h-3 w-3" aria-hidden="true" /> Send to Cuts
                  </button>
                  <button type="button" className={smallBtn} aria-label={`Send ${recording.name} to Editor`} disabled={busyId === recording.id} onClick={() => onSendEditor(recording)} title="Add this take to the Editor media library and timeline.">
                    <Send className="h-3 w-3" aria-hidden="true" /> Send to Editor
                  </button>
                  <ConfirmButton label="Delete" confirmLabel="Confirm delete" ariaLabel={`Delete recording ${recording.name}`} className={smallBtn} onConfirm={() => onDelete(recording)} />
                </div>
                {playing && playback && (
                  <div className="mt-2">
                    {audio ? (
                      <audio controls autoPlay src={playback.url} aria-label={`Playback of ${recording.name}`} className="h-9 w-full max-w-full" />
                    ) : (
                      <video controls autoPlay playsInline src={playback.url} aria-label={`Playback of ${recording.name}`} className="max-h-64 w-full rounded-lg bg-black" />
                    )}
                  </div>
                )}
                {playing && playbackError && <p role="alert" className="mt-1.5 text-[11px] text-[#ffb9b0]">{playbackError}</p>}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

