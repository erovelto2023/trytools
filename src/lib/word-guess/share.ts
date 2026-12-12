import type { GuessRow } from "./types";

const SYMBOL = {
  correct: "🟩",
  present: "🟨",
  absent: "⬛",
} as const;

export function shareGrid(
  dateLabel: string,
  rows: GuessRow[],
  maxAttempts: number,
  site = typeof window !== "undefined" ? window.location.origin : "https://trytools.cloud"
): string {
  const tries = rows.length;
  const heading = `TryTools Daily Word Guess — ${dateLabel} ${tries}/${maxAttempts}`;
  const grid = rows.map((row) => row.marks.map((mark) => SYMBOL[mark]).join("")).join("\n");
  return `${heading}\n\n${grid}\n\nPlay: ${site}/word-guess/play/daily`;
}

export async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* Fall back to a temporary text area. */
  }

  try {
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    const copied = document.execCommand("copy");
    document.body.removeChild(area);
    return copied;
  } catch {
    return false;
  }
}
