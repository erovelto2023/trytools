"use client";

import { useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import { CopyButton, Toggle, ToolPanel } from "./ui";

const LOWERCASE = "abcdefghijkmnopqrstuvwxyz";
const UPPERCASE = "ABCDEFGHJKLMNPQRSTUVWXYZ";
const NUMBERS = "23456789";
const SYMBOLS = "!@#$%^&*()-_=+[]{};:,.?/";

function randomInt(max: number) {
  const values = new Uint32Array(1);
  crypto.getRandomValues(values);
  return values[0] % max;
}

function shuffle(value: string) {
  const chars = [...value];
  for (let i = chars.length - 1; i > 0; i -= 1) {
    const j = randomInt(i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join("");
}

export function PasswordGenerator() {
  const [length, setLength] = useState(18);
  const [lower, setLower] = useState(true);
  const [upper, setUpper] = useState(true);
  const [numbers, setNumbers] = useState(true);
  const [symbols, setSymbols] = useState(true);
  const [password, setPassword] = useState("");

  function generate() {
    const sets: string[] = [];
    if (lower) sets.push(LOWERCASE);
    if (upper) sets.push(UPPERCASE);
    if (numbers) sets.push(NUMBERS);
    if (symbols) sets.push(SYMBOLS);

    if (sets.length === 0) {
      setPassword("");
      return;
    }

    const pool = sets.join("");
    const chars = sets.map((set) => set[randomInt(set.length)]);
    while (chars.length < length) chars.push(pool[randomInt(pool.length)]);
    setPassword(shuffle(chars.slice(0, length).join("")));
  }

  useEffect(() => {
    generate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    generate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [length, lower, upper, numbers, symbols]);

  const poolSize =
    (lower ? LOWERCASE.length : 0) +
    (upper ? UPPERCASE.length : 0) +
    (numbers ? NUMBERS.length : 0) +
    (symbols ? SYMBOLS.length : 0);
  const entropy = poolSize > 0 ? Math.round(length * Math.log2(poolSize)) : 0;
  const strength = entropy >= 100 ? "Very strong" : entropy >= 75 ? "Strong" : entropy >= 50 ? "Fair" : "Weak";
  const strengthWidth = Math.min(100, Math.round((entropy / 120) * 100));

  return (
    <ToolPanel>
      <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
        <p className="break-all font-mono text-lg leading-8 text-slate-900 select-all sm:text-xl">
          {password || "Select at least one character type"}
        </p>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <CopyButton value={password} variant="primary" />
        <button type="button" onClick={generate} className="btn-secondary">
          <RefreshCw className="h-4 w-4" /> Generate new
        </button>
      </div>

      <div className="mt-5">
        <div className="flex items-center justify-between">
          <label className="label !mb-0">Length — {length} characters</label>
          <span className="text-[11px] text-slate-400">{entropy} bits of entropy</span>
        </div>
        <input
          type="range"
          min={8}
          max={64}
          value={length}
          onChange={(event) => setLength(Number(event.target.value))}
          className="mt-2 w-full accent-brand-600"
        />
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-100">
          <div
            className={`h-full rounded-full transition-all ${
              entropy >= 100
                ? "bg-emerald-500"
                : entropy >= 75
                  ? "bg-brand-500"
                  : entropy >= 50
                    ? "bg-amber-500"
                    : "bg-rose-500"
            }`}
            style={{ width: `${strengthWidth}%` }}
          />
        </div>
        <p className="mt-1.5 text-[11px] font-medium text-slate-500">Strength: {strength}</p>
      </div>

      <div className="mt-5 grid gap-2 sm:grid-cols-2">
        <Toggle label="Lowercase (a-z)" checked={lower} onChange={setLower} />
        <Toggle label="Uppercase (A-Z)" checked={upper} onChange={setUpper} />
        <Toggle label="Numbers (0-9)" checked={numbers} onChange={setNumbers} />
        <Toggle label="Symbols (!@#$…)" checked={symbols} onChange={setSymbols} />
      </div>

      <p className="mt-4 text-[11px] leading-5 text-slate-400">
        Generated locally with crypto.getRandomValues(). Nothing is transmitted or stored, and
        ambiguous characters such as l, 1, O and 0 are avoided.
      </p>
    </ToolPanel>
  );
}
