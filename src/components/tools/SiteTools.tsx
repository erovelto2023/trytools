"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import {
  Bot,
  Image as ImageIcon,
  Loader2,
  Plus,
  RotateCcw,
  Send,
  Upload,
  X,
} from "lucide-react";
import {
  CHATBOT_ACCENTS,
  DEFAULT_CHATBOT,
  KEYWORD_INTENTS,
  THUMBNAIL_GUIDE,
  analyzePixels,
  answerMessage,
  buildChatbotDemoHtml,
  buildChatbotEmbed,
  filterKeywords,
  generateKeywordIdeas,
  keywordsToCsv,
  normalizeHttpUrl,
  organizeKeywords,
  sanitizeConfig,
  scoreSpeed,
  wordCount,
  type ChatbotConfig,
  type KeywordIdea,
  type KeywordIntent,
  type SpeedReport,
  type SpeedScore,
  type ThumbnailAnalysis,
} from "@/lib/site-tools";
import {
  CopyButton,
  DownloadLink,
  ErrorNote,
  Hint,
  Input,
  Segmented,
  Select,
  Stat,
  TextArea,
  Toggle,
  ToolPanel,
} from "./ui";

/* ------------------------------------------------------------------ */
/* Shared                                                              */
/* ------------------------------------------------------------------ */

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatMs(ms: number): string {
  return ms < 1000 ? `${Math.round(ms)} ms` : `${(ms / 1000).toFixed(2)} s`;
}

function safeFileName(value: string, fallback: string): string {
  const slug = value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
  return slug || fallback;
}

function IconButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-500 transition hover:border-rose-200 hover:text-rose-600"
    >
      <X className="h-4 w-4" />
    </button>
  );
}

/* ------------------------------------------------------------------ */
/* 91. AI Chatbot Builder                                              */
/* ------------------------------------------------------------------ */

type RuleDraft = { id: string; keywords: string; answer: string };
type TestMessage = { id: number; role: "user" | "bot"; text: string };

function draftsFromConfig(config: ChatbotConfig): RuleDraft[] {
  return config.rules.map((rule) => ({
    id: rule.id,
    keywords: rule.keywords.join(", "),
    answer: rule.answer,
  }));
}

export function AiChatbotBuilder() {
  const [name, setName] = useState(DEFAULT_CHATBOT.name);
  const [welcome, setWelcome] = useState(DEFAULT_CHATBOT.welcome);
  const [accent, setAccent] = useState(DEFAULT_CHATBOT.accent);
  const [fallback, setFallback] = useState(DEFAULT_CHATBOT.fallback);
  const [rules, setRules] = useState<RuleDraft[]>(() => draftsFromConfig(DEFAULT_CHATBOT));
  const [messages, setMessages] = useState<TestMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [demoUrl, setDemoUrl] = useState("");
  const nextRuleId = useRef(4);
  const nextMessageId = useRef(1);

  const config = useMemo(
    () =>
      sanitizeConfig({
        name,
        welcome,
        accent,
        fallback,
        rules: rules.map((rule) => ({ id: rule.id, keywords: rule.keywords, answer: rule.answer })),
      }),
    [name, welcome, accent, fallback, rules]
  );
  const snippet = useMemo(() => buildChatbotEmbed(config), [config]);

  useEffect(() => {
    const url = URL.createObjectURL(new Blob([buildChatbotDemoHtml(config)], { type: "text/html" }));
    setDemoUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [config]);

  function updateRule(id: string, patch: Partial<RuleDraft>) {
    setRules((current) => current.map((rule) => (rule.id === id ? { ...rule, ...patch } : rule)));
  }

  function addRule() {
    if (rules.length >= 40) return;
    const id = `rule-${nextRuleId.current}`;
    nextRuleId.current += 1;
    setRules((current) => [...current, { id, keywords: "", answer: "" }]);
  }

  function send(event: FormEvent) {
    event.preventDefault();
    const text = draft.trim();
    if (!text) return;
    const reply = answerMessage(text, config);
    setMessages((current) => [
      ...current,
      { id: nextMessageId.current, role: "user", text },
      { id: nextMessageId.current + 1, role: "bot", text: reply },
    ]);
    nextMessageId.current += 2;
    setDraft("");
  }

  return (
    <ToolPanel>
      <p className="text-sm font-semibold text-slate-900">Bot set-up</p>
      <div className="mt-3">
        <Hint>
          This builds a chat widget that answers with your own keyword rules. No AI service or API
          key is needed.
        </Hint>
      </div>

      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <Input
          label="Bot name"
          value={name}
          maxLength={60}
          onChange={(event) => setName(event.target.value)}
        />
        <div>
          <p className="label">Chat colour</p>
          <div className="flex flex-wrap items-center gap-2">
            {CHATBOT_ACCENTS.map((item) => (
              <button
                key={item.value}
                type="button"
                onClick={() => setAccent(item.value)}
                aria-label={`${item.name} colour`}
                aria-pressed={accent === item.value}
                title={item.name}
                className={`h-9 w-9 rounded-full border-2 transition ${
                  accent === item.value
                    ? "border-slate-900 ring-2 ring-brand-200"
                    : "border-slate-200"
                }`}
                style={{ backgroundColor: item.value }}
              />
            ))}
          </div>
        </div>
        <div className="sm:col-span-2">
          <TextArea
            label="Welcome message"
            rows={2}
            value={welcome}
            maxLength={300}
            onChange={(event) => setWelcome(event.target.value)}
          />
        </div>
        <div className="sm:col-span-2">
          <TextArea
            label="Fallback reply"
            rows={2}
            value={fallback}
            maxLength={300}
            hint="Used when no rule matches the question."
            onChange={(event) => setFallback(event.target.value)}
          />
        </div>
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-semibold text-slate-900">Questions and answers</p>
        <button
          type="button"
          className="btn-secondary !px-4 !py-2 text-[13px]"
          onClick={addRule}
          disabled={rules.length >= 40}
        >
          <Plus className="h-4 w-4" /> Add rule
        </button>
      </div>
      <Hint>Separate keywords with commas. A rule matches when a keyword appears in the message.</Hint>

      {rules.length === 0 ? (
        <div className="mt-3 rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-4 py-5 text-center text-sm text-slate-600">
          No rules yet. The bot will use the fallback reply. Press Add rule to add one.
        </div>
      ) : (
        <div className="mt-3 grid gap-3 md:grid-cols-2">
          {rules.map((rule, index) => (
            <div key={rule.id} className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                  Rule {index + 1}
                </p>
                <IconButton
                  label={`Remove rule ${index + 1}`}
                  onClick={() => setRules((current) => current.filter((item) => item.id !== rule.id))}
                />
              </div>
              <div className="mt-1 space-y-2">
                <Input
                  aria-label={`Rule ${index + 1} keywords`}
                  placeholder="Keywords, e.g. price, cost, how much"
                  value={rule.keywords}
                  maxLength={200}
                  onChange={(event) => updateRule(rule.id, { keywords: event.target.value })}
                />
                <TextArea
                  aria-label={`Rule ${index + 1} answer`}
                  rows={2}
                  placeholder="The answer the bot gives"
                  value={rule.answer}
                  maxLength={600}
                  onChange={(event) => updateRule(rule.id, { answer: event.target.value })}
                />
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="mt-6 grid gap-5 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm font-semibold text-slate-900">Test your chat</p>
            <button
              type="button"
              onClick={() => setMessages([])}
              disabled={messages.length === 0}
              className="inline-flex items-center gap-1 text-[12px] font-medium text-slate-500 transition hover:text-slate-800 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <RotateCcw className="h-3.5 w-3.5" /> Reset chat
            </button>
          </div>

          <div className="mt-3 overflow-hidden rounded-xl border border-slate-200 bg-white">
            <div
              className="flex items-center gap-2 px-3 py-2 text-sm font-semibold text-white"
              style={{ backgroundColor: config.accent }}
            >
              <Bot className="h-4 w-4" />
              <span className="min-w-0 truncate">{config.name}</span>
            </div>
            <div
              className="flex max-h-64 min-h-44 flex-col gap-2 overflow-y-auto p-3"
              aria-live="polite"
              aria-label="Chat messages"
            >
              <div className="max-w-[85%] self-start rounded-xl bg-slate-100 px-3 py-2 text-sm break-words whitespace-pre-wrap text-slate-800">
                {config.welcome}
              </div>
              {messages.map((message) => (
                <div
                  key={message.id}
                  className={`max-w-[85%] rounded-xl px-3 py-2 text-sm break-words whitespace-pre-wrap ${
                    message.role === "user"
                      ? "self-end bg-brand-600 text-white"
                      : "self-start bg-slate-100 text-slate-800"
                  }`}
                >
                  {message.text}
                </div>
              ))}
            </div>
            <form onSubmit={send} className="flex gap-2 border-t border-slate-200 p-2.5">
              <input
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                placeholder="Type a message"
                aria-label="Test message"
                className="field min-w-0 flex-1 !py-2"
              />
              <button
                type="submit"
                className="btn-primary shrink-0 !px-4 !py-2"
                disabled={!draft.trim()}
                aria-label="Send test message"
              >
                <Send className="h-4 w-4" />
              </button>
            </form>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
          <p className="text-sm font-semibold text-slate-900">How the widget works</p>
          <ul className="mt-3 space-y-2 text-sm text-slate-600">
            <li className="flex gap-2">
              <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-500" />
              <span>One floating chat button appears in the corner of your page.</span>
            </li>
            <li className="flex gap-2">
              <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-500" />
              <span>The bot looks for your keywords in each message and gives the matching answer.</span>
            </li>
            <li className="flex gap-2">
              <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-500" />
              <span>If nothing matches, it sends the fallback reply.</span>
            </li>
            <li className="flex gap-2">
              <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-500" />
              <span>Messages are not saved or sent anywhere: the widget runs fully in the browser.</span>
            </li>
          </ul>
          {config.rules.length === 0 && (
            <p className="mt-3 text-[12px] text-amber-700">
              Add at least one rule so the bot can answer questions.
            </p>
          )}
        </div>
      </div>

      <div className="mt-6">
        <p className="text-sm font-semibold text-slate-900">Embed code</p>
        <Hint>
          Paste this code just before the closing body tag of your website. The rule list, colours
          and messages are inside the code.
        </Hint>
        <div className="mt-2">
          <TextArea label="Chat widget code" mono rows={9} readOnly value={snippet} />
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <CopyButton value={snippet} label="Copy embed code" />
          {demoUrl && (
            <DownloadLink
              href={demoUrl}
              filename={`${safeFileName(config.name, "chatbot")}-demo.html`}
              label="Download demo page"
            />
          )}
        </div>
      </div>
    </ToolPanel>
  );
}

/* ------------------------------------------------------------------ */
/* 98. YouTube Thumbnail Analyzer                                      */
/* ------------------------------------------------------------------ */

function Meter({ label, value }: { label: string; value: number }) {
  return (
    <div>
      <div className="flex items-center justify-between gap-2 text-[12px]">
        <span className="text-slate-600">{label}</span>
        <span className="font-semibold text-slate-800 tabular-nums">{value} / 100</span>
      </div>
      <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-100">
        <div className="h-full rounded-full bg-brand-500" style={{ width: `${value}%` }} />
      </div>
    </div>
  );
}

function CheckBadge({ ok, children }: { ok: boolean; children: React.ReactNode }) {
  return (
    <span
      className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
        ok ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"
      }`}
    >
      {children}
    </span>
  );
}

const THIRD_LINE = "shadow-[0_0_0_1px_rgba(15,23,42,0.35)]";

export function YoutubeThumbnailAnalyzer() {
  const [previewUrl, setPreviewUrl] = useState("");
  const [fileName, setFileName] = useState("");
  const [fileBytes, setFileBytes] = useState(0);
  const [original, setOriginal] = useState<{ width: number; height: number } | null>(null);
  const [analysis, setAnalysis] = useState<ThumbnailAnalysis | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [showGrid, setShowGrid] = useState(true);
  const [showCrop, setShowCrop] = useState(true);
  const [showSafe, setShowSafe] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const urlRef = useRef("");

  useEffect(
    () => () => {
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    },
    []
  );

  async function handleFile(file: File | null) {
    if (!file || busy) return;
    setError("");
    if (!file.type.startsWith("image/")) {
      setError("Choose an image file, such as a JPG, PNG or WebP.");
      return;
    }
    setBusy(true);
    const url = URL.createObjectURL(file);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      const naturalWidth = img.naturalWidth;
      const naturalHeight = img.naturalHeight;
      if (!naturalWidth || !naturalHeight) throw new Error("empty image");

      const scale = Math.min(1, 320 / naturalWidth);
      const width = Math.max(1, Math.round(naturalWidth * scale));
      const height = Math.max(1, Math.round(naturalHeight * scale));
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext("2d", { willReadFrequently: true });
      if (!context) throw new Error("no canvas");
      context.drawImage(img, 0, 0, width, height);
      const pixels = context.getImageData(0, 0, width, height).data;
      const result = analyzePixels(pixels, width, height, {
        width: naturalWidth,
        height: naturalHeight,
      });

      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
      urlRef.current = url;
      setPreviewUrl(url);
      setOriginal({ width: naturalWidth, height: naturalHeight });
      setFileName(file.name);
      setFileBytes(file.size);
      setAnalysis(result);
    } catch {
      URL.revokeObjectURL(url);
      setError("Could not read this image. Try a JPG, PNG or WebP file.");
    } finally {
      setBusy(false);
    }
  }

  let crop: { left: number; top: number; width: number; height: number } | null = null;
  if (original && original.width > 0 && original.height > 0) {
    const ratio = original.width / original.height;
    const target = 16 / 9;
    let widthPct = 100;
    let heightPct = 100;
    if (ratio < target) heightPct = (ratio / target) * 100;
    else widthPct = (target / ratio) * 100;
    crop = {
      left: (100 - widthPct) / 2,
      top: (100 - heightPct) / 2,
      width: widthPct,
      height: heightPct,
    };
  }

  const tips: string[] = [];
  if (analysis) {
    tips.push(...analysis.tips);
    if (fileBytes > THUMBNAIL_GUIDE.maxBytes) {
      tips.push("The file is over 2 MB. Compress it so the thumbnail loads fast.");
    }
  }

  return (
    <ToolPanel>
      <div className="grid gap-6 lg:grid-cols-2">
        <div>
          <input
            ref={inputRef}
            type="file"
            accept="image/*"
            className="sr-only"
            aria-label="Thumbnail image file"
            onChange={(event) => {
              const file = event.target.files && event.target.files[0];
              event.target.value = "";
              void handleFile(file ?? null);
            }}
          />
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              className="btn-primary"
              onClick={() => inputRef.current?.click()}
              disabled={busy}
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
              {busy ? "Reading image…" : analysis ? "Choose another image" : "Choose image"}
            </button>
            <span className="text-[12px] text-slate-500">JPG, PNG or WebP. The image stays in your browser.</span>
          </div>

          {error && (
            <div className="mt-3">
              <ErrorNote message={error} />
            </div>
          )}

          {previewUrl && analysis && original ? (
            <div className="mt-4">
              <div className="relative mx-auto max-w-xl overflow-hidden rounded-2xl border border-slate-200 bg-slate-100">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={previewUrl}
                  alt={`Thumbnail preview: ${fileName}`}
                  className="block h-auto w-full"
                />
                {showCrop && crop && (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute border-2 border-amber-400"
                    style={{
                      left: `${crop.left}%`,
                      top: `${crop.top}%`,
                      width: `${crop.width}%`,
                      height: `${crop.height}%`,
                      boxShadow: "0 0 0 9999px rgba(15,23,42,0.55)",
                    }}
                  />
                )}
                {showGrid && (
                  <div aria-hidden="true" className="pointer-events-none absolute inset-0">
                    <div className={`absolute top-0 bottom-0 left-1/3 w-px bg-white/80 ${THIRD_LINE}`} />
                    <div className={`absolute top-0 bottom-0 left-2/3 w-px bg-white/80 ${THIRD_LINE}`} />
                    <div className={`absolute top-1/3 right-0 left-0 h-px bg-white/80 ${THIRD_LINE}`} />
                    <div className={`absolute top-2/3 right-0 left-0 h-px bg-white/80 ${THIRD_LINE}`} />
                    <div className={`absolute top-1/2 left-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/80 ${THIRD_LINE}`} />
                  </div>
                )}
                {showSafe && (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-[10%] border-2 border-dashed border-emerald-400"
                  >
                    <span className="absolute top-1 left-1 rounded bg-slate-900/70 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                      Text-safe area
                    </span>
                  </div>
                )}
              </div>
              <p className="mt-2 text-center text-[11px] break-all text-slate-500">
                {fileName} · {original.width} × {original.height} px · {formatSize(fileBytes)}
              </p>
              <div className="mt-4 grid gap-2 sm:grid-cols-3">
                <Toggle label="Thirds grid" checked={showGrid} onChange={setShowGrid} />
                <Toggle label="16:9 crop" checked={showCrop} onChange={setShowCrop} />
                <Toggle label="Text-safe area" checked={showSafe} onChange={setShowSafe} />
              </div>
              <div className="mt-2">
                <Hint>
                  The crop guide dims the part YouTube can cut off in some layouts. Keep important
                  text inside the text-safe box.
                </Hint>
              </div>
            </div>
          ) : (
            <div className="mt-4 flex min-h-56 flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-4 py-8 text-center">
              <ImageIcon className="h-8 w-8 text-slate-300" />
              <p className="mt-2 text-sm font-medium text-slate-700">No image yet</p>
              <p className="mt-1 max-w-xs text-[12px] text-slate-500">
                Choose a thumbnail image to check its size, brightness, contrast, colour and
                detail. A 1280 × 720 (16:9) image works best for YouTube.
              </p>
            </div>
          )}
        </div>

        <div>
          {analysis ? (
            <>
              <div className="rounded-2xl border border-brand-100 bg-brand-50 px-4 py-5 text-center">
                <p className="text-[11px] font-semibold tracking-wider text-brand-600 uppercase">
                  Thumbnail score
                </p>
                <p className="mt-1 text-4xl font-semibold tracking-tight text-slate-900 tabular-nums">
                  {analysis.score}
                  <span className="text-lg font-medium text-slate-600"> / 100</span>
                </p>
                <div className="mt-2 flex flex-wrap justify-center gap-1.5">
                  <CheckBadge ok={analysis.dimensions.is16by9}>
                    {analysis.dimensions.is16by9 ? "16:9 shape" : "Not 16:9"}
                  </CheckBadge>
                  <CheckBadge ok={analysis.dimensions.isRecommendedSize}>
                    {analysis.dimensions.isRecommendedSize ? "1280 × 720" : "Not 1280 × 720"}
                  </CheckBadge>
                  <CheckBadge ok={fileBytes <= THUMBNAIL_GUIDE.maxBytes}>
                    {fileBytes <= THUMBNAIL_GUIDE.maxBytes ? "2 MB or less" : "Over 2 MB"}
                  </CheckBadge>
                </div>
              </div>

              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                <Stat
                  label="Dimensions"
                  value={`${analysis.dimensions.width} × ${analysis.dimensions.height}`}
                />
                <Stat label="Aspect ratio" value={`${analysis.dimensions.aspect} : 1`} />
              </div>

              <div className="mt-4 space-y-3 rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <p className="text-sm font-semibold text-slate-900">Visual elements</p>
                <Meter label="Brightness" value={analysis.metrics.brightness} />
                <Meter label="Contrast" value={analysis.metrics.contrast} />
                <Meter label="Colour" value={analysis.metrics.saturation} />
                <Meter label="Detail (busyness)" value={analysis.metrics.busyness} />
                <p className="text-[12px] text-slate-500">
                  Near-black pixels: {analysis.metrics.darkShare}% · Near-white pixels:{" "}
                  {analysis.metrics.lightShare}%
                </p>
              </div>

              <div className="mt-4">
                <p className="text-sm font-semibold text-slate-900">Tips</p>
                {tips.length === 0 ? (
                  <p className="mt-2 text-sm text-slate-600">
                    No major issues found. Check the text on a phone screen before you publish.
                  </p>
                ) : (
                  <ul className="mt-2 space-y-1.5 text-sm text-slate-700">
                    {tips.map((tip) => (
                      <li key={tip} className="flex gap-2">
                        <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-400" />
                        <span className="break-words">{tip}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </>
          ) : (
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5">
              <p className="text-sm font-semibold text-slate-900">What gets checked</p>
              <ul className="mt-3 space-y-2 text-sm text-slate-600">
                <li className="flex gap-2">
                  <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-500" />
                  <span>Shape and size: 16:9 and 1280 × 720 pixels are YouTube's recommended values.</span>
                </li>
                <li className="flex gap-2">
                  <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-500" />
                  <span>Brightness, contrast and colour: strong, clear pictures stand out in feeds.</span>
                </li>
                <li className="flex gap-2">
                  <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-500" />
                  <span>Detail: too many small shapes make a thumbnail hard to read on a phone.</span>
                </li>
                <li className="flex gap-2">
                  <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-500" />
                  <span>File size: keep the image at 2 MB or less so it loads fast.</span>
                </li>
              </ul>
            </div>
          )}
        </div>
      </div>
      <div className="mt-4">
        <Hint>
          The score is a quick guide from simple pixel measurements, not a prediction of clicks. It
          does not read words in the image.
        </Hint>
      </div>
    </ToolPanel>
  );
}

/* ------------------------------------------------------------------ */
/* 99. SEO Keyword Research Tool                                       */
/* ------------------------------------------------------------------ */

type KeywordSort = "intent" | "az" | "shortest";

const INTENT_CHIP: Record<KeywordIntent, string> = {
  informational: "bg-slate-100 text-slate-700",
  commercial: "bg-brand-50 text-brand-700",
  transactional: "bg-emerald-50 text-emerald-700",
  question: "bg-amber-50 text-amber-700",
};

const INTENT_LABEL: Record<KeywordIntent, string> = {
  informational: "Informational",
  commercial: "Commercial",
  transactional: "Transactional",
  question: "Question",
};

const MAX_VISIBLE_KEYWORDS = 200;

export function SeoKeywordResearchTool() {
  const [mode, setMode] = useState<"ideas" | "organize">("ideas");
  const [seed, setSeed] = useState("coffee machine");
  const [pasted, setPasted] = useState("");
  const [intent, setIntent] = useState<"all" | KeywordIntent>("all");
  const [include, setInclude] = useState("");
  const [exclude, setExclude] = useState("");
  const [sort, setSort] = useState<KeywordSort>("intent");
  const [csvUrl, setCsvUrl] = useState("");

  const base = useMemo(
    () => (mode === "ideas" ? generateKeywordIdeas(seed) : organizeKeywords(pasted)),
    [mode, seed, pasted]
  );
  const filtered = useMemo(
    () => filterKeywords(base, { intent, include, exclude, sort }),
    [base, intent, include, exclude, sort]
  );
  const counts = useMemo(() => {
    const map: Record<KeywordIntent, number> = {
      informational: 0,
      commercial: 0,
      transactional: 0,
      question: 0,
    };
    for (const item of filtered) map[item.intent] += 1;
    return map;
  }, [filtered]);

  const plain = useMemo(() => filtered.map((item) => item.keyword).join("\n"), [filtered]);
  const csv = useMemo(() => keywordsToCsv(filtered), [filtered]);

  useEffect(() => {
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    setCsvUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [csv]);

  const visible = filtered.slice(0, MAX_VISIBLE_KEYWORDS);

  return (
    <ToolPanel>
      <Segmented
        label="Keyword source"
        value={mode}
        onChange={(value) => setMode(value === "organize" ? "organize" : "ideas")}
        options={[
          { value: "ideas", label: "Ideas from a seed" },
          { value: "organize", label: "Organize my list" },
        ]}
      />

      <div className="mt-4">
        {mode === "ideas" ? (
          <Input
            label="Seed keyword"
            placeholder="e.g. coffee machine"
            value={seed}
            maxLength={60}
            onChange={(event) => setSeed(event.target.value)}
          />
        ) : (
          <TextArea
            label="Your keyword list (one per line)"
            rows={6}
            placeholder={"coffee machine\nbest coffee machine\nbuy coffee machine near me"}
            value={pasted}
            onChange={(event) => setPasted(event.target.value)}
          />
        )}
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Select
          label="Intent"
          value={intent}
          onChange={(event) => {
            const next = event.target.value;
            setIntent(next === "all" ? "all" : (next as KeywordIntent));
          }}
          options={[{ value: "all", label: "All intents" }, ...KEYWORD_INTENTS]}
        />
        <Input
          label="Must include"
          placeholder="e.g. best"
          value={include}
          maxLength={40}
          onChange={(event) => setInclude(event.target.value)}
        />
        <Input
          label="Must not include"
          placeholder="e.g. cheap"
          value={exclude}
          maxLength={40}
          onChange={(event) => setExclude(event.target.value)}
        />
        <Select
          label="Sort"
          value={sort}
          onChange={(event) => {
            const next = event.target.value;
            setSort(next === "az" || next === "shortest" ? next : "intent");
          }}
          options={[
            { value: "intent", label: "By intent" },
            { value: "az", label: "A to Z" },
            { value: "shortest", label: "Shortest first" },
          ]}
        />
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <CopyButton value={plain} label="Copy keywords" />
        {csvUrl && (
          <DownloadLink
            href={csvUrl}
            filename={mode === "ideas" ? "keyword-ideas.csv" : "organized-keywords.csv"}
            label="Download CSV"
          />
        )}
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-medium text-slate-700">
          {filtered.length} of {base.length} keyword ideas
        </p>
        <div className="flex flex-wrap gap-1.5">
          {KEYWORD_INTENTS.map((item) => (
            <span
              key={item.value}
              className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${INTENT_CHIP[item.value]}`}
            >
              {item.label}: {counts[item.value]}
            </span>
          ))}
        </div>
      </div>

      {base.length === 0 ? (
        <div className="mt-3 rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-4 py-6 text-center text-sm text-slate-600">
          {mode === "ideas"
            ? "Type a seed keyword to see ideas."
            : "Paste a list of keywords, one per line, to clean and group them."}
        </div>
      ) : filtered.length === 0 ? (
        <div className="mt-3 rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-4 py-6 text-center text-sm text-slate-600">
          No keywords match these filters. Clear the include or exclude text, or pick All intents.
        </div>
      ) : (
        <>
          <ol className="mt-3 max-h-[30rem] space-y-1.5 overflow-y-auto pr-1">
            {visible.map((item: KeywordIdea, index: number) => (
              <li
                key={`${item.keyword}-${index}`}
                className="flex items-start gap-3 rounded-xl border border-slate-200 bg-white px-3 py-2"
              >
                <span className="mt-0.5 w-6 shrink-0 text-right text-[11px] text-slate-400 tabular-nums">
                  {index + 1}
                </span>
                <span className="min-w-0 flex-1 text-sm font-medium break-words text-slate-800">
                  {item.keyword}
                </span>
                <span className="flex shrink-0 items-center gap-2">
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${INTENT_CHIP[item.intent]}`}
                  >
                    {INTENT_LABEL[item.intent]}
                  </span>
                  <span className="hidden text-[11px] text-slate-400 sm:inline">
                    {wordCount(item.keyword)} words
                  </span>
                </span>
              </li>
            ))}
          </ol>
          {filtered.length > visible.length && (
            <p className="mt-2 text-[12px] text-slate-500">
              Showing the first {visible.length} of {filtered.length}. Download the CSV for the full
              list.
            </p>
          )}
        </>
      )}

      <div className="mt-4">
        <Hint>
          Ideas come from common search modifiers and are grouped by intent from simple word rules.
          They are a starting list, not real search volume. Check demand in a keyword planner before
          you write pages.
        </Hint>
      </div>
    </ToolPanel>
  );
}

/* ------------------------------------------------------------------ */
/* 100. Website Speed Analyzer                                         */
/* ------------------------------------------------------------------ */

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-3 border-b border-slate-200 py-2 first:pt-0 last:border-0 last:pb-0 sm:[&:nth-last-child(2)]:border-0">
      <span className="text-slate-500">{label}</span>
      <span className="text-right font-medium break-words text-slate-800">{value}</span>
    </div>
  );
}

export function WebsiteSpeedAnalyzer() {
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [needsSignIn, setNeedsSignIn] = useState(false);
  const [report, setReport] = useState<SpeedReport | null>(null);
  const [score, setScore] = useState<SpeedScore | null>(null);
  const runRef = useRef(0);

  async function check(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setError("");
    setNeedsSignIn(false);
    const checked = normalizeHttpUrl(url);
    if (!checked.ok) {
      setError(checked.error);
      return;
    }
    setUrl(checked.url);
    const run = runRef.current + 1;
    runRef.current = run;
    setBusy(true);
    try {
      const response = await fetch(`/api/site-speed?url=${encodeURIComponent(checked.url)}`);
      const data = (await response.json().catch(() => null)) as
        | (SpeedReport & { error?: string })
        | null;
      if (runRef.current !== run) return;
      if (response.status === 401) {
        setNeedsSignIn(true);
        setError((data && data.error) || "Sign in to check a website.");
        return;
      }
      if (!response.ok || !data || data.error || !data.html) {
        setError((data && data.error) || "Could not check this website. Try again.");
        return;
      }
      const next: SpeedReport = {
        url: data.url,
        finalUrl: data.finalUrl,
        status: data.status,
        ttfbMs: data.ttfbMs,
        totalMs: data.totalMs,
        bytes: data.bytes,
        encoding: data.encoding,
        contentType: data.contentType,
        cacheControl: data.cacheControl,
        truncated: Boolean(data.truncated),
        html: data.html,
      };
      setReport(next);
      setScore(scoreSpeed(next));
    } catch {
      if (runRef.current === run) {
        setError("Could not check this website. Check your connection and try again.");
      }
    } finally {
      if (runRef.current === run) setBusy(false);
    }
  }

  return (
    <ToolPanel>
      <form onSubmit={check} className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
        <Input
          label="Website address"
          placeholder="https://example.com"
          value={url}
          inputMode="url"
          autoComplete="off"
          spellCheck={false}
          onChange={(event) => setUrl(event.target.value)}
        />
        <div className="flex flex-wrap gap-2">
          <button type="submit" className="btn-primary" disabled={busy}>
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            {busy ? "Checking…" : "Analyze speed"}
          </button>
        </div>
      </form>

      <div className="mt-3">
        <Hint>
          This checks one request for the HTML page, timed from the TryTools server. It does not
          open a full browser, so use the score as a guide. Only public http and https addresses
          work.
        </Hint>
      </div>

      {error && (
        <div className="mt-4">
          <ErrorNote message={error} />
          {needsSignIn && (
            <a
              href="/login?next=/tools/website-speed-analyzer"
              className="mt-2 inline-flex text-[12px] font-semibold text-brand-600 hover:underline"
            >
              Sign in or create a free account
            </a>
          )}
        </div>
      )}

      {report && score ? (
        <div className="mt-5">
          <div className="rounded-2xl border border-brand-100 bg-brand-50 px-4 py-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-[11px] font-semibold tracking-wider text-brand-600 uppercase">
                  Speed score
                </p>
                <p className="mt-1 text-4xl font-semibold tracking-tight text-slate-900 tabular-nums">
                  {score.score}
                  <span className="text-lg font-medium text-slate-600"> / 100</span>
                </p>
              </div>
              <span className="rounded-full bg-white px-3 py-1 text-sm font-semibold text-slate-800">
                {score.grade}
              </span>
            </div>
            <p className="mt-3 text-[12px] break-all text-slate-600">{report.finalUrl}</p>
            {report.html.title && (
              <p className="mt-1 text-sm font-medium break-words text-slate-800">
                {report.html.title}
              </p>
            )}
          </div>

          <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            <Stat label="Time to first byte" value={formatMs(report.ttfbMs)} />
            <Stat label="Total time" value={formatMs(report.totalMs)} />
            <Stat label="HTML size" value={formatSize(report.bytes)} />
            <Stat label="HTTP status" value={report.status} />
          </div>

          <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm">
            <p className="pb-2 text-sm font-semibold text-slate-900">Page details</p>
            <div className="grid gap-x-6 sm:grid-cols-2">
              <Fact
                label="Scripts"
                value={`${report.html.scriptCount} (${report.html.blockingScriptCount} blocking)`}
              />
              <Fact label="Stylesheets" value={String(report.html.styleCount)} />
              <Fact label="Images" value={String(report.html.imageCount)} />
              <Fact label="Iframes" value={String(report.html.iframeCount)} />
              <Fact label="Inline script" value={formatSize(report.html.inlineScriptBytes)} />
              <Fact label="Inline CSS" value={formatSize(report.html.inlineStyleBytes)} />
              <Fact
                label="Compression"
                value={report.encoding === "none" ? "None" : report.encoding}
              />
              <Fact label="Cache header" value={report.cacheControl || "None"} />
              <Fact
                label="Mobile viewport tag"
                value={report.html.viewport ? "Yes" : "No"}
              />
              <Fact
                label="Content type"
                value={report.contentType || "Not sent"}
              />
            </div>
          </div>

          <div className="mt-4">
            <p className="text-sm font-semibold text-slate-900">Tips</p>
            {score.tips.length === 0 ? (
              <p className="mt-2 text-sm text-slate-600">
                No problems stood out in this check. Test the page in a browser tool as well for
                full loading times.
              </p>
            ) : (
              <ul className="mt-2 space-y-1.5 text-sm text-slate-700">
                {score.tips.map((tip, index) => (
                  <li key={`${index}-${tip}`} className="flex gap-2">
                    <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-400" />
                    <span className="break-words">{tip}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      ) : (
        !busy &&
        !error && (
          <div className="mt-5 rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-4 py-6 text-center">
            <p className="text-sm font-medium text-slate-700">Check how fast a page starts to load</p>
            <p className="mx-auto mt-1 max-w-md text-[12px] text-slate-500">
              The check measures response time, HTML size, render-blocking scripts, stylesheets,
              images, compression, the cache header and the mobile viewport tag.
            </p>
          </div>
        )
      )}

      <div className="mt-4">
        <Hint>
          Scripts, images, fonts and stylesheets that load later are counted from the HTML but not
          downloaded, so this is not a full page-load test. For deep timings, use a browser
          performance tool as well.
        </Hint>
      </div>
    </ToolPanel>
  );
}
