/** Advance widths in thousandths of an em, taken from jsPDF's standard fonts.
 *  Index 0 is the space character (ASCII 32); the table runs to ASCII 126.
 *  They let the worksheet layout wrap text with the same metrics the PDF uses,
 *  so a line that fits in the preview always fits on the page. */
const HELVETICA = [
  280, 280, 350, 550, 550, 890, 660, 190, 330, 330, 390, 580, 280, 330, 280, 280, 550, 550, 550, 550, 550, 550, 550, 550, 550, 550, 280, 280, 580, 580, 580, 550, 1010, 660, 660, 720, 720, 660, 610, 780, 720, 280, 500, 660, 550, 830, 720, 780, 660, 780, 720, 660, 610, 720, 660, 940, 660, 660, 610, 280, 280, 280, 470, 550, 330, 550, 550, 500, 550, 550, 280, 550, 550, 220, 220, 500, 220, 830, 550, 550, 550, 550, 330, 500, 280, 550, 500, 720, 500, 500, 500, 330, 260, 330, 580,
];
const HELVETICA_EXTRA: Record<string, number> = {
  "“": 330, "”": 330, "‘": 220, "’": 220, "–": 550, "—": 1000, "…": 1000, "×": 530, "→": 530, "°": 400, "•": 350, "✓": 530, "★": 530, "€": 530, "£": 550, "½": 530, " ": 530,
};
const HELVETICA_BOLD = [
  280, 330, 470, 550, 550, 890, 720, 240, 330, 330, 390, 580, 280, 330, 280, 280, 550, 550, 550, 550, 550, 550, 550, 550, 550, 550, 330, 330, 580, 580, 580, 610, 970, 720, 720, 720, 720, 660, 610, 780, 720, 280, 550, 720, 610, 830, 720, 780, 660, 780, 720, 660, 610, 720, 660, 940, 660, 660, 610, 330, 280, 330, 580, 550, 330, 550, 610, 550, 610, 550, 330, 610, 610, 280, 280, 550, 280, 890, 610, 610, 610, 610, 390, 550, 330, 610, 550, 780, 550, 550, 500, 390, 280, 390, 580,
];
const HELVETICA_BOLD_EXTRA: Record<string, number> = {
  "“": 500, "”": 500, "‘": 280, "’": 280, "–": 550, "—": 1000, "…": 1000, "×": 560, "→": 560, "°": 400, "•": 350, "✓": 560, "★": 560, "€": 560, "£": 550, "½": 560, " ": 560,
};
const TIMES = [
  250, 330, 410, 500, 500, 830, 780, 180, 330, 330, 500, 560, 250, 330, 250, 280, 500, 500, 500, 500, 500, 500, 500, 500, 500, 500, 280, 280, 560, 560, 560, 440, 920, 720, 660, 660, 720, 610, 550, 720, 720, 330, 390, 720, 610, 890, 720, 720, 550, 720, 660, 550, 610, 720, 720, 940, 720, 720, 610, 330, 280, 330, 470, 500, 330, 440, 500, 440, 500, 440, 330, 500, 500, 280, 280, 500, 280, 780, 500, 500, 500, 500, 330, 390, 280, 500, 500, 720, 500, 500, 440, 480, 200, 480, 540,
];
const TIMES_EXTRA: Record<string, number> = {
  "“": 440, "”": 440, "‘": 330, "’": 330, "–": 500, "—": 1000, "…": 1000, "×": 510, "→": 510, "°": 400, "•": 350, "✓": 510, "★": 510, "€": 510, "£": 500, "½": 510, " ": 510,
};
const TIMES_BOLD = [
  250, 330, 550, 500, 500, 1000, 830, 280, 330, 330, 500, 570, 250, 330, 250, 280, 500, 500, 500, 500, 500, 500, 500, 500, 500, 500, 330, 330, 570, 570, 570, 500, 930, 720, 660, 720, 720, 660, 610, 780, 780, 390, 500, 780, 660, 940, 720, 780, 610, 780, 720, 550, 660, 720, 720, 1000, 720, 720, 660, 330, 280, 330, 580, 500, 330, 500, 550, 440, 550, 440, 330, 500, 550, 280, 330, 550, 280, 830, 550, 500, 550, 550, 440, 390, 330, 550, 500, 720, 500, 500, 440, 390, 220, 390, 520,
];
const TIMES_BOLD_EXTRA: Record<string, number> = {
  "“": 500, "”": 500, "‘": 330, "’": 330, "–": 500, "—": 1000, "…": 1000, "×": 540, "→": 540, "°": 400, "•": 350, "✓": 540, "★": 540, "€": 540, "£": 500, "½": 540, " ": 540,
};

type FontKey = "helvetica" | "times" | "courier";
type StyleKey = "normal" | "bold";

const TABLES: Record<Exclude<FontKey, "courier">, Record<StyleKey, { ascii: number[]; extra: Record<string, number> }>> = {
  helvetica: {
    normal: { ascii: HELVETICA, extra: HELVETICA_EXTRA },
    bold: { ascii: HELVETICA_BOLD, extra: HELVETICA_BOLD_EXTRA },
  },
  times: {
    normal: { ascii: TIMES, extra: TIMES_EXTRA },
    bold: { ascii: TIMES_BOLD, extra: TIMES_BOLD_EXTRA },
  },
};

const FALLBACK = { helvetica: 0.55, times: 0.5, courier: 0.6 };

/** Width of a string in em units for the given design font. */
export function textWidthEm(text: string, font: FontKey, bold = false): number {
  if (font === "courier") return text.length * FALLBACK.courier;
  const table = TABLES[font][bold ? "bold" : "normal"];
  let total = 0;
  for (const character of text) {
    const code = character.codePointAt(0) ?? 32;
    if (code >= 32 && code <= 126) total += table.ascii[code - 32] ?? 550;
    else total += table.extra[character] ?? FALLBACK[font] * 1000;
  }
  return total / 1000;
}
