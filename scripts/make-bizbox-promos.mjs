#!/usr/bin/env node
/**
 * Makes 1200x630 promo images for the Business in a Box PLR calendar.
 * Day 1 is never written (the existing day-001 image stays as is).
 *
 * Run: node --experimental-strip-types scripts/make-bizbox-promos.mjs <outDir> [--only=2,50,365]
 */
import fs from "node:fs";
import path from "node:path";
import { BIZBOX_PLR_DAYS } from "../src/lib/bizbox/calendar-plr.ts";
import sharp from "sharp";

const OUT_DIR = process.argv[2];
if (!OUT_DIR) {
  console.error("Usage: node --experimental-strip-types scripts/make-bizbox-promos.mjs <outDir> [--only=2,50]");
  process.exit(1);
}
const ONLY_ARG = process.argv.find((arg) => arg.startsWith("--only="));
const ONLY = ONLY_ARG ? new Set(ONLY_ARG.slice(7).split(",").map(Number)) : null;

const W = 1200;
const H = 630;
const INK = "#2a2b1d";
const GOLD_1 = "#ffd45c";
const GOLD_2 = "#f2ac32";

const PALETTES = [
  { bg1: "#1d3c24", bg2: "#0d2116", glow: "#4d7c3a", arch1: "#fff7e3", arch2: "#ffe3ac" },
  { bg1: "#3f1f0c", bg2: "#1f0f07", glow: "#8a4617", arch1: "#fff2df", arch2: "#ffd39c" },
  { bg1: "#0b3b3b", bg2: "#061f22", glow: "#1f6e63", arch1: "#ecfbf5", arch2: "#bdecdb" },
  { bg1: "#1c1d45", bg2: "#0d0e26", glow: "#3f3f8f", arch1: "#f2f1ff", arch2: "#d3ceff" },
  { bg1: "#481c3a", bg2: "#260d1f", glow: "#7d3160", arch1: "#fff1f7", arch2: "#ffd0e0" },
  { bg1: "#2d331a", bg2: "#171a0b", glow: "#5d6b2b", arch1: "#fdf8e2", arch2: "#ffecaa" },
  { bg1: "#10303e", bg2: "#07171f", glow: "#28617c", arch1: "#eef8ff", arch2: "#c4e5fb" },
  { bg1: "#3c2a10", bg2: "#1d1307", glow: "#7f5c1c", arch1: "#fff8e5", arch2: "#ffe4a2" },
];

// Colors passed to the icon drawings.
const ICON_COLORS = {
  ink: INK,
  accent: "#ffd45c",
  accent2: "#f0a32e",
  green: "#4aa870",
  blue: "#5aa9e6",
  red: "#e9645f",
  brown: "#a86b2d",
  cream: "#fffdf4",
};

const ICONS = {
  money: (c) => `
    <g stroke="${c.ink}" stroke-width="4" stroke-linejoin="round">
      <rect x="-44" y="-24" width="64" height="42" rx="7" fill="${c.green}"/>
      <circle cx="-12" cy="-3" r="11" fill="${c.cream}" stroke-width="3"/>
      <path d="M-37 -13 h9 M-37 7 h9" stroke="${c.cream}" stroke-width="3" fill="none"/>
      <circle cx="30" cy="18" r="17" fill="${c.accent}"/>
      <circle cx="30" cy="18" r="10" fill="none" stroke-width="3"/>
    </g>`,
  budget: (c) => `
    <g stroke="${c.ink}" stroke-width="4" stroke-linejoin="round">
      <rect x="-30" y="-42" width="60" height="82" rx="10" fill="${c.cream}"/>
      <rect x="-21" y="-33" width="42" height="19" rx="4" fill="${c.blue}"/>
      <g fill="${c.ink}" stroke="none">
        <circle cx="-14" cy="-4" r="3.6"/><circle cx="0" cy="-4" r="3.6"/><circle cx="14" cy="-4" r="3.6"/>
        <circle cx="-14" cy="10" r="3.6"/><circle cx="0" cy="10" r="3.6"/>
        <circle cx="-14" cy="24" r="3.6"/>
      </g>
      <rect x="8" y="17" width="13" height="14" rx="3" fill="${c.accent}"/>
    </g>`,
  laptop: (c) => `
    <g stroke="${c.ink}" stroke-width="4" stroke-linejoin="round">
      <rect x="-42" y="-38" width="84" height="56" rx="7" fill="${c.blue}"/>
      <rect x="-33" y="-29" width="66" height="38" rx="3" fill="${c.cream}" stroke="none"/>
      <rect x="-26" y="-6" width="10" height="12" fill="${c.green}" stroke="none"/>
      <rect x="-11" y="-14" width="10" height="20" fill="${c.accent2}" stroke="none"/>
      <rect x="4" y="-22" width="10" height="28" fill="${c.red}" stroke="none"/>
      <path d="M-52 24 h104 l-8 14 h-88 z" fill="${c.cream}"/>
      <path d="M-12 31 h24" fill="none"/>
    </g>`,
  briefcase: (c) => `
    <g stroke="${c.ink}" stroke-width="4" stroke-linejoin="round">
      <path d="M-14 -16 v-8 a8 8 0 0 1 8 -8 h12 a8 8 0 0 1 8 8 v8" fill="none"/>
      <rect x="-42" y="-16" width="84" height="54" rx="9" fill="${c.accent2}"/>
      <path d="M-42 6 h84" fill="none"/>
      <rect x="-11" y="-2" width="22" height="17" rx="4" fill="${c.cream}"/>
    </g>`,
  megaphone: (c) => `
    <g stroke="${c.ink}" stroke-width="4" stroke-linejoin="round">
      <path d="M-34 -12 L22 -36 V 36 L-34 12 Z" fill="${c.accent}"/>
      <rect x="-46" y="-12" width="14" height="24" rx="5" fill="${c.accent2}"/>
      <path d="M-22 14 L-16 40 H 2 L-4 18" fill="${c.cream}"/>
      <path d="M34 -12 Q44 0 34 12" fill="none"/>
      <path d="M43 -23 Q60 0 43 23" fill="none" opacity="0.7"/>
    </g>`,
  clipboard: (c) => `
    <g stroke="${c.ink}" stroke-width="4" stroke-linejoin="round">
      <rect x="-28" y="-38" width="56" height="76" rx="8" fill="${c.cream}"/>
      <rect x="-14" y="-46" width="28" height="14" rx="5" fill="${c.accent2}"/>
      <path d="M-17 -15 l5 5 l9 -10" fill="none" stroke="${c.green}"/>
      <path d="M6 -13 h13" fill="none"/>
      <path d="M-17 8 l5 5 l9 -10" fill="none" stroke="${c.green}"/>
      <path d="M6 10 h13" fill="none"/>
      <path d="M-17 29 h34" fill="none" opacity="0.55"/>
    </g>`,
  house: (c) => `
    <g stroke="${c.ink}" stroke-width="4" stroke-linejoin="round">
      <path d="M-36 -2 L0 -38 L36 -2" fill="${c.accent}"/>
      <rect x="-29" y="-2" width="58" height="42" rx="4" fill="${c.cream}"/>
      <rect x="-8" y="14" width="16" height="26" rx="3" fill="${c.accent2}"/>
      <circle cx="17" cy="12" r="6" fill="${c.blue}"/>
    </g>`,
  gear: (c) => `
    <g stroke="${c.ink}" stroke-width="4" stroke-linejoin="round">
      <g fill="${c.accent2}">
        <rect x="-7" y="-46" width="14" height="18" rx="4"/>
        <rect x="-7" y="28" width="14" height="18" rx="4"/>
        <rect x="-46" y="-7" width="18" height="14" rx="4"/>
        <rect x="28" y="-7" width="18" height="14" rx="4"/>
        <rect x="-7" y="-46" width="14" height="18" rx="4" transform="rotate(45)"/>
        <rect x="-7" y="28" width="14" height="18" rx="4" transform="rotate(45)"/>
        <rect x="-46" y="-7" width="18" height="14" rx="4" transform="rotate(45)"/>
        <rect x="28" y="-7" width="18" height="14" rx="4" transform="rotate(45)"/>
      </g>
      <circle cx="0" cy="0" r="24" fill="${c.accent}"/>
      <circle cx="0" cy="0" r="9" fill="${c.cream}"/>
    </g>`,
  garden: (c) => `
    <g stroke="${c.ink}" stroke-width="4" stroke-linejoin="round">
      <circle cx="32" cy="-32" r="9" fill="${c.accent}" stroke="none"/>
      <path d="M0 14 V -16" fill="none"/>
      <path d="M0 -6 C -22 -8 -34 -24 -32 -40 C -14 -38 -2 -24 0 -6 Z" fill="${c.green}"/>
      <path d="M0 -14 C 20 -16 30 -26 30 -40 C 15 -38 4 -28 0 -14 Z" fill="${c.green}"/>
      <rect x="-25" y="9" width="50" height="10" rx="5" fill="${c.accent}"/>
      <path d="M-20 19 H20 L14 46 H-14 Z" fill="${c.accent2}"/>
    </g>`,
  food: (c) => `
    <g stroke="${c.ink}" stroke-width="4" stroke-linejoin="round">
      <path d="M-16 -14 C -21 -25 -10 -29 -15 -42" fill="none" opacity="0.85"/>
      <path d="M3 -14 C -2 -25 9 -29 4 -42" fill="none" opacity="0.85"/>
      <path d="M22 -14 C 17 -25 28 -29 23 -42" fill="none" opacity="0.85"/>
      <rect x="-46" y="-5" width="92" height="10" rx="5" fill="${c.cream}"/>
      <path d="M-42 5 H42 A42 38 0 0 1 -42 5 Z" fill="${c.accent2}"/>
      <path d="M-14 38 H14" fill="none"/>
    </g>`,
  heart: (c) => `
    <g stroke="${c.ink}" stroke-width="4" stroke-linejoin="round">
      <path d="M0 38 C -48 8 -42 -32 -18 -34 C -7 -35 0 -26 0 -16 C 0 -26 7 -35 18 -34 C 42 -32 48 8 0 38 Z" fill="${c.red}"/>
      <path d="M-23 1 H -9 L -3 -10 L 6 12 L 12 1 H 24" fill="none" stroke="${c.cream}" stroke-width="4"/>
      <circle cx="-27" cy="-18" r="5" fill="${c.cream}" stroke="none" opacity="0.6"/>
    </g>`,
  rings: (c) => `
    <g stroke-linejoin="round">
      <circle cx="-16" cy="12" r="23" fill="none" stroke="${c.ink}" stroke-width="11"/>
      <circle cx="-16" cy="12" r="23" fill="none" stroke="${c.accent}" stroke-width="5"/>
      <circle cx="16" cy="12" r="23" fill="none" stroke="${c.ink}" stroke-width="11"/>
      <circle cx="16" cy="12" r="23" fill="none" stroke="${c.accent2}" stroke-width="5"/>
      <path d="M-16 -10 L-7 -21 L-16 -33 L-25 -21 Z" fill="${c.blue}" stroke="${c.ink}" stroke-width="3"/>
    </g>`,
  baby: (c) => `
    <g stroke="${c.ink}" stroke-width="4" stroke-linejoin="round">
      <path d="M30 -16 c 0 -7 11 -7 11 0 c 0 6 -11 14 -11 14 c 0 0 -11 -8 -11 -14 c 0 -7 11 -7 11 0 Z" fill="${c.red}" stroke-width="3"/>
      <rect x="-24" y="-12" width="40" height="56" rx="11" fill="${c.cream}"/>
      <path d="M-14 2 H 6 M-14 14 H 6 M-14 26 H -2" fill="none" stroke-width="3" opacity="0.65"/>
      <rect x="-20" y="-26" width="32" height="16" rx="6" fill="${c.accent}"/>
      <path d="M-12 -26 Q -4 -45 4 -26 Z" fill="${c.accent2}"/>
    </g>`,
  books: (c) => `
    <g stroke="${c.ink}" stroke-width="4" stroke-linejoin="round">
      <path d="M0 -24 C -14 -36 -34 -36 -46 -30 V 28 C -34 22 -14 22 0 32 Z" fill="${c.cream}"/>
      <path d="M0 -24 C 14 -36 34 -36 46 -30 V 28 C 34 22 14 22 0 32 Z" fill="${c.cream}"/>
      <path d="M-34 -13 C -24 -17 -14 -16 -8 -12 M-34 1 C -24 -3 -14 -2 -8 2 M-34 15 C -24 11 -14 12 -8 16" fill="none" stroke-width="3" opacity="0.55"/>
      <path d="M10 -11 H34 M10 3 H34 M10 17 H26" fill="none" stroke-width="3" opacity="0.55"/>
      <path d="M0 -24 V 32" fill="none"/>
      <rect x="20" y="-46" width="10" height="22" rx="2" fill="${c.red}" stroke-width="3"/>
    </g>`,
  cap: (c) => `
    <g stroke="${c.ink}" stroke-width="4" stroke-linejoin="round">
      <path d="M-46 -8 L0 -36 L46 -8 L0 16 Z" fill="${c.accent}"/>
      <path d="M-28 3 V 25 C -28 37 28 37 28 25 V 3" fill="${c.accent2}"/>
      <path d="M40 -3 V 23" fill="none"/>
      <circle cx="40" cy="28" r="6" fill="${c.accent}" stroke-width="3"/>
      <path d="M0 -36 V -44" fill="none" stroke-width="3"/>
    </g>`,
  paw: (c) => `
    <g stroke="${c.ink}" stroke-width="4" stroke-linejoin="round" fill="${c.accent2}">
      <path d="M0 42 C -20 42 -30 28 -28 14 C -26 2 -12 0 0 6 C 12 0 26 2 28 14 C 30 28 20 42 0 42 Z"/>
      <ellipse cx="-29" cy="-8" rx="11" ry="14" transform="rotate(-20 -29 -8)"/>
      <ellipse cx="-10" cy="-27" rx="10" ry="14" transform="rotate(-6 -10 -27)"/>
      <ellipse cx="10" cy="-27" rx="10" ry="14" transform="rotate(6 10 -27)"/>
      <ellipse cx="29" cy="-8" rx="11" ry="14" transform="rotate(20 29 -8)"/>
    </g>`,
  palette: (c) => `
    <g stroke="${c.ink}" stroke-width="4" stroke-linejoin="round">
      <path d="M42 -6 C 42 -36 18 -46 -6 -44 C -34 -42 -46 -20 -46 2 C -46 28 -24 44 2 44 C 16 44 20 34 14 28 C 8 22 14 12 26 14 C 38 16 42 8 42 -6 Z" fill="${c.cream}"/>
      <circle cx="18" cy="27" r="7" fill="${c.blue}" stroke="none"/>
      <circle cx="27" cy="6" r="7" fill="${c.red}" stroke="none"/>
      <circle cx="-4" cy="-24" r="7" fill="${c.accent}" stroke="none"/>
      <circle cx="-28" cy="-8" r="7" fill="${c.green}" stroke="none"/>
      <circle cx="-28" cy="16" r="7" fill="${c.accent2}" stroke="none"/>
    </g>`,
  window: (c) => `
    <g stroke="${c.ink}" stroke-width="4" stroke-linejoin="round">
      <rect x="-44" y="-36" width="88" height="72" rx="10" fill="${c.cream}"/>
      <path d="M-44 -18 H44" fill="none"/>
      <circle cx="-32" cy="-27" r="3.5" fill="${c.red}" stroke="none"/>
      <circle cx="-21" cy="-27" r="3.5" fill="${c.accent}" stroke="none"/>
      <circle cx="-10" cy="-27" r="3.5" fill="${c.green}" stroke="none"/>
      <rect x="-34" y="-10" width="34" height="36" rx="4" fill="${c.blue}" stroke="none"/>
      <circle cx="-24" cy="12" r="6" fill="${c.accent}" stroke="none"/>
      <path d="M-10 -10 V 26 H 0 V -10 Z" fill="${c.green}" stroke="none"/>
      <path d="M10 -6 H34 M10 8 H34 M10 22 H26" fill="none" stroke-width="3" opacity="0.55"/>
    </g>`,
  pen: (c) => `
    <g stroke="${c.ink}" stroke-width="4" stroke-linejoin="round">
      <rect x="-44" y="-32" width="52" height="72" rx="8" fill="${c.cream}"/>
      <path d="M-35 -16 H -6 M-35 -2 H -6 M-35 12 H -18" fill="none" stroke-width="3" opacity="0.55"/>
      <g transform="translate(24 4) rotate(35)">
        <rect x="-8" y="-46" width="16" height="62" rx="5" fill="${c.accent}"/>
        <path d="M-8 16 L0 34 L8 16 Z" fill="${c.ink}"/>
        <path d="M-8 -36 H8" fill="none" stroke-width="3"/>
      </g>
    </g>`,
  plane: (c) => `
    <g stroke="${c.ink}" stroke-width="4" stroke-linejoin="round">
      <path d="M46 -36 L-46 -8 L-8 4 Z" fill="${c.cream}"/>
      <path d="M46 -36 L-8 4 L6 32 Z" fill="${c.accent2}"/>
      <path d="M-8 4 L46 -36" fill="none"/>
      <path d="M-46 24 C -28 34 -14 32 0 24" fill="none" stroke-dasharray="2 10"/>
    </g>`,
  mountain: (c) => `
    <g stroke="${c.ink}" stroke-width="4" stroke-linejoin="round">
      <circle cx="31" cy="-26" r="11" fill="${c.accent}" stroke="none"/>
      <path d="M-48 38 L-14 -26 L14 14 L28 -4 L48 38 Z" fill="${c.green}"/>
      <path d="M-25 1 L-14 -26 L-3 1 L-14 9 Z" fill="${c.cream}" stroke="none"/>
    </g>`,
  car: (c) => `
    <g stroke="${c.ink}" stroke-width="4" stroke-linejoin="round">
      <path d="M-46 16 L-36 -10 Q -32 -20 -20 -20 H 16 Q 28 -20 34 -8 L 44 16 Z" fill="${c.accent2}"/>
      <path d="M-22 -12 H -4 V 2 H -33 Z" fill="${c.cream}" stroke-width="3"/>
      <path d="M4 -12 H 22 L 30 2 H 4 Z" fill="${c.cream}" stroke-width="3"/>
      <circle cx="-24" cy="18" r="12" fill="${c.ink}"/>
      <circle cx="-24" cy="18" r="5" fill="${c.cream}" stroke="none"/>
      <circle cx="26" cy="18" r="12" fill="${c.ink}"/>
      <circle cx="26" cy="18" r="5" fill="${c.cream}" stroke="none"/>
    </g>`,
  tech: (c) => `
    <g stroke="${c.ink}" stroke-width="4" stroke-linejoin="round">
      <path d="M0 -44 V -31" fill="none"/>
      <circle cx="0" cy="-46" r="6" fill="${c.accent}"/>
      <rect x="-38" y="-30" width="76" height="62" rx="18" fill="${c.cream}"/>
      <circle cx="-15" cy="-4" r="7" fill="${c.ink}" stroke="none"/>
      <circle cx="15" cy="-4" r="7" fill="${c.ink}" stroke="none"/>
      <rect x="-14" y="14" width="28" height="7" rx="3.5" fill="${c.ink}" stroke="none"/>
      <rect x="-49" y="-12" width="10" height="24" rx="5" fill="${c.accent}"/>
      <rect x="39" y="-12" width="10" height="24" rx="5" fill="${c.accent}"/>
    </g>`,
  dice: (c) => `
    <g stroke="${c.ink}" stroke-width="4" stroke-linejoin="round">
      <rect x="2" y="-44" width="40" height="40" rx="9" fill="${c.blue}" transform="rotate(10 22 -24)"/>
      <rect x="-40" y="-16" width="68" height="68" rx="12" fill="${c.cream}"/>
      <g fill="${c.ink}" stroke="none">
        <circle cx="-22" cy="4" r="5"/><circle cx="0" cy="18" r="5"/><circle cx="20" cy="32" r="5"/>
        <circle cx="-22" cy="32" r="5"/><circle cx="20" cy="4" r="5"/>
      </g>
    </g>`,
  lipstick: (c) => `
    <g stroke="${c.ink}" stroke-width="4" stroke-linejoin="round">
      <rect x="-16" y="-2" width="32" height="42" rx="5" fill="${c.ink}"/>
      <rect x="-12" y="-22" width="24" height="22" rx="4" fill="${c.accent}"/>
      <path d="M-10 -22 L-10 -36 Q 0 -50 10 -40 L10 -22 Z" fill="${c.red}"/>
      <rect x="-8" y="8" width="16" height="6" rx="2" fill="${c.accent}" stroke="none"/>
    </g>`,
  sunrise: (c) => `
    <g stroke="${c.ink}" stroke-width="4" stroke-linejoin="round">
      <path d="M-30 16 A30 30 0 0 1 30 16 Z" fill="${c.accent}"/>
      <path d="M-48 16 H48" fill="none"/>
      <path d="M-40 34 C -24 26 -12 40 2 34 C 14 28 26 38 40 32" fill="none" stroke="${c.blue}" stroke-width="5"/>
      <path d="M0 -30 V -40 M-30 -14 L-38 -22 M30 -14 L38 -22" fill="none"/>
    </g>`,
  speech: (c) => `
    <g stroke="${c.ink}" stroke-width="4" stroke-linejoin="round">
      <rect x="-46" y="-38" width="62" height="44" rx="14" fill="${c.accent}"/>
      <path d="M-30 6 L-34 24 L-14 6 Z" fill="${c.accent}"/>
      <rect x="-2" y="-6" width="48" height="38" rx="12" fill="${c.cream}"/>
      <path d="M28 32 L34 46 L12 32 Z" fill="${c.cream}"/>
      <path d="M-34 -20 H-4 M-34 -8 H-14" fill="none" stroke-width="3" opacity="0.55"/>
      <path d="M10 8 H34 M10 18 H26" fill="none" stroke-width="3" opacity="0.55"/>
    </g>`,
  glasses: (c) => `
    <g stroke="${c.ink}" stroke-width="5" stroke-linejoin="round">
      <circle cx="-24" cy="4" r="18" fill="${c.blue}" fill-opacity="0.35"/>
      <circle cx="24" cy="4" r="18" fill="${c.blue}" fill-opacity="0.35"/>
      <path d="M-6 0 Q 0 -6 6 0" fill="none"/>
      <path d="M-42 -6 L-48 -10 M42 -6 L48 -10" fill="none"/>
    </g>`,
  tree: (c) => `
    <g stroke="${c.ink}" stroke-width="4" stroke-linejoin="round">
      <rect x="-9" y="4" width="18" height="38" rx="4" fill="${c.brown}"/>
      <circle cx="0" cy="-20" r="25" fill="${c.green}"/>
      <circle cx="-25" cy="-2" r="16" fill="${c.green}"/>
      <circle cx="25" cy="-2" r="16" fill="${c.green}"/>
    </g>`,
  sparkle: (c) => `
    <path d="M0 -44 Q 7 -7 44 0 Q 7 7 0 44 Q -7 7 -44 0 Q -7 -7 0 -44 Z" fill="${c.accent}" stroke="${c.ink}" stroke-width="4" stroke-linejoin="round"/>`,
};

const CATEGORY_ICONS = [
  [/side hustles|making money|etsy|print-on-demand/i, "money"],
  [/budget|finance/i, "budget"],
  [/entrepreneur|course|airbnb|digital product/i, "laptop"],
  [/business services|b2b|bookkeep/i, "briefcase"],
  [/marketing|advertising|sales/i, "megaphone"],
  [/careers|employment/i, "briefcase"],
  [/productivity|organization/i, "clipboard"],
  [/home & cleaning|cleaning/i, "house"],
  [/home improvement|diy/i, "gear"],
  [/home décor|interior/i, "house"],
  [/gardening|plants|farming|homestead/i, "garden"],
  [/food|cooking/i, "food"],
  [/health|fitness|movement/i, "heart"],
  [/self-improvement|personal growth/i, "sunrise"],
  [/relationships|dating/i, "heart"],
  [/weddings|parties|events/i, "rings"],
  [/parenting|family/i, "baby"],
  [/children|homeschool|teaching/i, "books"],
  [/college|adult learning/i, "cap"],
  [/pets|animal/i, "paw"],
  [/crafts|handmade/i, "palette"],
  [/print-on-demand|printable|software|apps|saas/i, "window"],
  [/books|writing|publishing/i, "books"],
  [/puzzle|brain games|gaming|tabletop/i, "dice"],
  [/travel/i, "plane"],
  [/outdoor|recreation/i, "mountain"],
  [/photography|video|digital media/i, "video"],
  [/fashion|beauty|personal style/i, "lipstick"],
  [/artificial intelligence|technology|digital skills/i, "tech"],
  [/senior|retirement/i, "glasses"],
  [/genealogy|history|heritage/i, "tree"],
  [/language/i, "speech"],
  [/real estate|property/i, "house"],
  [/cars|vehicles/i, "car"],
  [/sustainability|alternative/i, "garden"],
  [/blogging|content creation/i, "pen"],
];

function iconFor(category) {
  for (const [pattern, key] of CATEGORY_ICONS) {
    if (pattern.test(category)) return key;
  }
  return "sparkle";
}

// --- Text measuring and wrapping (Arial bold / regular estimates) ---
function charW(ch) {
  if (ch === " ") return 0.28;
  if ("ilIjtfr1.,!:'|".includes(ch)) return 0.34;
  if ("mwMW".includes(ch)) return 0.92;
  if (ch === "—" || ch === "–") return 0.60;
  if (/[A-Z]/.test(ch)) return 0.68;
  if (/[a-z]/.test(ch)) return 0.55;
  if (/[0-9]/.test(ch)) return 0.58;
  return 0.42;
}
function estWidth(text, size, factor = 1.1) {
  let em = 0;
  for (const ch of text) em += charW(ch);
  return em * size * factor;
}
function wrapText(text, size, maxWidth, factor = 1.1) {
  const words = text.split(/\s+/).filter(Boolean);
  const lines = [];
  let cur = "";
  for (const word of words) {
    const next = cur ? `${cur} ${word}` : word;
    if (!cur || estWidth(next, size, factor) <= maxWidth) {
      cur = next;
    } else {
      lines.push(cur);
      cur = word;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}
function fitTitle(title) {
  const maxW = 615;
  for (const fs of [72, 68, 64, 60, 56]) {
    const lines = wrapText(title, fs, maxW, 1.1);
    if (lines.length <= 2) return { fs, lines };
  }
  for (const fs of [56, 52, 48, 44, 40]) {
    const lines = wrapText(title, fs, maxW, 1.1);
    if (lines.length <= 3) return { fs, lines };
  }
  const fs = 38;
  return { fs, lines: wrapText(title, fs, maxW, 1.1).slice(0, 4) };
}

function esc(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
function slugify(value) {
  return value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/['\u2019]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}
function nicheName(title) {
  return title.replace(/\s+—\s+Start-and-Run Business\s*$/i, "").trim();
}
function dateLabel(date) {
  const [y, m, d] = date.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const mon = dt.toLocaleDateString("en-US", { month: "short", timeZone: "UTC" }).toUpperCase();
  return `${mon} ${d}, ${y}`;
}
function starPath(x, y, s, fill, opacity = 1, rot = 0) {
  return `<path d="M0 ${-s} Q ${s * 0.17} ${-s * 0.17} ${s} 0 Q ${s * 0.17} ${s * 0.17} 0 ${s} Q ${-s * 0.17} ${s * 0.17} ${-s} 0 Q ${-s * 0.17} ${-s * 0.17} 0 ${-s} Z" fill="${fill}" opacity="${opacity}" transform="translate(${x} ${y}) rotate(${rot})"/>`;
}
function pillWidth(text, fs, extra) {
  return Math.round(estWidth(text, fs, 1.24) + extra);
}

function makeSvg(d) {
  const day = d.day;
  const palette = PALETTES[(day * 5 + new Date(`${d.date}T00:00:00Z`).getUTCMonth()) % PALETTES.length];
  const iconKey = iconFor(d.category || d.theme);
  const icon = (ICONS[iconKey] || ICONS.sparkle)(ICON_COLORS);
  const title = nicheName(d.title);
  const { fs, lines } = fitTitle(title);
  const lh = Math.round(fs * 1.07);

  // --- left column text layout ---
  const titleBaseline1 = 190 + fs * 0.74;
  const titleBaselines = lines.map((_, i) => Math.round(titleBaseline1 + i * lh));
  const titleBottom = titleBaselines[titleBaselines.length - 1] + fs * 0.22;

  const whoLines = wrapText(d.whoPays, 19, 610, 1.0).slice(0, 2);
  const whoLabelY = Math.round(titleBottom + 32);
  const whoBase1 = whoLabelY + 25;
  const whoBottom = whoBase1 + (whoLines.length - 1) * 23;

  const priceFirst = String(d.pricing || "").split(";")[0].trim();
  const priceLabel = priceFirst ? `Sell it for ${priceFirst}` : "Sell it as a PLR bundle";
  const pillTop = Math.round(whoBottom + 18);
  const pillH = 42;
  const pillW = Math.min(640, pillWidth(priceLabel, 19.5, 118));
  const featureY = pillTop + pillH + 26;

  const dayTag = `${day} OF 365`;
  const dayPillText = `DAY ${dayTag}  ·  ${dateLabel(d.date)}`;
  const dayPillW = Math.min(640, pillWidth(dayPillText, 15.5, 62));
  const cat = String(d.category || d.theme).toUpperCase();
  const pillText = priceLabel;

  const rot = day % 2 ? -5 : 5;
  const boxLabel = `DAY ${day}`;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${palette.bg1}"/>
      <stop offset="1" stop-color="${palette.bg2}"/>
    </linearGradient>
    <radialGradient id="glowR" cx="0.5" cy="0.5" r="0.5">
      <stop offset="0" stop-color="${palette.glow}" stop-opacity="0.55"/>
      <stop offset="1" stop-color="${palette.glow}" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="glowL" cx="0.5" cy="0.5" r="0.5">
      <stop offset="0" stop-color="${palette.glow}" stop-opacity="0.35"/>
      <stop offset="1" stop-color="${palette.glow}" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="arch" x1="0" y1="0" x2="0.7" y2="1">
      <stop offset="0" stop-color="${palette.arch1}"/>
      <stop offset="1" stop-color="${palette.arch2}"/>
    </linearGradient>
    <linearGradient id="pillG" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#ffe07a"/>
      <stop offset="1" stop-color="#f3ae34"/>
    </linearGradient>
    <linearGradient id="boxG" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#ffd35e"/>
      <stop offset="1" stop-color="#dd931c"/>
    </linearGradient>
    <pattern id="dots" width="24" height="24" patternUnits="userSpaceOnUse">
      <circle cx="6" cy="6" r="1.6" fill="${palette.glow}" opacity="0.28"/>
    </pattern>
    <clipPath id="archClip">
      <path d="M 715 604 L 715 250 A 225 224 0 0 1 1165 250 L 1165 580 Q 1165 604 1141 604 Z"/>
    </clipPath>
  </defs>

  <rect width="${W}" height="${H}" fill="url(#bg)"/>
  <rect width="${W}" height="${H}" fill="url(#glowR)" transform="translate(640 -120) scale(1.5)"/>
  <rect width="${W}" height="${H}" fill="url(#glowL)" transform="translate(-260 260) scale(1.2)"/>
  <circle cx="90" cy="600" r="240" fill="none" stroke="#ffffff" stroke-opacity="0.05" stroke-width="34"/>
  <circle cx="40" cy="-30" r="170" fill="none" stroke="#ffffff" stroke-opacity="0.04" stroke-width="26"/>
  ${starPath(686, 104, 17, GOLD_1, 0.9)}
  ${starPath(1190, 214, 13, "#ffffff", 0.7)}
  ${starPath(702, 486, 11, GOLD_1, 0.75)}
  ${starPath(660, 320, 7, "#ffffff", 0.5)}
  ${starPath(1182, 470, 16, GOLD_1, 0.85)}

  <!-- Brand -->
  <rect x="60" y="36" width="40" height="40" rx="11" fill="${GOLD_1}"/>
  <g fill="${INK}">
    <rect x="66" y="47" width="28" height="8" rx="3"/>
    <rect x="68.5" y="58" width="23" height="13" rx="3"/>
  </g>
  <rect x="78" y="47" width="4" height="24" fill="${GOLD_1}"/>
  <path d="M80 47 C 74 39 67 43 73 47 M80 47 C 86 39 93 43 87 47" fill="none" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>
  <text x="112" y="65" font-family="Arial Black, Arial, sans-serif" font-weight="900" font-size="26" fill="#ffffff">TryTools.cloud</text>
  <rect x="330" y="46" width="2" height="22" fill="#ffffff" opacity="0.35"/>
  <text x="344" y="62" font-family="Arial, sans-serif" font-weight="700" font-size="14" letter-spacing="2.2" fill="${GOLD_1}">BUSINESS IN A BOX</text>

  <!-- Day/date pill -->
  <rect x="60" y="100" width="${dayPillW}" height="38" rx="19" fill="#ffffff" opacity="0.09"/>
  <rect x="60" y="100" width="${dayPillW}" height="38" rx="19" fill="none" stroke="#ffffff" stroke-opacity="0.22" stroke-width="1.5"/>
  ${starPath(82, 119, 7, GOLD_1)}
  <text x="98" y="124" font-family="Arial, sans-serif" font-weight="700" font-size="15.5" letter-spacing="1.2" fill="#ffffff">DAY ${esc(dayTag)}  ·  ${esc(dateLabel(d.date))}</text>

  <!-- Category -->
  <text x="60" y="172" font-family="Arial, sans-serif" font-weight="700" font-size="14.5" letter-spacing="2" fill="${GOLD_1}">${esc(cat)}</text>

  <!-- Title -->
  ${titleBaselines
    .map(
      (y, i) =>
        `<text x="60" y="${y}" font-family="Arial Black, Arial, sans-serif" font-weight="900" font-size="${fs}" fill="#111a12" opacity="0.35">${esc(lines[i])}</text>` +
        `<text x="57" y="${y - 3}" font-family="Arial Black, Arial, sans-serif" font-weight="900" font-size="${fs}" fill="#ffffff">${esc(lines[i])}</text>`
    )
    .join("\n  ")}

  <!-- Who pays -->
  <text x="60" y="${whoLabelY}" font-family="Arial, sans-serif" font-weight="700" font-size="12" letter-spacing="2.2" fill="${GOLD_1}">WHO PAYS</text>
  ${whoLines
    .map(
      (line, i) =>
        `<text x="60" y="${whoBase1 + i * 23}" font-family="Arial, sans-serif" font-weight="700" font-size="19" fill="#ffffff">${esc(line)}</text>`
    )
    .join("\n  ")}

  <!-- Price pill -->
  <rect x="60" y="${pillTop + 4}" width="${pillW}" height="${pillH}" rx="${pillH / 2}" fill="#000000" opacity="0.28"/>
  <rect x="60" y="${pillTop}" width="${pillW}" height="${pillH}" rx="${pillH / 2}" fill="url(#pillG)"/>
  <circle cx="88" cy="${pillTop + pillH / 2}" r="14" fill="#fff8e3"/>
  <text x="88" y="${pillTop + 27.5}" text-anchor="middle" font-family="Arial Black, Arial, sans-serif" font-weight="900" font-size="18" fill="${INK}">$</text>
  <text x="114" y="${pillTop + 28}" font-family="Arial Black, Arial, sans-serif" font-weight="900" font-size="19.5" fill="${INK}">${esc(pillText)}</text>

  <!-- What is inside -->
  <text x="62" y="${featureY}" font-family="Arial, sans-serif" font-weight="600" font-size="14" fill="#ffffff" opacity="0.82">Playbook · Training · 30-day plan · Templates · Files</text>

  <!-- CTA -->
  <rect x="60" y="544" width="224" height="52" rx="26" fill="#000000" opacity="0.25"/>
  <rect x="60" y="540" width="224" height="52" rx="26" fill="#fff6e0"/>
  <text x="88" y="573" font-family="Arial Black, Arial, sans-serif" font-weight="900" font-size="20" fill="#1d3324">Open the box</text>
  <path d="M238 566 h24 m-8 -7 l8 7 l-8 7" fill="none" stroke="#1d3324" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>
  <text x="308" y="561" font-family="Arial Black, Arial, sans-serif" font-weight="900" font-size="17" fill="#ffffff">trytools.cloud</text>
  <text x="308" y="582" font-family="Arial, sans-serif" font-weight="600" font-size="13.5" fill="#ffffff" opacity="0.8">/business-in-a-box</text>

  <!-- Right arch -->
  <g clip-path="url(#archClip)">
    <rect x="715" y="26" width="450" height="578" fill="url(#arch)"/>
    <rect x="715" y="26" width="450" height="578" fill="url(#dots)"/>
    <circle cx="940" cy="356" r="168" fill="none" stroke="${palette.glow}" stroke-opacity="0.14" stroke-width="30"/>
    <circle cx="940" cy="356" r="214" fill="none" stroke="#ffffff" stroke-opacity="0.4" stroke-width="10"/>
    <path d="M715 560 Q 830 520 940 566 T 1165 548 V 604 H 715 Z" fill="${palette.glow}" opacity="0.12"/>
    ${starPath(760, 96, 12, "#ffffff", 0.9)}
    ${starPath(1124, 320, 10, GOLD_2, 0.85)}
    ${starPath(772, 508, 13, GOLD_2, 0.8)}
    ${starPath(1120, 518, 9, "#ffffff", 0.9)}

    <!-- Box -->
    <ellipse cx="940" cy="590" rx="132" ry="16" fill="${INK}" opacity="0.16"/>
    <path d="M858 478 L 794 430 L 840 392 L 910 446 Z" fill="#f6c456" stroke="#8a5a12" stroke-width="3.5" stroke-linejoin="round"/>
    <path d="M1022 478 L 1086 430 L 1040 392 L 970 446 Z" fill="#f6c456" stroke="#8a5a12" stroke-width="3.5" stroke-linejoin="round"/>
    <rect x="852" y="444" width="176" height="50" rx="8" fill="#b97a16"/>
    <rect x="838" y="482" width="204" height="106" rx="16" fill="url(#boxG)" stroke="#8a5a12" stroke-width="3.5"/>
    <rect x="830" y="474" width="220" height="30" rx="15" fill="#ffe38f" stroke="#8a5a12" stroke-width="3.5"/>
    <rect x="872" y="516" width="136" height="46" rx="12" fill="#fffdf7" stroke="#d8b25a" stroke-width="2"/>
    <text x="940" y="547" text-anchor="middle" font-family="Arial Black, Arial, sans-serif" font-weight="900" font-size="21" fill="${INK}">${esc(boxLabel)}</text>

    <!-- Main icon card -->
    <g transform="rotate(${rot} 940 320)">
      <rect x="876" y="258" width="140" height="140" rx="34" fill="${INK}" opacity="0.16"/>
      <rect x="870" y="250" width="140" height="140" rx="34" fill="#fffdf6" stroke="#ffffff" stroke-opacity="0.6" stroke-width="2"/>
      <circle cx="940" cy="320" r="57" fill="${palette.arch1}" opacity="0.75"/>
      <g transform="translate(940 320) scale(1.18)">${icon}</g>
    </g>

    <!-- Small chips -->
    <g>
      <circle cx="790" cy="398" r="30" fill="${INK}" opacity="0.14"/>
      <circle cx="787" cy="394" r="30" fill="${GOLD_1}" stroke="#8a5a12" stroke-width="3"/>
      <circle cx="787" cy="394" r="20" fill="${GOLD_2}" opacity="0.8"/>
      <text x="787" y="404" text-anchor="middle" font-family="Arial Black, Arial, sans-serif" font-weight="900" font-size="26" fill="${INK}">$</text>
    </g>
    <g>
      <circle cx="1096" cy="400" r="30" fill="${INK}" opacity="0.14"/>
      <circle cx="1092" cy="396" r="30" fill="#fffdf6" stroke="#ffffff" stroke-width="2"/>
      ${starPath(1092, 396, 16, palette.glow === "#4d7c3a" ? "#4aa870" : palette.glow, 0.9)}
    </g>

  </g>

  <!-- Day tag -->
  <g transform="rotate(4 1102 74)">
      <rect x="1048" y="58" width="116" height="38" rx="12" fill="${INK}" opacity="0.2"/>
      <rect x="1044" y="53" width="116" height="38" rx="12" fill="${GOLD_1}" stroke="#8a5a12" stroke-width="3"/>
      <text x="1102" y="79" text-anchor="middle" font-family="Arial Black, Arial, sans-serif" font-weight="900" font-size="18" fill="${INK}">DAY ${day}</text>
    </g>
</svg>`;
}

function fileNameFor(d) {
  return `day-${String(d.day).padStart(3, "0")}-${slugify(nicheName(d.title))}.jpg`;
}

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const days = BIZBOX_PLR_DAYS.filter((d) => d.day !== 1).filter((d) => !ONLY || ONLY.has(d.day));
  let count = 0;
  for (const d of days) {
    const svg = makeSvg(d);
    const file = path.join(OUT_DIR, fileNameFor(d));
    await sharp(Buffer.from(svg)).jpeg({ quality: 88, chromaSubsampling: "4:4:4" }).toFile(file);
    count += 1;
  }
  console.log(`Wrote ${count} promo images to ${OUT_DIR}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
