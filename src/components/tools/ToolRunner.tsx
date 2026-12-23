"use client";

import { useEffect, type ComponentType } from "react";
import dynamic from "next/dynamic";
import { WORD_LAB_TOOLS } from "@/lib/wordlab/catalog";
import { CARD_TOOLS } from "@/lib/cards/catalog";
import { BOARD_TOOLS } from "@/lib/boards/catalog";
import AuthorBook, { AUTHOR_BOOK_SLUGS } from "./AuthorBook";

/** Shown while a tool's code downloads. */
function ToolLoading() {
  return (
    <div className="card p-8 text-center">
      <p className="text-sm text-slate-500">Loading tool…</p>
    </div>
  );
}

/** One lazy entry, so a tool page only downloads the tool it shows. */
function lazyTool(loader: () => Promise<{ default: ComponentType }>): ComponentType {
  return dynamic(loader, { loading: ToolLoading });
}

const registry: Record<string, ComponentType> = {
  "word-counter": lazyTool(() => import("./TextTools").then((m) => ({ default: m.WordCounter }))),
  "case-converter": lazyTool(() => import("./TextTools").then((m) => ({ default: m.CaseConverter }))),
  "text-cleaner": lazyTool(() => import("./TextTools").then((m) => ({ default: m.TextCleaner }))),
  "slug-generator": lazyTool(() => import("./TextTools").then((m) => ({ default: m.SlugGenerator }))),
  "lorem-ipsum": lazyTool(() => import("./TextTools").then((m) => ({ default: m.LoremIpsum }))),
  "text-to-speech": lazyTool(() => import("./TextTools").then((m) => ({ default: m.TextToSpeech }))),
  "json-formatter": lazyTool(() => import("./DevTools").then((m) => ({ default: m.JsonFormatter }))),
  base64: lazyTool(() => import("./DevTools").then((m) => ({ default: m.Base64Tool }))),
  "url-encoder": lazyTool(() => import("./DevTools").then((m) => ({ default: m.UrlEncoder }))),
  "hash-generator": lazyTool(() => import("./DevTools").then((m) => ({ default: m.HashGenerator }))),
  "uuid-generator": lazyTool(() => import("./DevTools").then((m) => ({ default: m.UuidGenerator }))),
  "csv-json": lazyTool(() => import("./DevTools").then((m) => ({ default: m.CsvJson }))),
  "color-converter": lazyTool(() => import("./Converters").then((m) => ({ default: m.ColorConverter }))),
  "timestamp-converter": lazyTool(() =>
    import("./Converters").then((m) => ({ default: m.TimestampConverter }))
  ),
  "unit-converter": lazyTool(() => import("./Converters").then((m) => ({ default: m.UnitConverter }))),
  "images-to-pdf": lazyTool(() => import("./ImagesToPdf")),
  "pdf-to-images": lazyTool(() => import("./PdfToImages")),
  "html-to-exe": lazyTool(() => import("./HtmlToExe")),
  "percentage-calculator": lazyTool(() =>
    import("./Calculators").then((m) => ({ default: m.PercentageCalculator }))
  ),
  "bmi-calculator": lazyTool(() => import("./Calculators").then((m) => ({ default: m.BmiCalculator }))),
  "image-compressor": lazyTool(() => import("./ImageTools").then((m) => ({ default: m.ImageCompressor }))),
  "image-resizer": lazyTool(() => import("./ImageTools").then((m) => ({ default: m.ImageResizer }))),
  "image-to-base64": lazyTool(() => import("./ImageTools").then((m) => ({ default: m.ImageToBase64 }))),
  "password-generator": lazyTool(() =>
    import("./SecurityTools").then((m) => ({ default: m.PasswordGenerator }))
  ),
  "qr-code": lazyTool(() => import("./GeneratorTools").then((m) => ({ default: m.QrCodeGenerator }))),
  "merge-split-pdf": lazyTool(() => import("./PdfMergeSplit")),
  "invoice-generator": lazyTool(() => import("./InvoiceGenerator")),
  "habit-quiz": lazyTool(() => import("./HabitQuiz")),
  "habit-breaker": lazyTool(() => import("./HabitBreaker")),
  "habit-swaps": lazyTool(() => import("./HabitSwaps")),
  "bad-eating-habits-list": lazyTool(() => import("./HabitList")),
  "habit-sorter": lazyTool(() => import("./HabitSorter")),
  "habit-poster": lazyTool(() => import("./HabitPoster")),
  "habit-tracker": lazyTool(() => import("./HabitTracker")),
  "hunger-check": lazyTool(() => import("./HungerCheck")),
  "habit-cost-calculator": lazyTool(() => import("./HabitCost")),
  "habit-symptom-checker": lazyTool(() => import("./HabitSymptomChecker")),
  "habit-risk-snapshot": lazyTool(() => import("./HabitRiskSnapshot")),
  "kids-eating-habits": lazyTool(() => import("./HabitAges")),
  "pregnancy-eating-habits": lazyTool(() => import("./HabitPregnancy")),
  "habit-presentation": lazyTool(() => import("./HabitPresentation")),
  "athletes-eating-habits": lazyTool(() => import("./HabitAthletes")),
  "slide-maker": lazyTool(() => import("./SlideMaker")),
  "word-search-maker": lazyTool(() => import("./WordSearchMaker")),
  "crossword-maker": lazyTool(() => import("./CrosswordMaker")),
  "double-puzzle-maker": lazyTool(() => import("./DoublePuzzleMaker")),
  "fallen-phrase-maker": lazyTool(() => import("./FallenPhraseMaker")),
  "math-squares-maker": lazyTool(() => import("./MathSquaresMaker")),
  "letter-tiles-maker": lazyTool(() => import("./LetterTilesMaker")),
  "cryptogram-maker": lazyTool(() => import("./CryptogramMaker")),
  "number-blocks-maker": lazyTool(() => import("./NumberBlocksMaker")),
  "mass-deduction-book-maker": lazyTool(() => import("./MassEliminationMaker")),
  "worksheet-builder": lazyTool(() => import("./WorksheetBuilder")),
  "maze-maker": lazyTool(() => import("./MazeMaker")),
  "detective-puzzle-maker": lazyTool(() => import("./DetectivePuzzleMaker")),
  "logic-grid-mystery-maker": lazyTool(() => import("./LogicGridMysteryMaker")),
  solitaire: lazyTool(() => import("./Solitaire")),
  "spider-solitaire": lazyTool(() => import("./SpiderSolitaire")),
  freecell: lazyTool(() => import("./FreeCell")),
  "pyramid-solitaire": lazyTool(() => import("./PyramidSolitaire")),
  chess: lazyTool(() => import("./Chess")),
  "2048": lazyTool(() => import("./Game2048")),
  breakout: lazyTool(() => import("./Breakout")),
  "neon-shift": lazyTool(() => import("./NeonShift")),
  fluxball: lazyTool(() => import("./Fluxball")),
  "crystal-crush": lazyTool(() => import("./CrystalCrush")),
  "space-defender": lazyTool(() => import("./SpaceDefender")),
  "maze-runner-x": lazyTool(() => import("./MazeRunnerX")),
  skyhopper: lazyTool(() => import("./Skyhopper")),
  "federation-quest": lazyTool(() => import("./FederationQuest")),
  "adventure-game-studio": lazyTool(() => import("./GameTools").then((m) => ({ default: m.AdventureGameStudio }))),
  campaignlane: lazyTool(() => import("./MarketingTools").then((m) => ({ default: m.CampaignLane }))),
  "moon-ritual-planner": lazyTool(() => import("./MoonRitualPlanner")),
  "sabbat-planner": lazyTool(() => import("./SabbatPlanner")),
  grimoire: lazyTool(() => import("./Grimoire")),
  "herb-notebook": lazyTool(() => import("./HerbNotebook")),
  "tarot-journal": lazyTool(() => import("./TarotJournal")),
  "ritual-builder": lazyTool(() => import("./RitualBuilder")),
  "altar-inventory": lazyTool(() => import("./AltarInventory")),
  "wedding-planner": lazyTool(() => import("./WeddingTools").then((m) => ({ default: m.WeddingPlanner }))),
};

/**
 * The Word Lab, card and board makers each share one component, so that
 * component is loaded once and given the slug from the catalog.
 */
for (const tool of WORD_LAB_TOOLS) {
  const lab = tool.labSlug;
  registry[tool.slug] = lazyTool(() =>
    import("./WordLabMaker").then((m) => {
      const Maker = m.default;
      return { default: () => <Maker lab={lab} /> };
    })
  );
}

for (const tool of CARD_TOOLS) {
  const card = tool.cardSlug;
  registry[tool.slug] = lazyTool(() =>
    import("./CardMaker").then((m) => {
      const Maker = m.default;
      return { default: () => <Maker card={card} /> };
    })
  );
}

for (const tool of BOARD_TOOLS) {
  const board = tool.boardSlug;
  registry[tool.slug] = lazyTool(() =>
    import("./BoardMaker").then((m) => {
      const Maker = m.default;
      return { default: () => <Maker board={board} /> };
    })
  );
}

export const RECENT_TOOLS_KEY = "trytools-recent-tools";

export default function ToolRunner({ slug }: { slug: string }) {
  const Tool = registry[slug];

  useEffect(() => {
    try {
      const raw = localStorage.getItem(RECENT_TOOLS_KEY);
      const existing: string[] = raw ? JSON.parse(raw) : [];
      const next = [slug, ...existing.filter((item) => item !== slug)].slice(0, 8);
      localStorage.setItem(RECENT_TOOLS_KEY, JSON.stringify(next));
    } catch {
      // Recently used tools are a convenience only.
    }
  }, [slug]);

  if (!Tool) {
    return (
      <div className="card p-8 text-center">
        <p className="text-sm text-slate-600">This tool is being built. Check back soon.</p>
      </div>
    );
  }

  return (
    <>
      <Tool />
      {AUTHOR_BOOK_SLUGS.includes(slug) && <AuthorBook />}
    </>
  );
}
