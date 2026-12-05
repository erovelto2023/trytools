"use client";

import { useEffect, useMemo, useState } from "react";
import { FileCode, Sparkles, Upload } from "lucide-react";
import {
  CopyButton,
  ErrorNote,
  Hint,
  Input,
  Segmented,
  Select,
  TextArea,
  ToolPanel,
} from "./ui";

export function JsonFormatter() {
  const [input, setInput] = useState("");
  const [output, setOutput] = useState("");
  const [error, setError] = useState("");
  const [indent, setIndent] = useState("2");

  const size = useMemo(() => {
    const bytes = new TextEncoder().encode(output || input).length;
    if (bytes < 1024) return `${bytes} B`;
    return `${(bytes / 1024).toFixed(1)} KB`;
  }, [input, output]);

  function format() {
    if (!input.trim()) {
      setOutput("");
      setError("");
      return;
    }
    try {
      const parsed = JSON.parse(input);
      setOutput(JSON.stringify(parsed, null, Number(indent)));
      setError("");
    } catch (caught) {
      setError((caught as Error).message);
      setOutput("");
    }
  }

  function minify() {
    try {
      const parsed = JSON.parse(input);
      setOutput(JSON.stringify(parsed));
      setError("");
    } catch (caught) {
      setError((caught as Error).message);
      setOutput("");
    }
  }

  return (
    <ToolPanel>
      <div className="flex flex-wrap items-end gap-3">
        <div className="w-32">
          <Select
            label="Indent"
            value={indent}
            onChange={(event) => setIndent(event.target.value)}
            options={[
              { value: "2", label: "2 spaces" },
              { value: "4", label: "4 spaces" },
              { value: "8", label: "8 spaces" },
            ]}
          />
        </div>
        <button type="button" onClick={format} className="btn-primary">
          <Sparkles className="h-4 w-4" /> Format
        </button>
        <button type="button" onClick={minify} className="btn-secondary">
          Minify
        </button>
        <span className="ml-auto text-[11px] text-slate-400">{size}</span>
      </div>

      {error && (
        <div className="mt-4">
          <ErrorNote message={error} />
        </div>
      )}

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <TextArea
          label="JSON input"
          rows={14}
          mono
          value={input}
          onChange={(event) => setInput(event.target.value)}
          placeholder={'{"name":"TryTools","tools":22,"free":true}'}
        />
        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <span className="label !mb-0">Formatted output</span>
            <CopyButton value={output} />
          </div>
          <TextArea rows={14} mono readOnly value={output} placeholder="Formatted JSON appears here" />
        </div>
      </div>
    </ToolPanel>
  );
}

function utf8ToBase64(value: string) {
  const bytes = new TextEncoder().encode(value);
  let binary = "";
  bytes.forEach((byte) => {
    binary += String.fromCharCode(byte);
  });
  return btoa(binary);
}

function base64ToUtf8(value: string) {
  const binary = atob(value.replace(/\s/g, ""));
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

export function Base64Tool() {
  const [mode, setMode] = useState("encode");
  const [input, setInput] = useState("");
  const [output, setOutput] = useState("");
  const [error, setError] = useState("");
  const [fileName, setFileName] = useState("");

  function convert(value: string, nextMode: string) {
    if (!value) {
      setOutput("");
      setError("");
      return;
    }
    try {
      setOutput(nextMode === "encode" ? utf8ToBase64(value) : base64ToUtf8(value));
      setError("");
    } catch {
      setError("This is not valid Base64. Check for missing characters or padding.");
      setOutput("");
    }
  }

  useEffect(() => {
    convert(input, mode);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [input, mode]);

  function handleFile(file: File | null) {
    if (!file) return;
    setFileName(file.name);
    if (mode === "encode") {
      const reader = new FileReader();
      reader.onload = () => {
        setInput("");
        setOutput(String(reader.result));
        setError("");
      };
      reader.readAsDataURL(file);
    } else {
      const reader = new FileReader();
      reader.onload = () => setInput(String(reader.result));
      reader.readAsText(file);
    }
  }

  return (
    <ToolPanel>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Segmented
          value={mode}
          onChange={setMode}
          options={[
            { value: "encode", label: "Text → Base64" },
            { value: "decode", label: "Base64 → Text" },
          ]}
        />
        <label className="btn-secondary cursor-pointer">
          <Upload className="h-4 w-4" /> Upload file
          <input
            type="file"
            className="hidden"
            onChange={(event) => handleFile(event.target.files?.[0] ?? null)}
          />
        </label>
      </div>

      {fileName && (
        <p className="mt-3 flex items-center gap-1.5 text-[11px] text-slate-500">
          <FileCode className="h-3.5 w-3.5" /> {fileName}
        </p>
      )}

      {error && (
        <div className="mt-3">
          <ErrorNote message={error} />
        </div>
      )}

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <TextArea
          label={mode === "encode" ? "Plain text" : "Base64"}
          rows={12}
          mono={mode === "decode"}
          value={input}
          onChange={(event) => setInput(event.target.value)}
          placeholder={mode === "encode" ? "Hello world" : "SGVsbG8gd29ybGQ="}
        />
        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <span className="label !mb-0">{mode === "encode" ? "Base64 output" : "Decoded text"}</span>
            <CopyButton value={output} />
          </div>
          <TextArea rows={12} mono readOnly value={output} />
        </div>
      </div>
    </ToolPanel>
  );
}

export function UrlEncoder() {
  const [mode, setMode] = useState("encode");
  const [variant, setVariant] = useState("component");
  const [input, setInput] = useState("");

  const output = useMemo(() => {
    try {
      if (mode === "encode") {
        return variant === "component" ? encodeURIComponent(input) : encodeURI(input);
      }
      return decodeURIComponent(input.replace(/\+/g, " "));
    } catch {
      return "Invalid encoded URL — check for stray % characters.";
    }
  }, [input, mode, variant]);

  return (
    <ToolPanel>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Segmented
          value={mode}
          onChange={setMode}
          options={[
            { value: "encode", label: "Encode" },
            { value: "decode", label: "Decode" },
          ]}
        />
        {mode === "encode" && (
          <Segmented
            value={variant}
            onChange={setVariant}
            options={[
              { value: "component", label: "Component" },
              { value: "uri", label: "Full URI" },
            ]}
          />
        )}
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <TextArea
          label="Input"
          rows={8}
          mono
          value={input}
          onChange={(event) => setInput(event.target.value)}
          placeholder="https://example.com/search?q=hello world&page=1"
        />
        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <span className="label !mb-0">Output</span>
            <CopyButton value={output} />
          </div>
          <TextArea rows={8} mono readOnly value={output} />
        </div>
      </div>
      <Hint>Use “Component” for query values and “Full URI” when encoding a whole address.</Hint>
    </ToolPanel>
  );
}

export function HashGenerator() {
  const [text, setText] = useState("");
  const [algorithm, setAlgorithm] = useState("SHA-256");
  const [hash, setHash] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function run() {
      if (!text) {
        setHash("");
        return;
      }
      try {
        const buffer = await crypto.subtle.digest(algorithm, new TextEncoder().encode(text));
        const hex = Array.from(new Uint8Array(buffer))
          .map((byte) => byte.toString(16).padStart(2, "0"))
          .join("");
        if (!cancelled) setHash(hex);
      } catch {
        if (!cancelled) setHash("");
      }
    }

    run();
    return () => {
      cancelled = true;
    };
  }, [text, algorithm]);

  return (
    <ToolPanel>
      <TextArea
        label="Text to hash"
        rows={6}
        value={text}
        onChange={(event) => setText(event.target.value)}
        placeholder="Type anything to see its hash…"
      />

      <div className="mt-4">
        <Select
          label="Algorithm"
          value={algorithm}
          onChange={(event) => setAlgorithm(event.target.value)}
          options={[
            { value: "SHA-1", label: "SHA-1 (legacy, not for security)" },
            { value: "SHA-256", label: "SHA-256" },
            { value: "SHA-384", label: "SHA-384" },
            { value: "SHA-512", label: "SHA-512" },
          ]}
        />
      </div>

      <div className="mt-4">
        <div className="mb-1.5 flex items-center justify-between">
          <span className="label !mb-0">Hash ({hash.length * 4} bits)</span>
          <CopyButton value={hash} />
        </div>
        <TextArea rows={4} mono readOnly value={hash} placeholder="Hash appears here" />
      </div>
    </ToolPanel>
  );
}

export function UuidGenerator() {
  const [count, setCount] = useState(5);
  const [uppercase, setUppercase] = useState(false);
  const [hyphens, setHyphens] = useState(true);
  const [uuids, setUuids] = useState<string[]>([]);

  function generate() {
    const total = Math.min(Math.max(count, 1), 100);
    const list = Array.from({ length: total }, () => {
      let id = crypto.randomUUID();
      if (!hyphens) id = id.replace(/-/g, "");
      if (uppercase) id = id.toUpperCase();
      return id;
    });
    setUuids(list);
  }

  useEffect(() => {
    generate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <ToolPanel>
      <div className="flex flex-wrap items-end gap-3">
        <div className="w-28">
          <Input
            label="How many"
            type="number"
            min={1}
            max={100}
            value={count}
            onChange={(event) => setCount(Number(event.target.value) || 1)}
          />
        </div>
        <div className="flex gap-2 pb-0.5">
          <button
            type="button"
            onClick={() => setHyphens(!hyphens)}
            className={`rounded-full border px-3 py-1.5 text-[12px] font-medium ${
              hyphens ? "border-brand-200 bg-brand-50 text-brand-700" : "border-slate-200 text-slate-500"
            }`}
          >
            Hyphens
          </button>
          <button
            type="button"
            onClick={() => setUppercase(!uppercase)}
            className={`rounded-full border px-3 py-1.5 text-[12px] font-medium ${
              uppercase ? "border-brand-200 bg-brand-50 text-brand-700" : "border-slate-200 text-slate-500"
            }`}
          >
            Uppercase
          </button>
        </div>
        <button type="button" onClick={generate} className="btn-primary">
          <Sparkles className="h-4 w-4" /> Generate
        </button>
        <CopyButton value={uuids.join("\n")} label="Copy all" />
      </div>

      <TextArea className="mt-4" rows={10} mono readOnly value={uuids.join("\n")} />
      <Hint>Generated with crypto.randomUUID() — cryptographically random version 4 UUIDs.</Hint>
    </ToolPanel>
  );
}

function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;

  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];

    if (quoted) {
      if (char === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          quoted = false;
        }
      } else {
        field += char;
      }
      continue;
    }

    if (char === '"') {
      quoted = true;
    } else if (char === ",") {
      row.push(field);
      field = "";
    } else if (char === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else if (char !== "\r") {
      field += char;
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  return rows.filter((item) => item.some((cell) => cell.trim() !== ""));
}

function toCsvValue(value: unknown): string {
  const text = value === null || value === undefined ? "" : typeof value === "object" ? JSON.stringify(value) : String(value);
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function CsvJson() {
  const [direction, setDirection] = useState("csv");
  const [input, setInput] = useState("");
  const [output, setOutput] = useState("");
  const [error, setError] = useState("");

  function convert() {
    if (!input.trim()) {
      setOutput("");
      setError("");
      return;
    }

    try {
      if (direction === "csv") {
        const rows = parseCsv(input.trim());
        if (rows.length === 0) throw new Error("No rows found in the CSV data.");
        const [header, ...body] = rows;
        const objects = body.map((row) => {
          const record: Record<string, string> = {};
          header.forEach((key, index) => {
            record[key.trim()] = row[index] ?? "";
          });
          return record;
        });
        setOutput(JSON.stringify(objects, null, 2));
      } else {
        const parsed: unknown = JSON.parse(input);
        if (!Array.isArray(parsed)) throw new Error("JSON must be an array of objects to convert to CSV.");
        if (parsed.length === 0) throw new Error("The JSON array is empty.");

        const rows = parsed as Record<string, unknown>[];
        const headerSet = new Set<string>();
        rows.forEach((item) => Object.keys(item).forEach((key) => headerSet.add(key)));
        const headers = Array.from(headerSet);

        const lines = [
          headers.map(toCsvValue).join(","),
          ...rows.map((item) => headers.map((key) => toCsvValue(item[key])).join(",")),
        ];
        setOutput(lines.join("\n"));
      }
      setError("");
    } catch (caught) {
      setError((caught as Error).message);
      setOutput("");
    }
  }

  return (
    <ToolPanel>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Segmented
          value={direction}
          onChange={setDirection}
          options={[
            { value: "csv", label: "CSV → JSON" },
            { value: "json", label: "JSON → CSV" },
          ]}
        />
        <button type="button" onClick={convert} className="btn-primary">
          <Sparkles className="h-4 w-4" /> Convert
        </button>
      </div>

      {error && (
        <div className="mt-3">
          <ErrorNote message={error} />
        </div>
      )}

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <TextArea
          label={direction === "csv" ? "CSV input" : "JSON input"}
          rows={12}
          mono
          value={input}
          onChange={(event) => setInput(event.target.value)}
          placeholder={
            direction === "csv"
              ? "name,role,city\nAda,Engineer,London\nGrace,Admiral,New York"
              : '[{"name":"Ada","role":"Engineer"}]'
          }
        />
        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <span className="label !mb-0">Output</span>
            <CopyButton value={output} />
          </div>
          <TextArea rows={12} mono readOnly value={output} />
        </div>
      </div>
    </ToolPanel>
  );
}
