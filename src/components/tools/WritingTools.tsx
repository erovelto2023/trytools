"use client";

import { useMemo, useState } from "react";
import { RefreshCw, Wand2 } from "lucide-react";
import {
  CopyButton,
  Hint,
  Input,
  Segmented,
  Select,
  Stat,
  TextArea,
  ToolPanel,
} from "./ui";
import {
  BUSINESS_STYLES,
  EMAIL_PURPOSES,
  PARAPHRASE_MODES,
  SLOGAN_TONES,
  applyGrammarFixes,
  checkGrammar,
  generateBusinessNames,
  generateEmail,
  generateSlogans,
  paraphrase,
  summarizeText,
  type BusinessStyle,
  type EmailPurpose,
  type EmailTone,
  type GrammarIssueKind,
  type ParaphraseMode,
  type SloganTone,
} from "@/lib/writing-tools";

/* ------------------------------------------------------------------ */
/* Shared                                                              */
/* ------------------------------------------------------------------ */

function CopyChip({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    let copiedOk = false;
    try {
      await navigator.clipboard.writeText(text);
      copiedOk = true;
    } catch {
      try {
        const area = document.createElement("textarea");
        area.value = text;
        document.body.appendChild(area);
        area.select();
        copiedOk = document.execCommand("copy");
        document.body.removeChild(area);
      } catch {
        copiedOk = false;
      }
    }
    if (!copiedOk) return;
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1200);
  }

  return (
    <button
      type="button"
      onClick={copy}
      className="group flex w-full items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-left text-sm font-medium text-slate-800 transition hover:border-brand-300 hover:bg-brand-50/40"
    >
      <span className="min-w-0 break-words">{text}</span>
      <span className="shrink-0 text-[11px] text-slate-400 group-hover:text-brand-600">
        {copied ? "Copied" : "Copy"}
      </span>
    </button>
  );
}

/* ------------------------------------------------------------------ */
/* Grammar Checker                                                     */
/* ------------------------------------------------------------------ */

const KIND_LABELS: Record<GrammarIssueKind, string> = {
  spelling: "Spelling",
  grammar: "Grammar",
  spacing: "Spacing",
  capitalization: "Capital",
  punctuation: "Punctuation",
  style: "Style",
};

const KIND_TONES: Record<GrammarIssueKind, string> = {
  spelling: "bg-rose-50 text-rose-700",
  grammar: "bg-amber-50 text-amber-700",
  spacing: "bg-sky-50 text-sky-700",
  capitalization: "bg-violet-50 text-violet-700",
  punctuation: "bg-orange-50 text-orange-700",
  style: "bg-slate-100 text-slate-600",
};

export function GrammarChecker() {
  const [text, setText] = useState("");
  const issues = useMemo(() => checkGrammar(text), [text]);

  return (
    <ToolPanel>
      <TextArea
        label="Your text"
        rows={10}
        value={text}
        onChange={(event) => setText(event.target.value)}
        placeholder="Paste or type text to check for grammar and spelling mistakes…"
      />

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setText(applyGrammarFixes(text, issues))}
          disabled={issues.length === 0}
          className="btn-primary"
        >
          <Wand2 className="h-4 w-4" /> Apply all fixes
        </button>
        <CopyButton
          value={issues.length > 0 ? applyGrammarFixes(text, issues) : text}
          label="Copy corrected text"
        />
        <span className="text-[12px] text-slate-500">
          {issues.length === 0
            ? text.trim()
              ? "No issues found."
              : "Issues appear as you type."
            : `${issues.length} ${issues.length === 1 ? "issue" : "issues"} found`}
        </span>
      </div>

      {issues.length > 0 && (
        <div className="mt-4 space-y-2">
          {issues.map((issue, index) => (
            <div
              key={`${issue.start}-${issue.end}-${index}`}
              className="rounded-xl border border-slate-200 bg-white p-3.5"
            >
              <div className="flex items-start justify-between gap-3">
                <p className="text-[12px] leading-5 text-slate-700">{issue.message}</p>
                <span
                  className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold tracking-wide uppercase ${KIND_TONES[issue.kind]}`}
                >
                  {KIND_LABELS[issue.kind]}
                </span>
              </div>
              {issue.replacement !== issue.found && (
                <p className="mt-2 flex flex-wrap items-center gap-2 text-[12px]">
                  {issue.found && (
                    <span className="rounded bg-rose-50 px-1.5 py-0.5 font-mono text-rose-700 line-through">
                      {issue.found}
                    </span>
                  )}
                  <span className="text-slate-400">→</span>
                  <span className="rounded bg-emerald-50 px-1.5 py-0.5 font-mono text-emerald-700">
                    {issue.replacement || "(remove)"}
                  </span>
                </p>
              )}
            </div>
          ))}
        </div>
      )}

      <div className="mt-4">
        <Hint>
          This checker uses fixed rules for common spelling, spacing, capital letter and
          punctuation errors. It cannot catch every mistake.
        </Hint>
      </div>
    </ToolPanel>
  );
}

/* ------------------------------------------------------------------ */
/* Text Summarizer                                                     */
/* ------------------------------------------------------------------ */

const SUMMARY_LENGTHS: Record<string, number> = {
  short: 0.2,
  medium: 0.35,
  long: 0.5,
};

export function TextSummarizer() {
  const [text, setText] = useState("");
  const [length, setLength] = useState("medium");
  const result = useMemo(() => summarizeText(text, SUMMARY_LENGTHS[length] ?? 0.35), [text, length]);

  return (
    <ToolPanel>
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-3">
          <TextArea
            label="Long text"
            rows={14}
            value={text}
            onChange={(event) => setText(event.target.value)}
            placeholder="Paste an article, report or document to shorten it…"
          />
          <div>
            <span className="label">Summary length</span>
            <Segmented
              value={length}
              onChange={setLength}
              options={[
                { value: "short", label: "Short" },
                { value: "medium", label: "Medium" },
                { value: "long", label: "Long" },
              ]}
            />
          </div>
        </div>

        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Stat label="Original words" value={result.originalWords.toLocaleString()} />
            <Stat label="Summary words" value={result.summaryWords.toLocaleString()} />
            <Stat label="Shorter" value={`${result.reduction}%`} />
            <Stat
              label="Sentences"
              value={`${result.summarySentences}/${result.originalSentences}`}
            />
          </div>
          <div>
            <div className="mb-2 flex items-center justify-between">
              <span className="label !mb-0">Summary</span>
              <CopyButton value={result.summary} />
            </div>
            <TextArea
              rows={9}
              readOnly
              value={result.summary}
              placeholder="Your summary will appear here"
            />
          </div>
          <Hint>
            The summarizer picks the most important sentences from your text and keeps them in
            their original order. Nothing leaves your browser.
          </Hint>
        </div>
      </div>
    </ToolPanel>
  );
}

/* ------------------------------------------------------------------ */
/* Paraphrasing Tool                                                   */
/* ------------------------------------------------------------------ */

export function Paraphraser() {
  const [text, setText] = useState("");
  const [mode, setMode] = useState<ParaphraseMode>("standard");
  const [variant, setVariant] = useState(0);
  const output = useMemo(() => paraphrase(text, mode, variant), [text, mode, variant]);

  return (
    <ToolPanel>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <span className="label">Style</span>
          <Segmented
            value={mode}
            onChange={(value) => {
              setMode(value as ParaphraseMode);
              setVariant(0);
            }}
            options={PARAPHRASE_MODES}
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setVariant((value) => value + 1)}
            disabled={!text.trim()}
            className="btn-secondary"
          >
            <RefreshCw className="h-4 w-4" /> Rewrite
          </button>
          <CopyButton value={output} />
        </div>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <TextArea
          label="Original text"
          rows={11}
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder="Paste the text you want to rewrite…"
        />
        <TextArea
          label="Rewritten text"
          rows={11}
          readOnly
          value={output}
          placeholder="The rewritten text appears here"
        />
      </div>

      <div className="mt-4">
        <Hint>
          This tool swaps words and phrases for others with a similar meaning. Read the result
          before you use it, and press Rewrite for another version.
        </Hint>
      </div>
    </ToolPanel>
  );
}

/* ------------------------------------------------------------------ */
/* Email Generator                                                     */
/* ------------------------------------------------------------------ */

export function EmailGenerator() {
  const [purpose, setPurpose] = useState<EmailPurpose>("inquiry");
  const [tone, setTone] = useState<EmailTone>("formal");
  const [recipient, setRecipient] = useState("");
  const [sender, setSender] = useState("");
  const [points, setPoints] = useState("");

  const draft = useMemo(
    () => generateEmail({ purpose, tone, recipient, sender, points }),
    [purpose, tone, recipient, sender, points]
  );
  const fullEmail = `Subject: ${draft.subject}\n\n${draft.body}`;

  return (
    <ToolPanel>
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <Select
              label="Email purpose"
              value={purpose}
              onChange={(event) => setPurpose(event.target.value as EmailPurpose)}
              options={EMAIL_PURPOSES}
            />
            <div>
              <span className="label">Tone</span>
              <Segmented
                value={tone}
                onChange={(value) => setTone(value as EmailTone)}
                options={[
                  { value: "formal", label: "Formal" },
                  { value: "friendly", label: "Friendly" },
                  { value: "direct", label: "Direct" },
                ]}
              />
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Input
              label="Recipient name (optional)"
              value={recipient}
              onChange={(event) => setRecipient(event.target.value)}
              placeholder="e.g. Ana"
            />
            <Input
              label="Your name (optional)"
              value={sender}
              onChange={(event) => setSender(event.target.value)}
              placeholder="e.g. Sam"
            />
          </div>
          <TextArea
            label="Key points (one per line, optional)"
            rows={6}
            value={points}
            onChange={(event) => setPoints(event.target.value)}
            placeholder={"Pricing for the annual plan\nDelivery time to Spain"}
          />
        </div>

        <div className="space-y-4">
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                Subject
              </span>
              <CopyButton value={draft.subject} />
            </div>
            <p className="mt-1.5 text-sm font-semibold text-slate-900">{draft.subject}</p>
          </div>
          <div>
            <div className="mb-2 flex items-center justify-between">
              <span className="label !mb-0">Message</span>
              <CopyButton value={fullEmail} label="Copy email" />
            </div>
            <TextArea rows={14} readOnly value={draft.body} />
          </div>
          <Hint>Edit the draft before you send it so it fits your voice and facts.</Hint>
        </div>
      </div>
    </ToolPanel>
  );
}

/* ------------------------------------------------------------------ */
/* Business Name Generator                                             */
/* ------------------------------------------------------------------ */

export function BusinessNameGenerator() {
  const [keywords, setKeywords] = useState("coffee, bakery");
  const [style, setStyle] = useState<BusinessStyle>("modern");
  const [count, setCount] = useState(12);
  const [seed, setSeed] = useState(1);

  const names = useMemo(
    () => generateBusinessNames({ keywords, style, count, seed }),
    [keywords, style, count, seed]
  );

  return (
    <ToolPanel>
      <div className="grid gap-4 sm:grid-cols-[1fr_150px_160px]">
        <Input
          label="Keywords or industry"
          value={keywords}
          onChange={(event) => setKeywords(event.target.value)}
          placeholder="coffee, bakery"
        />
        <Input
          label="How many"
          type="number"
          min={1}
          max={30}
          value={count}
          onChange={(event) => setCount(Number(event.target.value) || 10)}
        />
        <div className="flex items-end gap-2">
          <button
            type="button"
            onClick={() => setSeed((value) => value + 1)}
            className="btn-primary w-full"
          >
            <Wand2 className="h-4 w-4" /> More names
          </button>
        </div>
      </div>

      <div className="mt-4">
        <span className="label">Style</span>
        <Segmented
          value={style}
          onChange={(value) => setStyle(value as BusinessStyle)}
          options={BUSINESS_STYLES}
        />
      </div>

      <div className="mt-5 flex items-center justify-between gap-2">
        <span className="label !mb-0">Name ideas</span>
        <CopyButton value={names.join("\n")} label="Copy all" />
      </div>
      {names.length > 0 ? (
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          {names.map((name) => (
            <CopyChip key={name} text={name} />
          ))}
        </div>
      ) : (
        <p className="mt-2 text-sm text-slate-500">Add a keyword to get name ideas.</p>
      )}

      <div className="mt-4">
        <Hint>
          These names are ideas only. Check that a name, company record and domain are free
          before you use them.
        </Hint>
      </div>
    </ToolPanel>
  );
}

/* ------------------------------------------------------------------ */
/* Slogan Generator                                                    */
/* ------------------------------------------------------------------ */

export function SloganGenerator() {
  const [brand, setBrand] = useState("Northwind Coffee");
  const [keyword, setKeyword] = useState("coffee");
  const [tone, setTone] = useState<SloganTone>("professional");
  const [count, setCount] = useState(8);
  const [seed, setSeed] = useState(1);

  const slogans = useMemo(
    () => generateSlogans({ brand, keyword, tone, count, seed }),
    [brand, keyword, tone, count, seed]
  );

  return (
    <ToolPanel>
      <div className="grid gap-4 sm:grid-cols-[1fr_1fr_130px]">
        <Input
          label="Brand name"
          value={brand}
          onChange={(event) => setBrand(event.target.value)}
          placeholder="e.g. Northwind Coffee"
        />
        <Input
          label="Main keyword"
          value={keyword}
          onChange={(event) => setKeyword(event.target.value)}
          placeholder="e.g. coffee"
        />
        <Input
          label="How many"
          type="number"
          min={1}
          max={10}
          value={count}
          onChange={(event) => setCount(Number(event.target.value) || 8)}
        />
      </div>

      <div className="mt-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <span className="label">Tone</span>
          <Segmented
            value={tone}
            onChange={(value) => setTone(value as SloganTone)}
            options={SLOGAN_TONES}
          />
        </div>
        <button
          type="button"
          onClick={() => setSeed((value) => value + 1)}
          className="btn-primary"
        >
          <Wand2 className="h-4 w-4" /> More slogans
        </button>
      </div>

      <div className="mt-5 flex items-center justify-between gap-2">
        <span className="label !mb-0">Slogan ideas</span>
        <CopyButton value={slogans.join("\n")} label="Copy all" />
      </div>
      <div className="mt-2 grid gap-2 sm:grid-cols-2">
        {slogans.map((slogan) => (
          <CopyChip key={slogan} text={slogan} />
        ))}
      </div>

      <div className="mt-4">
        <Hint>
          Change the tone or press More slogans for new ideas. Check that a slogan is not
          already used by another brand.
        </Hint>
      </div>
    </ToolPanel>
  );
}
