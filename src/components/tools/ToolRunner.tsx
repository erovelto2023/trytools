"use client";

import { useEffect, type ComponentType } from "react";
import { CaseConverter, LoremIpsum, SlugGenerator, TextCleaner, TextToSpeech, WordCounter } from "./TextTools";
import { Base64Tool, CsvJson, HashGenerator, JsonFormatter, UrlEncoder, UuidGenerator } from "./DevTools";
import { ColorConverter, TimestampConverter, UnitConverter } from "./Converters";
import { BmiCalculator, PercentageCalculator } from "./Calculators";
import { ImageCompressor, ImageResizer, ImageToBase64 } from "./ImageTools";
import { PasswordGenerator } from "./SecurityTools";
import { QrCodeGenerator } from "./GeneratorTools";
import { AdventureGameStudio } from "./GameTools";
import { ClickCampaigns } from "./MarketingTools";
import { WeddingPlanner } from "./WeddingTools";
import WordSearchMaker from "./WordSearchMaker";
import CrosswordMaker from "./CrosswordMaker";
import DoublePuzzleMaker from "./DoublePuzzleMaker";
import FallenPhraseMaker from "./FallenPhraseMaker";
import MathSquaresMaker from "./MathSquaresMaker";
import LetterTilesMaker from "./LetterTilesMaker";
import CryptogramMaker from "./CryptogramMaker";
import NumberBlocksMaker from "./NumberBlocksMaker";
import MassEliminationMaker from "./MassEliminationMaker";
import WorksheetBuilder from "./WorksheetBuilder";
import MazeMaker from "./MazeMaker";
import DetectivePuzzleMaker from "./DetectivePuzzleMaker";
import LogicGridMysteryMaker from "./LogicGridMysteryMaker";
import { wordLabRegistry } from "./WordLabTools";
import { cardRegistry } from "./CardTools";
import { boardRegistry } from "./BoardTools";

const registry: Record<string, ComponentType> = {
  "word-counter": WordCounter,
  "case-converter": CaseConverter,
  "text-cleaner": TextCleaner,
  "slug-generator": SlugGenerator,
  "lorem-ipsum": LoremIpsum,
  "text-to-speech": TextToSpeech,
  "json-formatter": JsonFormatter,
  base64: Base64Tool,
  "url-encoder": UrlEncoder,
  "hash-generator": HashGenerator,
  "uuid-generator": UuidGenerator,
  "csv-json": CsvJson,
  "color-converter": ColorConverter,
  "timestamp-converter": TimestampConverter,
  "unit-converter": UnitConverter,
  "percentage-calculator": PercentageCalculator,
  "bmi-calculator": BmiCalculator,
  "image-compressor": ImageCompressor,
  "image-resizer": ImageResizer,
  "image-to-base64": ImageToBase64,
  "password-generator": PasswordGenerator,
  "qr-code": QrCodeGenerator,
  "word-search-maker": WordSearchMaker,
  "crossword-maker": CrosswordMaker,
  "double-puzzle-maker": DoublePuzzleMaker,
  "fallen-phrase-maker": FallenPhraseMaker,
  "math-squares-maker": MathSquaresMaker,
  "letter-tiles-maker": LetterTilesMaker,
  "cryptogram-maker": CryptogramMaker,
  "number-blocks-maker": NumberBlocksMaker,
  "mass-deduction-book-maker": MassEliminationMaker,
  "worksheet-builder": WorksheetBuilder,
  "maze-maker": MazeMaker,
  "detective-puzzle-maker": DetectivePuzzleMaker,
  "logic-grid-mystery-maker": LogicGridMysteryMaker,
  ...wordLabRegistry,
  ...cardRegistry,
  ...boardRegistry,
  "adventure-game-studio": AdventureGameStudio,
  clickcampaigns: ClickCampaigns,
  "wedding-planner": WeddingPlanner,
};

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

  return <Tool />;
}
