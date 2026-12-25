"use client";

import { useEffect, useState } from "react";
import { CopyButton, DownloadLink, ErrorNote, Hint, Input, Segmented, Select, Toggle, ToolPanel } from "./ui";
import {
  HARMONY_RULES,
  LOGO_PALETTES,
  SOCIAL_PRESETS,
  SOCIAL_THEMES,
  colorRamp,
  contrastText,
  hexToRgb,
  initialsFromName,
  paletteFromBase,
  rgbToHex,
  wrapWords,
  type HarmonyRule,
} from "@/lib/image-studio";

const CHECKERBOARD =
  "conic-gradient(#e2e8f0 90deg, #ffffff 90deg 180deg, #e2e8f0 180deg 270deg, #ffffff 270deg)";
const FONT_STACKS: Record<string, string> = {
  sans: "Arial, Helvetica, sans-serif",
  serif: "Georgia, 'Times New Roman', serif",
  mono: "'Courier New', Courier, monospace",
};

/* ------------------------------------------------------------------ */
/* Social Media Image Maker                                            */
/* ------------------------------------------------------------------ */

export function SocialMediaImageMaker() {
  const [presetId, setPresetId] = useState("instagram-post");
  const [headline, setHeadline] = useState("Big summer sale");
  const [subline, setSubline] = useState("Up to 40% off all products");
  const [handle, setHandle] = useState("@yourbrand");
  const [themeIndex, setThemeIndex] = useState("0");
  const [bg1, setBg1] = useState(SOCIAL_THEMES[0].bg1);
  const [bg2, setBg2] = useState(SOCIAL_THEMES[0].bg2);
  const [textColor, setTextColor] = useState(SOCIAL_THEMES[0].text);
  const [gradient, setGradient] = useState(true);
  const [align, setAlign] = useState<"left" | "center">("left");
  const [dataUrl, setDataUrl] = useState("");

  const preset = SOCIAL_PRESETS.find((item) => item.id === presetId) ?? SOCIAL_PRESETS[0];

  function applyTheme(index: string) {
    const theme = SOCIAL_THEMES[Number(index)];
    setThemeIndex(index);
    if (!theme) return;
    setBg1(theme.bg1);
    setBg2(theme.bg2);
    setTextColor(theme.text);
  }

  useEffect(() => {
    const canvas = document.createElement("canvas");
    canvas.width = preset.width;
    canvas.height = preset.height;
    const context = canvas.getContext("2d");
    if (!context) return;
    const { width, height } = preset;

    if (gradient) {
      const fill = context.createLinearGradient(0, 0, width, height);
      fill.addColorStop(0, bg1);
      fill.addColorStop(1, bg2);
      context.fillStyle = fill;
    } else {
      context.fillStyle = bg1;
    }
    context.fillRect(0, 0, width, height);

    context.save();
    context.globalAlpha = 0.12;
    context.fillStyle = textColor;
    context.beginPath();
    context.arc(width * 0.88, height * 0.12, Math.min(width, height) * 0.32, 0, Math.PI * 2);
    context.fill();
    context.restore();

    const margin = width * 0.08;
    const maxWidth = width - margin * 2;
    const centered = align === "center";
    const x = centered ? width / 2 : margin;
    context.textAlign = centered ? "center" : "left";
    context.textBaseline = "alphabetic";

    let headlineSize = Math.min(120, Math.max(36, width * 0.085));
    let lines: string[] = [];
    for (let attempt = 0; attempt < 16; attempt += 1) {
      context.font = `700 ${Math.round(headlineSize)}px Arial, Helvetica, sans-serif`;
      const chars = Math.max(8, Math.floor(maxWidth / (headlineSize * 0.56)));
      lines = wrapWords(headline, chars);
      const widest = Math.max(0, ...lines.map((line) => context.measureText(line).width));
      if ((lines.length <= 4 && widest <= maxWidth) || headlineSize <= 16) break;
      headlineSize *= 0.9;
    }
    if (lines.length === 0) lines = [""];
    const shownLines = lines.slice(0, 5);
    const lineHeight = headlineSize * 1.12;
    const subSize = Math.max(18, headlineSize * 0.42);
    const subChars = Math.max(12, Math.floor(maxWidth / (subSize * 0.55)));
    const subLines = subline.trim() ? wrapWords(subline, subChars).slice(0, 2) : [];
    const subLineHeight = subSize * 1.3;
    const handleSize = Math.max(16, width * 0.026);
    const blockHeight = shownLines.length * lineHeight + (subLines.length > 0 ? subSize * 0.4 + subLines.length * subLineHeight : 0);
    const startY = Math.max(margin + headlineSize, (height - blockHeight) / 2 + headlineSize * 0.35);

    context.fillStyle = textColor;
    context.font = `700 ${Math.round(headlineSize)}px Arial, Helvetica, sans-serif`;
    shownLines.forEach((line, index) => {
      context.fillText(line, x, startY + index * lineHeight);
    });

    if (subLines.length > 0) {
      context.font = `400 ${Math.round(subSize)}px Arial, Helvetica, sans-serif`;
      context.globalAlpha = 0.9;
      subLines.forEach((line, index) => {
        context.fillText(line, x, startY + shownLines.length * lineHeight - headlineSize * 0.15 + index * subLineHeight);
      });
      context.globalAlpha = 1;
    }

    const handleText = handle.trim();
    if (handleText) {
      const handleChars = Math.max(8, Math.floor(maxWidth / (handleSize * 0.6)));
      const handleLine = wrapWords(handleText, handleChars)[0] ?? "";
      context.font = `600 ${Math.round(handleSize)}px Arial, Helvetica, sans-serif`;
      context.fillStyle = textColor;
      context.globalAlpha = 0.85;
      context.fillText(handleLine, x, height - margin * 0.7);
      context.globalAlpha = 1;
    }

    setDataUrl(canvas.toDataURL("image/png"));
  }, [preset, headline, subline, handle, bg1, bg2, textColor, gradient, align]);

  return (
    <ToolPanel>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,360px)_1fr]">
        <div className="space-y-4">
          <Select
            label="Platform and size"
            value={presetId}
            onChange={(event) => setPresetId(event.target.value)}
            options={SOCIAL_PRESETS.map((item) => ({
              value: item.id,
              label: `${item.label} — ${item.width} × ${item.height}`,
            }))}
          />
          <Input label="Headline" value={headline} onChange={(event) => setHeadline(event.target.value)} placeholder="Big summer sale" />
          <Input label="Subline (optional)" value={subline} onChange={(event) => setSubline(event.target.value)} placeholder="Up to 40% off" />
          <Input label="Handle or footer (optional)" value={handle} onChange={(event) => setHandle(event.target.value)} placeholder="@yourbrand" />

          <div className="grid gap-3 sm:grid-cols-2">
            <Select
              label="Theme preset"
              value={themeIndex}
              onChange={(event) => applyTheme(event.target.value)}
              options={SOCIAL_THEMES.map((theme, index) => ({ value: String(index), label: theme.name }))}
            />
            <div>
              <label className="label">Text color</label>
              <input
                type="color"
                value={textColor}
                onChange={(event) => setTextColor(event.target.value)}
                className="h-[42px] w-full cursor-pointer rounded-xl border border-slate-200 bg-white p-1"
                aria-label="Text color"
              />
            </div>
            <div>
              <label className="label">Background start</label>
              <input
                type="color"
                value={bg1}
                onChange={(event) => setBg1(event.target.value)}
                className="h-[42px] w-full cursor-pointer rounded-xl border border-slate-200 bg-white p-1"
                aria-label="Background start color"
              />
            </div>
            <div>
              <label className="label">Background end</label>
              <input
                type="color"
                value={bg2}
                onChange={(event) => setBg2(event.target.value)}
                className="h-[42px] w-full cursor-pointer rounded-xl border border-slate-200 bg-white p-1"
                aria-label="Background end color"
              />
            </div>
          </div>

          <Toggle label="Use a gradient background" checked={gradient} onChange={setGradient} />

          <div>
            <label className="label">Text alignment</label>
            <div className="mt-2">
              <Segmented
                label="Text alignment"
                value={align}
                onChange={(value) => setAlign(value as "left" | "center")}
                options={[
                  { value: "left", label: "Left" },
                  { value: "center", label: "Center" },
                ]}
              />
            </div>
          </div>

          <Hint>
            Long headlines shrink to fit in up to four lines. Text stays inside the frame with a safe margin. Export is a
            PNG at the full platform size.
          </Hint>
        </div>

        <div className="space-y-4">
          <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
            {dataUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={dataUrl}
                alt="Social media graphic preview"
                className="max-h-[420px] w-auto max-w-full rounded-lg shadow-sm"
              />
            ) : (
              <div className="grid h-64 place-items-center text-[12px] text-slate-400">Preview</div>
            )}
          </div>
          {dataUrl && (
            <div className="flex flex-wrap items-center gap-3">
              <DownloadLink href={dataUrl} filename={`${preset.id}.png`} label="Download PNG" />
              <span className="text-[12px] text-slate-500">
                {preset.width} × {preset.height} px
              </span>
            </div>
          )}
        </div>
      </div>
    </ToolPanel>
  );
}

/* ------------------------------------------------------------------ */
/* Logo Generator                                                      */
/* ------------------------------------------------------------------ */

export function LogoGenerator() {
  const [name, setName] = useState("Northwind Coffee");
  const [tagline, setTagline] = useState("Roasted daily");
  const [paletteIndex, setPaletteIndex] = useState("0");
  const [mark, setMark] = useState<"monogram" | "ring" | "diamond" | "none">("monogram");
  const [layout, setLayout] = useState<"horizontal" | "stacked">("horizontal");
  const [font, setFont] = useState("sans");
  const [transparent, setTransparent] = useState(false);
  const [bgColor, setBgColor] = useState("#ffffff");
  const [dataUrl, setDataUrl] = useState("");

  useEffect(() => {
    const size = 1024;
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const context = canvas.getContext("2d");
    if (!context) return;
    const palette = LOGO_PALETTES[Number(paletteIndex)] ?? LOGO_PALETTES[0];
    const stack = FONT_STACKS[font] ?? FONT_STACKS.sans;

    context.clearRect(0, 0, size, size);
    if (!transparent) {
      context.fillStyle = bgColor;
      context.fillRect(0, 0, size, size);
    }

    const displayName = name.trim() || "Your Brand";
    const displayTagline = tagline.trim();

    const drawMark = (cx: number, cy: number, radius: number) => {
      if (mark === "none") return;
      if (mark === "monogram") {
        context.beginPath();
        context.arc(cx, cy, radius, 0, Math.PI * 2);
        context.fillStyle = palette.primary;
        context.fill();
        const initials = initialsFromName(displayName) || "B";
        context.fillStyle = contrastText(palette.primary);
        context.font = `700 ${Math.round(radius * (initials.length > 1 ? 0.78 : 0.95))}px ${stack}`;
        context.textAlign = "center";
        context.textBaseline = "middle";
        context.fillText(initials, cx, cy + radius * 0.04);
      } else if (mark === "ring") {
        context.beginPath();
        context.arc(cx, cy, radius * 0.86, 0, Math.PI * 2);
        context.lineWidth = radius * 0.22;
        context.strokeStyle = palette.primary;
        context.stroke();
        context.beginPath();
        context.arc(cx, cy, radius * 0.34, 0, Math.PI * 2);
        context.fillStyle = palette.accent;
        context.fill();
      } else {
        const r = radius * 0.62;
        context.save();
        context.translate(cx, cy);
        context.rotate(Math.PI / 4);
        context.fillStyle = palette.primary;
        context.fillRect(-r, -r, r * 2, r * 2);
        const inner = r * 0.46;
        context.fillStyle = palette.accent;
        context.fillRect(-inner, -inner, inner * 2, inner * 2);
        context.restore();
      }
    };

    const fitFont = (text: string, maxWidth: number, startSize: number, weight: number): number => {
      let fontSize = startSize;
      for (let attempt = 0; attempt < 24; attempt += 1) {
        context.font = `${weight} ${Math.round(fontSize)}px ${stack}`;
        if (context.measureText(text).width <= maxWidth || fontSize <= 22) break;
        fontSize *= 0.92;
      }
      return fontSize;
    };

    if (layout === "horizontal") {
      const margin = 72;
      const markRadius = 140;
      const markCenterX = margin + markRadius;
      const markCenterY = size / 2;
      drawMark(markCenterX, markCenterY, markRadius);
      const textLeft = mark === "none" ? margin : markCenterX + markRadius + 56;
      const available = size - margin - textLeft;
      context.textAlign = "left";
      context.textBaseline = "middle";
      const nameSize = fitFont(displayName, available, 132, 700);
      const taglineSize = displayTagline ? fitFont(displayTagline, available, Math.max(26, nameSize * 0.34), 500) : 0;
      const nameY = displayTagline ? size / 2 - taglineSize * 0.55 : size / 2;
      const taglineY = size / 2 + nameSize * 0.58;
      context.fillStyle = palette.primary;
      context.font = `700 ${Math.round(nameSize)}px ${stack}`;
      context.fillText(displayName, textLeft, nameY);
      if (displayTagline) {
        context.fillStyle = palette.accent;
        context.font = `500 ${Math.round(taglineSize)}px ${stack}`;
        context.fillText(displayTagline, textLeft, taglineY);
      }
    } else {
      const margin = 72;
      const available = size - margin * 2;
      context.textAlign = "center";
      context.textBaseline = "middle";
      if (mark !== "none") {
        drawMark(size / 2, 310, 150);
      }
      const nameSize = fitFont(displayName, available, 128, 700);
      const taglineSize = displayTagline ? fitFont(displayTagline, available, Math.max(26, nameSize * 0.34), 500) : 0;
      const nameY = mark === "none" ? 430 : 570;
      const taglineY = nameY + nameSize * 0.68 + taglineSize * 0.25;
      context.fillStyle = palette.primary;
      context.font = `700 ${Math.round(nameSize)}px ${stack}`;
      context.fillText(displayName, size / 2, nameY);
      if (displayTagline) {
        context.fillStyle = palette.accent;
        context.font = `500 ${Math.round(taglineSize)}px ${stack}`;
        context.fillText(displayTagline, size / 2, taglineY);
      }
    }

    setDataUrl(canvas.toDataURL("image/png"));
  }, [name, tagline, paletteIndex, mark, layout, font, transparent, bgColor]);

  const fileName = `logo-${name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || "brand"}.png`;

  return (
    <ToolPanel>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,360px)_1fr]">
        <div className="space-y-4">
          <Input label="Business name" value={name} onChange={(event) => setName(event.target.value)} placeholder="Northwind Coffee" />
          <Input label="Tagline (optional)" value={tagline} onChange={(event) => setTagline(event.target.value)} placeholder="Roasted daily" />
          <div className="grid gap-3 sm:grid-cols-2">
            <Select
              label="Color palette"
              value={paletteIndex}
              onChange={(event) => setPaletteIndex(event.target.value)}
              options={LOGO_PALETTES.map((palette, index) => ({ value: String(index), label: palette.name }))}
            />
            <Select
              label="Logo mark"
              value={mark}
              onChange={(event) => setMark(event.target.value as typeof mark)}
              options={[
                { value: "monogram", label: "Initials badge" },
                { value: "ring", label: "Ring" },
                { value: "diamond", label: "Diamond" },
                { value: "none", label: "No mark (wordmark)" },
              ]}
            />
            <Select
              label="Font style"
              value={font}
              onChange={(event) => setFont(event.target.value)}
              options={[
                { value: "sans", label: "Sans serif" },
                { value: "serif", label: "Serif" },
                { value: "mono", label: "Mono" },
              ]}
            />
            <div>
              <label className="label">Background color</label>
              <input
                type="color"
                value={bgColor}
                onChange={(event) => setBgColor(event.target.value)}
                disabled={transparent}
                className="h-[42px] w-full cursor-pointer rounded-xl border border-slate-200 bg-white p-1 disabled:cursor-not-allowed disabled:opacity-40"
                aria-label="Logo background color"
              />
            </div>
          </div>

          <div>
            <label className="label">Layout</label>
            <div className="mt-2">
              <Segmented
                label="Layout"
                value={layout}
                onChange={(value) => setLayout(value as "horizontal" | "stacked")}
                options={[
                  { value: "horizontal", label: "Side by side" },
                  { value: "stacked", label: "Stacked" },
                ]}
              />
            </div>
          </div>

          <Toggle label="Transparent background" checked={transparent} onChange={setTransparent} />

          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
            <p className="text-[12px] text-slate-500">Current colors</p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700">
                <span className="h-3 w-3 rounded-full" style={{ backgroundColor: LOGO_PALETTES[Number(paletteIndex)]?.primary }} />
                {LOGO_PALETTES[Number(paletteIndex)]?.primary}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700">
                <span className="h-3 w-3 rounded-full" style={{ backgroundColor: LOGO_PALETTES[Number(paletteIndex)]?.accent }} />
                {LOGO_PALETTES[Number(paletteIndex)]?.accent}
              </span>
            </div>
          </div>

          <Hint>Logos export as a 1024 × 1024 PNG. Use a light background with the default palettes for the strongest contrast.</Hint>
        </div>

        <div className="space-y-4">
          <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
            {dataUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={dataUrl}
                alt="Logo preview"
                className="h-72 w-72 rounded-xl object-contain shadow-sm"
                style={transparent ? { backgroundImage: CHECKERBOARD, backgroundSize: "16px 16px" } : undefined}
              />
            ) : (
              <div className="grid h-64 w-64 place-items-center text-[12px] text-slate-400">Preview</div>
            )}
          </div>
          {dataUrl && (
            <div className="flex flex-wrap items-center gap-3">
              <DownloadLink href={dataUrl} filename={fileName} label="Download PNG" />
              <span className="text-[12px] text-slate-500">1024 × 1024 px</span>
            </div>
          )}
        </div>
      </div>
    </ToolPanel>
  );
}

/* ------------------------------------------------------------------ */
/* Color Palette Generator                                             */
/* ------------------------------------------------------------------ */

export function ColorPaletteGenerator() {
  const [base, setBase] = useState("#4f46e5");
  const [hexInput, setHexInput] = useState("#4f46e5");
  const [rule, setRule] = useState<HarmonyRule>("analogous");

  const palette = paletteFromBase(base, rule);
  const ramp = colorRamp(base, 9);
  const css = `:root {\n${palette.map((color, index) => `  --palette-${index + 1}: ${color};`).join("\n")}\n}`;
  const invalidHex = !hexToRgb(hexInput);

  function changeHex(value: string) {
    setHexInput(value);
    const rgb = hexToRgb(value);
    if (rgb) setBase(rgbToHex(rgb));
  }

  return (
    <ToolPanel>
      <div className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-[160px_1fr_minmax(0,240px)] sm:items-end">
          <div>
            <label className="label">Base color</label>
            <input
              type="color"
              value={base}
              onChange={(event) => changeHex(event.target.value)}
              className="h-[42px] w-full cursor-pointer rounded-xl border border-slate-200 bg-white p-1"
              aria-label="Base color"
            />
          </div>
          <Input
            label="Hex code"
            value={hexInput}
            onChange={(event) => changeHex(event.target.value)}
            placeholder="#4f46e5"
            className="font-mono uppercase"
            hint={invalidHex ? "Use a 3 or 6 digit hex code, such as #4f46e5." : undefined}
          />
          <Select
            label="Color harmony"
            value={rule}
            onChange={(event) => setRule(event.target.value as HarmonyRule)}
            options={HARMONY_RULES}
          />
        </div>

        {invalidHex && <ErrorNote message="That hex code is not valid. The palette keeps the last valid color." />}

        <div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-semibold text-slate-800">Matching palette</p>
            <CopyButton value={css} label="Copy CSS variables" />
          </div>
          <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {palette.map((color, index) => (
              <div
                key={`${color}-${index}`}
                className="flex h-32 flex-col justify-between rounded-xl border border-black/5 p-3 shadow-xs"
                style={{ backgroundColor: color, color: contrastText(color) }}
              >
                <span className="text-[11px] font-semibold tracking-wider uppercase opacity-80">Color {index + 1}</span>
                <div>
                  <p className="font-mono text-[13px] font-semibold">{color}</p>
                  <div className="mt-1.5">
                    <CopyButton value={color} label="Copy" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div>
          <p className="text-sm font-semibold text-slate-800">Tints and shades</p>
          <p className="mt-0.5 text-[11px] text-slate-400">One ramp from light to dark in the same hue.</p>
          <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-9">
            {ramp.map((color) => (
              <div key={color} className="overflow-hidden rounded-lg border border-slate-200">
                <div className="h-14" style={{ backgroundColor: color }} />
                <div className="bg-white px-2 py-1.5 text-center">
                  <span className="font-mono text-[11px] text-slate-600">{color}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        <Hint>
          Each harmony rule turns the base hue around the color wheel: 180° for complementary, 120° for triadic, and
          smaller steps for analogous. The palette updates as you type.
        </Hint>
      </div>
    </ToolPanel>
  );
}
