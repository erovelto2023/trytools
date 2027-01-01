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
  "book-bible-builder": lazyTool(() => import("./BookBibleBuilder")),
  "book-studio": lazyTool(() => import("./BookStudio")),
  "license-manager": lazyTool(() => import("./LicenseManager")),
  "entrepreneur-os": lazyTool(() => import("./EntrepreneurOS")),
  "social-media-content-machine": lazyTool(() => import("./SocialMediaContentMachine")),
  "word-counter": lazyTool(() => import("./TextTools").then((m) => ({ default: m.WordCounter }))),
  "case-converter": lazyTool(() => import("./TextTools").then((m) => ({ default: m.CaseConverter }))),
  "text-cleaner": lazyTool(() => import("./TextTools").then((m) => ({ default: m.TextCleaner }))),
  "slug-generator": lazyTool(() => import("./TextTools").then((m) => ({ default: m.SlugGenerator }))),
  "lorem-ipsum": lazyTool(() => import("./TextTools").then((m) => ({ default: m.LoremIpsum }))),
  "text-to-speech": lazyTool(() => import("./TextTools").then((m) => ({ default: m.TextToSpeech }))),
  "grammar-checker": lazyTool(() =>
    import("./WritingTools").then((m) => ({ default: m.GrammarChecker }))
  ),
  "text-summarizer": lazyTool(() =>
    import("./WritingTools").then((m) => ({ default: m.TextSummarizer }))
  ),
  "paraphrasing-tool": lazyTool(() =>
    import("./WritingTools").then((m) => ({ default: m.Paraphraser }))
  ),
  "email-generator": lazyTool(() =>
    import("./WritingTools").then((m) => ({ default: m.EmailGenerator }))
  ),
  "business-name-generator": lazyTool(() =>
    import("./WritingTools").then((m) => ({ default: m.BusinessNameGenerator }))
  ),
  "slogan-generator": lazyTool(() =>
    import("./WritingTools").then((m) => ({ default: m.SloganGenerator }))
  ),
  "html-formatter": lazyTool(() =>
    import("./WebTools").then((m) => ({ default: m.HtmlFormatter }))
  ),
  "css-minifier": lazyTool(() =>
    import("./WebTools").then((m) => ({ default: m.CssMinifier }))
  ),
  "javascript-minifier": lazyTool(() =>
    import("./WebTools").then((m) => ({ default: m.JavaScriptMinifier }))
  ),
  "html-color-picker": lazyTool(() =>
    import("./WebTools").then((m) => ({ default: m.HtmlColorPicker }))
  ),
  "meta-tag-generator": lazyTool(() =>
    import("./WebTools").then((m) => ({ default: m.MetaTagGenerator }))
  ),
  "robots-txt-generator": lazyTool(() =>
    import("./WebTools").then((m) => ({ default: m.RobotsTxtGenerator }))
  ),
  "sitemap-generator": lazyTool(() =>
    import("./WebTools").then((m) => ({ default: m.SitemapGenerator }))
  ),
  "sales-tax-calculator": lazyTool(() =>
    import("./MoneyTools").then((m) => ({ default: m.SalesTaxCalculator }))
  ),
  "paycheck-calculator": lazyTool(() =>
    import("./MoneyTools").then((m) => ({ default: m.PaycheckCalculator }))
  ),
  "hourly-to-salary-calculator": lazyTool(() =>
    import("./MoneyTools").then((m) => ({ default: m.HourlyToSalaryCalculator }))
  ),
  "business-picker-quiz": lazyTool(() => import("./BusinessPicker")),
  "budget-planner": lazyTool(() =>
    import("./MoneyTools").then((m) => ({ default: m.BudgetPlanner }))
  ),
  "debt-payoff-calculator": lazyTool(() =>
    import("./MoneyTools").then((m) => ({ default: m.DebtPayoffCalculator }))
  ),
  "break-even-calculator": lazyTool(() =>
    import("./MoneyTools").then((m) => ({ default: m.BreakEvenCalculator }))
  ),
  "rental-property-calculator": lazyTool(() =>
    import("./MoneyTools").then((m) => ({ default: m.RentalPropertyCalculator }))
  ),
  "currency-converter": lazyTool(() =>
    import("./MoneyTools").then((m) => ({ default: m.CurrencyConverter }))
  ),
  "subscription-cost-calculator": lazyTool(() =>
    import("./MoneyTools").then((m) => ({ default: m.SubscriptionCostCalculator }))
  ),
  "todo-list-creator": lazyTool(() =>
    import("./ProductivityTools").then((m) => ({ default: m.TodoListCreator }))
  ),
  "project-timeline-generator": lazyTool(() =>
    import("./ProductivityTools").then((m) => ({ default: m.ProjectTimelineGenerator }))
  ),
  "meeting-agenda-generator": lazyTool(() =>
    import("./ProductivityTools").then((m) => ({ default: m.MeetingAgendaGenerator }))
  ),
  "daily-planner": lazyTool(() =>
    import("./ProductivityTools").then((m) => ({ default: m.DailyPlanner }))
  ),
  "daily-habit-tracker": lazyTool(() =>
    import("./ProductivityTools").then((m) => ({ default: m.HabitTracker }))
  ),
  "pomodoro-timer": lazyTool(() =>
    import("./ProductivityTools").then((m) => ({ default: m.PomodoroTimer }))
  ),
  "random-decision-maker": lazyTool(() =>
    import("./ProductivityTools").then((m) => ({ default: m.RandomDecisionMaker }))
  ),
  "checklist-generator": lazyTool(() =>
    import("./ProductivityTools").then((m) => ({ default: m.ChecklistGenerator }))
  ),
  "password-manager": lazyTool(() =>
    import("./ProductivityTools").then((m) => ({ default: m.PasswordManager }))
  ),
  "file-renaming-tool": lazyTool(() =>
    import("./ProductivityTools").then((m) => ({ default: m.FileRenamingTool }))
  ),
  "productivity-dashboard": lazyTool(() =>
    import("./ProductivityHubTools").then((m) => ({ default: m.ProductivityDashboard }))
  ),
  "goal-tracker": lazyTool(() =>
    import("./ProductivityHubTools").then((m) => ({ default: m.GoalTracker }))
  ),
  "priority-matrix": lazyTool(() =>
    import("./ProductivityHubTools").then((m) => ({ default: m.PriorityMatrix }))
  ),
  "time-tracker": lazyTool(() =>
    import("./ProductivityTimeTools").then((m) => ({ default: m.TimeTracker }))
  ),
  "time-blocking-planner": lazyTool(() =>
    import("./ProductivityTimeTools").then((m) => ({ default: m.TimeBlockingPlanner }))
  ),
  "paint-calculator": lazyTool(() =>
    import("./HomeCalcTools").then((m) => ({ default: m.PaintCalculator }))
  ),
  "flooring-calculator": lazyTool(() =>
    import("./HomeCalcTools").then((m) => ({ default: m.FlooringCalculator }))
  ),
  "tile-calculator": lazyTool(() =>
    import("./HomeCalcTools").then((m) => ({ default: m.TileCalculator }))
  ),
  "concrete-calculator": lazyTool(() =>
    import("./HomeCalcTools").then((m) => ({ default: m.ConcreteCalculator }))
  ),
  "mulch-calculator": lazyTool(() =>
    import("./HomeCalcTools").then((m) => ({ default: m.MulchCalculator }))
  ),
  "room-layout-planner": lazyTool(() =>
    import("./PlanTools").then((m) => ({ default: m.RoomLayoutPlanner }))
  ),
  "moving-cost-calculator": lazyTool(() =>
    import("./HomeCalcTools").then((m) => ({ default: m.MovingCostCalculator }))
  ),
  "home-renovation-calculator": lazyTool(() =>
    import("./HomeCalcTools").then((m) => ({ default: m.HomeRenovationCalculator }))
  ),
  "garden-planner": lazyTool(() => import("./PlanTools").then((m) => ({ default: m.GardenPlanner }))),
  "recipe-converter": lazyTool(() =>
    import("./HomeCalcTools").then((m) => ({ default: m.RecipeConverter }))
  ),
  "ai-chatbot-builder": lazyTool(() =>
    import("./SiteTools").then((m) => ({ default: m.AiChatbotBuilder }))
  ),
  "pdf-to-excel-converter": lazyTool(() =>
    import("./DocumentTools").then((m) => ({ default: m.PdfToExcelConverter }))
  ),
  "resume-builder": lazyTool(() =>
    import("./DocumentTools").then((m) => ({ default: m.ResumeBuilder }))
  ),
  "business-plan-generator": lazyTool(() =>
    import("./DocumentTools").then((m) => ({ default: m.BusinessPlanGenerator }))
  ),
  "qr-menu-builder": lazyTool(() =>
    import("./DocumentTools").then((m) => ({ default: m.QrMenuBuilder }))
  ),
  "youtube-thumbnail-analyzer": lazyTool(() =>
    import("./SiteTools").then((m) => ({ default: m.YoutubeThumbnailAnalyzer }))
  ),
  "seo-keyword-research-tool": lazyTool(() =>
    import("./SiteTools").then((m) => ({ default: m.SeoKeywordResearchTool }))
  ),
  "website-speed-analyzer": lazyTool(() =>
    import("./SiteTools").then((m) => ({ default: m.WebsiteSpeedAnalyzer }))
  ),
  "sales-voice-check": lazyTool(() =>
    import("./SalesVoiceTools").then((m) => ({ default: m.SalesVoiceCheck }))
  ),
  "sales-conversation-planner": lazyTool(() =>
    import("./SalesVoiceTools").then((m) => ({ default: m.SalesConversationPlanner }))
  ),
  "objection-rehearsal": lazyTool(() =>
    import("./SalesPracticeTools").then((m) => ({ default: m.ObjectionRehearsal }))
  ),
  "sales-meeting-review": lazyTool(() =>
    import("./SalesPracticeTools").then((m) => ({ default: m.MeetingMirror }))
  ),
  "customer-clarity-map": lazyTool(() =>
    import("./SalesPracticeTools").then((m) => ({ default: m.CustomerClarityMap }))
  ),
  "random-number-generator": lazyTool(() =>
    import("./FunTools").then((m) => ({ default: m.RandomNumberGenerator }))
  ),
  "random-name-picker": lazyTool(() =>
    import("./FunTools").then((m) => ({ default: m.RandomNamePicker }))
  ),
  "trivia-quiz-generator": lazyTool(() =>
    import("./FunTools").then((m) => ({ default: m.TriviaQuizGenerator }))
  ),
  "personality-quiz-creator": lazyTool(() =>
    import("./FunTools").then((m) => ({ default: m.PersonalityQuizCreator }))
  ),
  "would-you-rather-generator": lazyTool(() =>
    import("./FunTools").then((m) => ({ default: m.WouldYouRatherGenerator }))
  ),
  "lottery-number-generator": lazyTool(() =>
    import("./FunTools").then((m) => ({ default: m.LotteryNumberGenerator }))
  ),
  "dice-roller": lazyTool(() => import("./FunTools").then((m) => ({ default: m.DiceRoller }))),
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
  "background-remover": lazyTool(() =>
    import("./ImageStudio").then((m) => ({ default: m.BackgroundRemover }))
  ),
  "image-format-converter": lazyTool(() =>
    import("./ImageStudio").then((m) => ({ default: m.ImageFormatConverter }))
  ),
  "profile-picture-generator": lazyTool(() =>
    import("./ImageStudio").then((m) => ({ default: m.ProfilePictureGenerator }))
  ),
  "favicon-generator": lazyTool(() =>
    import("./ImageStudio").then((m) => ({ default: m.FaviconGenerator }))
  ),
  "social-media-image-maker": lazyTool(() =>
    import("./DesignStudio").then((m) => ({ default: m.SocialMediaImageMaker }))
  ),
  "logo-generator": lazyTool(() =>
    import("./DesignStudio").then((m) => ({ default: m.LogoGenerator }))
  ),
  "color-palette-generator": lazyTool(() =>
    import("./DesignStudio").then((m) => ({ default: m.ColorPaletteGenerator }))
  ),
  "password-generator": lazyTool(() =>
    import("./SecurityTools").then((m) => ({ default: m.PasswordGenerator }))
  ),
  "qr-code": lazyTool(() => import("./GeneratorTools").then((m) => ({ default: m.QrCodeGenerator }))),
  "merge-split-pdf": lazyTool(() => import("./PdfMergeSplit")),
  "invoice-generator": lazyTool(() => import("./InvoiceGenerator")),
  "product-description-generator": lazyTool(() =>
    import("./SellerTools").then((m) => ({ default: m.ProductDescriptionGenerator }))
  ),
  "amazon-listing-generator": lazyTool(() =>
    import("./SellerTools").then((m) => ({ default: m.AmazonListingGenerator }))
  ),
  "shopify-csv-converter": lazyTool(() =>
    import("./SellerTools").then((m) => ({ default: m.ShopifyCsvConverter }))
  ),
  "sku-generator": lazyTool(() => import("./SellerTools").then((m) => ({ default: m.SkuGenerator }))),
  "barcode-generator": lazyTool(() => import("./BarcodeGenerator")),
  "profit-margin-calculator": lazyTool(() =>
    import("./SellerCalculators").then((m) => ({ default: m.ProfitMarginCalculator }))
  ),
  "wholesale-pricing-calculator": lazyTool(() =>
    import("./SellerCalculators").then((m) => ({ default: m.WholesalePricingCalculator }))
  ),
  "shipping-cost-calculator": lazyTool(() =>
    import("./SellerCalculators").then((m) => ({ default: m.ShippingCostCalculator }))
  ),
  "ebay-fee-calculator": lazyTool(() =>
    import("./SellerCalculators").then((m) => ({ default: m.EbayFeeCalculator }))
  ),
  "inventory-management-calculator": lazyTool(() =>
    import("./SellerCalculators").then((m) => ({ default: m.InventoryManagementCalculator }))
  ),
  "age-calculator": lazyTool(() =>
    import("./EverydayCalculators").then((m) => ({ default: m.AgeCalculator }))
  ),
  "date-difference-calculator": lazyTool(() =>
    import("./EverydayCalculators").then((m) => ({ default: m.DateDifferenceCalculator }))
  ),
  "time-calculator": lazyTool(() =>
    import("./EverydayCalculators").then((m) => ({ default: m.TimeCalculator }))
  ),
  "discount-calculator": lazyTool(() =>
    import("./EverydayCalculators").then((m) => ({ default: m.DiscountCalculator }))
  ),
  "tip-calculator": lazyTool(() =>
    import("./EverydayCalculators").then((m) => ({ default: m.TipCalculator }))
  ),
  "loan-payment-calculator": lazyTool(() =>
    import("./EverydayCalculators").then((m) => ({ default: m.LoanPaymentCalculator }))
  ),
  "mortgage-calculator": lazyTool(() =>
    import("./EverydayCalculators").then((m) => ({ default: m.MortgageCalculator }))
  ),
  "compound-interest-calculator": lazyTool(() =>
    import("./EverydayCalculators").then((m) => ({ default: m.CompoundInterestCalculator }))
  ),
  "habit-quiz": lazyTool(() => import("./HabitQuiz")),
  "habit-breaker": lazyTool(() => import("./HabitBreaker")),
  "habit-swaps": lazyTool(() => import("./HabitSwaps")),
  "bad-eating-habits-list": lazyTool(() => import("./HabitList")),
  "habit-sorter": lazyTool(() => import("./HabitSorter")),
  "habit-poster": lazyTool(() => import("./HabitPoster")),
  "habit-tracker": lazyTool(() => import("./HabitTracker")),
  "hunger-check": lazyTool(() => import("./HungerCheck")),
  "habit-cost-calculator": lazyTool(() => import("./HabitCost")),
  "wedding-budget-calculator": lazyTool(() => import("./WeddingBudget")),
  "place-card-maker": lazyTool(() => import("./WeddingSigns")),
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
  "meditation-timer": lazyTool(() => import("./MeditationTimer")),
  "dream-journal": lazyTool(() => import("./DreamJournal")),
  "water-intake-calculator": lazyTool(() => import("./WaterIntake")),
  "sleep-calculator": lazyTool(() => import("./SleepCalculator")),
  "doctor-visit-prep": lazyTool(() => import("./DoctorVisitPrep")),
  "grief-loss-workbook": lazyTool(() => import("./GriefWorkbook")),
  "self-care-plan-builder": lazyTool(() => import("./SelfCarePlan")),
  "stress-burnout-checkin": lazyTool(() => import("./StressCheckin")),
  "grounding-54321": lazyTool(() => import("./Grounding54321")),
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
