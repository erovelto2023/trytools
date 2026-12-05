"use client";

import { useEffect, useMemo, useState } from "react";
import { Pause, Play, RefreshCw, Square, Wand2 } from "lucide-react";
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

const STOP_WORDS = new Set([
  "the", "and", "for", "are", "but", "not", "you", "all", "any", "can", "had", "her", "was",
  "one", "our", "out", "day", "get", "has", "him", "his", "how", "its", "new", "now", "old",
  "see", "two", "way", "who", "boy", "did", "she", "use", "with", "this", "that", "from",
  "they", "will", "have", "what", "when", "were", "your", "them", "then", "than", "into",
  "over", "just", "some", "very", "also", "such", "only", "their", "there", "these", "which",
]);

export function WordCounter() {
  const [text, setText] = useState("");

  const stats = useMemo(() => {
    const trimmed = text.trim();
    const words = trimmed ? trimmed.split(/\s+/).length : 0;
    const sentences = trimmed ? (trimmed.match(/[^.!?]+[.!?]+/g) || [trimmed]).length : 0;
    const paragraphs = trimmed ? text.split(/\n\s*\n/).filter((part) => part.trim()).length : 0;

    const frequencies = new Map<string, number>();
    trimmed
      .toLowerCase()
      .replace(/[^a-z0-9\s'-]/g, " ")
      .split(/\s+/)
      .filter((word) => word.length > 2 && !STOP_WORDS.has(word))
      .forEach((word) => frequencies.set(word, (frequencies.get(word) ?? 0) + 1));

    const keywords = [...frequencies.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8);

    return {
      words,
      characters: text.length,
      charactersNoSpaces: text.replace(/\s/g, "").length,
      sentences,
      paragraphs,
      readingTime: words === 0 ? 0 : Math.max(1, Math.ceil(words / 220)),
      keywords,
    };
  }, [text]);

  return (
    <ToolPanel>
      <TextArea
        label="Your text"
        rows={12}
        value={text}
        onChange={(event) => setText(event.target.value)}
        placeholder="Start typing or paste your text here…"
      />

      <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <Stat label="Words" value={stats.words.toLocaleString()} />
        <Stat label="Characters" value={stats.characters.toLocaleString()} />
        <Stat label="No spaces" value={stats.charactersNoSpaces.toLocaleString()} />
        <Stat label="Sentences" value={stats.sentences.toLocaleString()} />
        <Stat label="Paragraphs" value={stats.paragraphs.toLocaleString()} />
        <Stat label="Read time" value={`${stats.readingTime}m`} />
      </div>

      {stats.keywords.length > 0 && (
        <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
          <p className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase">Top keywords</p>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {stats.keywords.map(([word, count]) => (
              <span key={word} className="rounded-full bg-white px-2.5 py-1 text-[11px] text-slate-600 ring-1 ring-slate-200 ring-inset">
                {word} <span className="text-slate-400">×{count}</span>
              </span>
            ))}
          </div>
        </div>
      )}
    </ToolPanel>
  );
}

function titleCase(value: string) {
  return value.replace(/\w\S*/g, (word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase());
}

function toWords(value: string) {
  return value
    .replace(/[^a-zA-Z0-9\s]/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
}

export function CaseConverter() {
  const [text, setText] = useState("");
  const [mode, setMode] = useState("upper");

  const output = useMemo(() => {
    switch (mode) {
      case "upper":
        return text.toUpperCase();
      case "lower":
        return text.toLowerCase();
      case "title":
        return titleCase(text);
      case "sentence":
        return text
          .toLowerCase()
          .replace(/(^\s*\w|[.!?]\s+\w)/g, (match) => match.toUpperCase());
      case "camel":
        return toWords(text)
          .map((word, index) =>
            index === 0
              ? word.toLowerCase()
              : word.charAt(0).toUpperCase() + word.slice(1).toLowerCase()
          )
          .join("");
      case "snake":
        return toWords(text).map((word) => word.toLowerCase()).join("_");
      case "kebab":
        return toWords(text).map((word) => word.toLowerCase()).join("-");
      case "alternating":
        return [...text]
          .map((char, index) => (index % 2 === 0 ? char.toLowerCase() : char.toUpperCase()))
          .join("");
      default:
        return text;
    }
  }, [text, mode]);

  return (
    <ToolPanel>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Segmented
          value={mode}
          onChange={setMode}
          options={[
            { value: "upper", label: "UPPERCASE" },
            { value: "lower", label: "lowercase" },
            { value: "title", label: "Title Case" },
            { value: "sentence", label: "Sentence case" },
            { value: "camel", label: "camelCase" },
            { value: "snake", label: "snake_case" },
            { value: "kebab", label: "kebab-case" },
            { value: "alternating", label: "aLtErNaTe" },
          ]}
        />
        <CopyButton value={output} />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <TextArea
          label="Input"
          rows={10}
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder="Paste the text you want to convert…"
        />
        <TextArea label="Result" rows={10} readOnly value={output} placeholder="Converted text appears here" />
      </div>
    </ToolPanel>
  );
}

export function TextCleaner() {
  const [text, setText] = useState("");
  const [removeLineBreaks, setRemoveLineBreaks] = useState(true);
  const [collapseSpaces, setCollapseSpaces] = useState(true);
  const [trimLines, setTrimLines] = useState(true);
  const [removeNonAscii, setRemoveNonAscii] = useState(false);
  const [removeEmptyLines, setRemoveEmptyLines] = useState(true);

  const output = useMemo(() => {
    let result = text.replace(/\r\n/g, "\n");

    if (removeLineBreaks) result = result.replace(/\s*\n\s*/g, " ");
    if (trimLines) result = result.split("\n").map((line) => line.trim()).join("\n");
    if (collapseSpaces) result = result.replace(/[ \t]{2,}/g, " ");
    if (removeEmptyLines) result = result.split("\n").filter((line) => line.trim()).join("\n");
    if (removeNonAscii) result = result.replace(/[^\x00-\x7F]/g, "");

    return result.trim();
  }, [text, removeLineBreaks, collapseSpaces, trimLines, removeNonAscii, removeEmptyLines]);

  const options = [
    { label: "Remove line breaks", checked: removeLineBreaks, set: setRemoveLineBreaks },
    { label: "Collapse multiple spaces", checked: collapseSpaces, set: setCollapseSpaces },
    { label: "Trim each line", checked: trimLines, set: setTrimLines },
    { label: "Remove empty lines", checked: removeEmptyLines, set: setRemoveEmptyLines },
    { label: "Remove non-ASCII characters", checked: removeNonAscii, set: setRemoveNonAscii },
  ];

  return (
    <ToolPanel>
      <TextArea
        label="Paste messy text"
        rows={8}
        value={text}
        onChange={(event) => setText(event.target.value)}
        placeholder="Text copied from a PDF, email or website…"
      />

      <div className="mt-4 flex flex-wrap gap-2">
        {options.map((option) => (
          <button
            key={option.label}
            type="button"
            onClick={() => option.set(!option.checked)}
            className={`rounded-full border px-3 py-1.5 text-[12px] font-medium transition ${
              option.checked
                ? "border-brand-200 bg-brand-50 text-brand-700"
                : "border-slate-200 bg-white text-slate-500 hover:border-slate-300"
            }`}
          >
            {option.label}
          </button>
        ))}
      </div>

      <div className="mt-5">
        <div className="mb-2 flex items-center justify-between">
          <span className="label !mb-0">Cleaned text</span>
          <CopyButton value={output} />
        </div>
        <TextArea rows={8} readOnly value={output} placeholder="Your cleaned text will appear here" />
      </div>
    </ToolPanel>
  );
}

export function SlugGenerator() {
  const [title, setTitle] = useState("");
  const [separator, setSeparator] = useState("-");

  const slug = title
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, separator)
    .replace(new RegExp(`${separator}{2,}`, "g"), separator);

  return (
    <ToolPanel>
      <div className="grid gap-4 sm:grid-cols-[1fr_180px]">
        <Input
          label="Title or phrase"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          placeholder="10 Tips for Faster Websites"
        />
        <Select
          label="Separator"
          value={separator}
          onChange={(event) => setSeparator(event.target.value)}
          options={[
            { value: "-", label: "Hyphen ( - )" },
            { value: "_", label: "Underscore ( _ )" },
          ]}
        />
      </div>

      <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
        <p className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase">URL slug</p>
        <p className="mt-1.5 break-all font-mono text-[15px] text-slate-800">
          {slug || <span className="text-slate-400">your-post-url</span>}
        </p>
        <div className="mt-3 flex items-center gap-2">
          <CopyButton value={slug} />
          <span className="text-[11px] text-slate-400">{slug.length} characters</span>
        </div>
      </div>
    </ToolPanel>
  );
}

const LOREM_WORDS = (
  "lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod tempor incididunt ut " +
  "labore et dolore magna aliqua enim ad minim veniam quis nostrud exercitation ullamco laboris " +
  "nisi aliquip ex ea commodo consequat duis aute irure in reprehenderit voluptate velit esse " +
  "cillum eu fugiat nulla pariatur excepteur sint occaecat cupidatat non proident sunt culpa qui " +
  "officia deserunt mollit anim id est laborum"
).split(" ");

function randomSentence() {
  const length = 10 + Math.floor(Math.random() * 8);
  const words: string[] = [];
  for (let i = 0; i < length; i += 1) {
    words.push(LOREM_WORDS[Math.floor(Math.random() * LOREM_WORDS.length)]);
  }
  const sentence = words.join(" ");
  return sentence.charAt(0).toUpperCase() + sentence.slice(1) + ".";
}

export function LoremIpsum() {
  const [type, setType] = useState("paragraphs");
  const [count, setCount] = useState(3);
  const [output, setOutput] = useState("");

  function generate() {
    const total = Math.min(Math.max(count, 1), 50);
    if (type === "words") {
      const words: string[] = [];
      for (let i = 0; i < total; i += 1) {
        words.push(LOREM_WORDS[Math.floor(Math.random() * LOREM_WORDS.length)]);
      }
      setOutput(words.join(" "));
      return;
    }
    if (type === "sentences") {
      setOutput(Array.from({ length: total }, randomSentence).join(" "));
      return;
    }
    setOutput(
      Array.from({ length: total }, () =>
        Array.from({ length: 3 + Math.floor(Math.random() * 3) }, randomSentence).join(" ")
      ).join("\n\n")
    );
  }

  useEffect(() => {
    generate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <ToolPanel>
      <div className="flex flex-wrap items-end gap-3">
        <div className="w-40">
          <Select
            label="Generate"
            value={type}
            onChange={(event) => setType(event.target.value)}
            options={[
              { value: "paragraphs", label: "Paragraphs" },
              { value: "sentences", label: "Sentences" },
              { value: "words", label: "Words" },
            ]}
          />
        </div>
        <div className="w-28">
          <Input
            label="How many"
            type="number"
            min={1}
            max={50}
            value={count}
            onChange={(event) => setCount(Number(event.target.value) || 1)}
          />
        </div>
        <button type="button" onClick={generate} className="btn-primary">
          <Wand2 className="h-4 w-4" /> Generate
        </button>
        <CopyButton value={output} />
      </div>

      <div className="mt-5">
        <TextArea rows={12} readOnly value={output} />
        <Hint>Placeholder copy only — replace it with real content before publishing.</Hint>
      </div>
    </ToolPanel>
  );
}

export function TextToSpeech() {
  const [text, setText] = useState("");
  const [rate, setRate] = useState(1);
  const [voice, setVoice] = useState("");
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [speaking, setSpeaking] = useState(false);
  const [supported, setSupported] = useState(true);

  useEffect(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      setSupported(false);
      return;
    }
    const load = () => {
      const list = window.speechSynthesis.getVoices();
      setVoices(list);
      if (!voice && list[0]) setVoice(list[0].voiceURI);
    };
    load();
    window.speechSynthesis.addEventListener("voiceschanged", load);
    return () => {
      window.speechSynthesis.removeEventListener("voiceschanged", load);
      window.speechSynthesis.cancel();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function speak() {
    if (!text.trim() || !supported) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = rate;
    const selected = voices.find((item) => item.voiceURI === voice);
    if (selected) utterance.voice = selected;
    utterance.onend = () => setSpeaking(false);
    window.speechSynthesis.speak(utterance);
    setSpeaking(true);
  }

  function pause() {
    window.speechSynthesis.pause();
    setSpeaking(false);
  }

  function stop() {
    window.speechSynthesis.cancel();
    setSpeaking(false);
  }

  if (!supported) {
    return (
      <ToolPanel>
        <p className="text-sm text-slate-600">
          Your browser does not support the Web Speech API. Try the latest Chrome, Edge or Safari.
        </p>
      </ToolPanel>
    );
  }

  return (
    <ToolPanel>
      <TextArea
        label="Text to read aloud"
        rows={10}
        value={text}
        onChange={(event) => setText(event.target.value)}
        placeholder="Paste or type the text you want to hear…"
      />

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <Select
          label="Voice"
          value={voice}
          onChange={(event) => setVoice(event.target.value)}
          options={
            voices.length
              ? voices.map((item) => ({ value: item.voiceURI, label: `${item.name} (${item.lang})` }))
              : [{ value: "", label: "Default voice" }]
          }
        />
        <div>
          <label className="label">Speed — {rate.toFixed(1)}×</label>
          <input
            type="range"
            min={0.5}
            max={2}
            step={0.1}
            value={rate}
            onChange={(event) => setRate(Number(event.target.value))}
            className="mt-3 w-full accent-brand-600"
          />
        </div>
      </div>

      <div className="mt-5 flex flex-wrap gap-2">
        <button type="button" onClick={speak} disabled={!text.trim()} className="btn-primary">
          <Play className="h-4 w-4" /> {speaking ? "Restart" : "Play"}
        </button>
        <button type="button" onClick={pause} className="btn-secondary">
          <Pause className="h-4 w-4" /> Pause
        </button>
        <button type="button" onClick={stop} className="btn-secondary">
          <Square className="h-4 w-4" /> Stop
        </button>
        <button type="button" onClick={speak} className="btn-ghost">
          <RefreshCw className="h-4 w-4" /> Replay
        </button>
      </div>
    </ToolPanel>
  );
}
