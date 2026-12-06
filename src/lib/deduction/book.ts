import { hashSeed } from "./random";
import { categoryById, themeById } from "./templates";
import { generateSection, sectionAnswer, validateSection } from "./engine";
import type {
  BookQuality,
  BookSettings,
  DeductionBook,
  DeductionChapter,
  DeductionSection,
  GenerationProgress,
  QualityCheck,
  SavedDataset,
} from "./types";

function sectionTotal(settings: BookSettings): number {
  return settings.chapters * settings.sectionsPerChapter;
}

function chaptersFor(settings: BookSettings): number {
  return Math.max(1, Math.min(50, Math.round(settings.chapters)));
}

function sectionsFor(settings: BookSettings): number {
  return Math.max(1, Math.min(8, Math.round(settings.sectionsPerChapter)));
}

function categoriesFor(settings: BookSettings, count: number) {
  const theme = themeById(settings.themeId) ?? themeById("murder")!;
  const ids = settings.categoryIds?.length ? settings.categoryIds : theme.categoryIds;
  return Array.from({ length: count }, (_, index) => categoryById(ids[index % ids.length])).filter(
    (category): category is NonNullable<typeof category> => Boolean(category)
  );
}

export function buildBookQuality(book: DeductionBook): BookQuality {
  const chapters = book.chapters;
  const sections = chapters.flatMap((chapter) => chapter.sections);
  const checks: QualityCheck[] = [];
  const clues = sections.reduce((total, section) => total + section.clues.length, 0);
  const candidates = sections.reduce((total, section) => total + section.candidates.length, 0);

  checks.push({
    label: "Every section has a verified unique answer",
    passed: sections.every((section) => section.quality.valid),
  });
  checks.push({
    label: "Every section has an answer key entry",
    passed: sections.every((section) => Boolean(sectionAnswer(section))),
  });
  checks.push({
    label: "Every clue eliminates at least one candidate",
    passed: sections.every((section) => section.clues.every((clue) => clue.eliminated > 0)),
  });
  checks.push({
    label: "No duplicate chapter numbers",
    passed: new Set(chapters.map((chapter) => chapter.number)).size === chapters.length,
  });
  checks.push({
    label: "Every section has a complete elimination history",
    passed: sections.every(
      (section) =>
        section.history.length === section.clues.length + 1 &&
        section.history[section.history.length - 1]?.remaining === 1
    ),
  });
  checks.push({
    label: "All chapter stories are present",
    passed: chapters.every((chapter) => chapter.story.length > 0 && Boolean(chapter.title)),
  });

  return {
    valid: checks.every((check) => check.passed),
    checks,
    totals: {
      chapters: chapters.length,
      sections: sections.length,
      clues,
      answers: sections.length,
      candidates,
    },
  };
}

export function regenerateBookQuality(book: DeductionBook): DeductionBook {
  return { ...book, quality: buildBookQuality(book) };
}

export function revalidateBook(book: DeductionBook): DeductionBook {
  const chapters = book.chapters.map((chapter) => ({
    ...chapter,
    sections: chapter.sections.map((section) => {
      const checks = validateSection(section);
      return { ...section, quality: { valid: checks.every((check) => check.passed), checks } };
    }),
  }));
  return regenerateBookQuality({ ...book, chapters });
}

export function regenerateChapter(
  book: DeductionBook,
  chapterId: string,
  datasets: SavedDataset[] = []
): DeductionBook {
  const chapter = book.chapters.find((item) => item.id === chapterId);
  if (!chapter) return book;
  const sections = chapter.sections.map((oldSection, index) => {
    try {
      const dataset = oldSection.datasetId
        ? datasets.find((item) => item.id === oldSection.datasetId)
        : undefined;
      if (oldSection.datasetId && !dataset) return oldSection;
      const section = generateSection({
        categoryId: oldSection.categoryId,
        difficulty: oldSection.difficulty,
        candidateCount: oldSection.candidateCount,
        clueCount: oldSection.clues.length,
        seed: hashSeed(`${oldSection.seed}-chapter-regenerate-${Date.now()}-${index}`),
        chapterNumber: chapter.number,
        sectionNumber: index + 1,
        dataset,
      });
      return { ...section, id: oldSection.id };
    } catch {
      return oldSection;
    }
  });
  const chapters = book.chapters.map((item) => (item.id === chapterId ? { ...item, sections } : item));
  return regenerateBookQuality({ ...book, chapters });
}

export function replaceSection(book: DeductionBook, chapterId: string, section: DeductionSection): DeductionBook {
  const chapters = book.chapters.map((chapter) =>
    chapter.id === chapterId
      ? {
          ...chapter,
          sections: chapter.sections.map((current) => (current.id === section.id ? section : current)),
        }
      : chapter
  );
  return regenerateBookQuality({ ...book, chapters });
}

export function regenerateSection(
  book: DeductionBook,
  chapterId: string,
  sectionId: string,
  dataset?: SavedDataset | null
): DeductionBook {
  const chapter = book.chapters.find((item) => item.id === chapterId);
  const oldSection = chapter?.sections.find((item) => item.id === sectionId);
  if (!chapter || !oldSection) return book;
  const section = generateSection({
    categoryId: oldSection.categoryId,
    difficulty: oldSection.difficulty,
    candidateCount: oldSection.candidateCount,
    clueCount: oldSection.clues.length,
    seed: hashSeed(`${oldSection.seed}-regenerate-${Date.now()}`),
    chapterNumber: chapter.number,
    sectionNumber: chapter.sections.indexOf(oldSection) + 1,
    dataset: dataset ?? undefined,
  });
  return replaceSection(book, chapterId, { ...section, id: oldSection.id });
}

export function moveChapter(book: DeductionBook, index: number, delta: number): DeductionBook {
  const next = index + delta;
  if (next < 0 || next >= book.chapters.length) return book;
  const chapters = [...book.chapters];
  [chapters[index], chapters[next]] = [chapters[next], chapters[index]];
  return regenerateBookQuality({
    ...book,
    chapters: chapters.map((chapter, position) => ({ ...chapter, number: position + 1 })),
  });
}

export async function generateBook(
  settings: BookSettings,
  datasets: SavedDataset[] = [],
  onProgress?: (progress: GenerationProgress) => void
): Promise<DeductionBook> {
  const theme = themeById(settings.themeId) ?? themeById("murder")!;
  const chapterCount = chaptersFor(settings);
  const sectionCount = sectionsFor(settings);
  const categories = categoriesFor(settings, sectionCount);
  const datasetById = new Map(datasets.map((dataset) => [dataset.id, dataset]));
  const total = chapterCount * sectionCount;
  const chapters: DeductionChapter[] = [];
  let completed = 0;

  for (let chapterIndex = 1; chapterIndex <= chapterCount; chapterIndex += 1) {
    const chapterSeed = hashSeed(`${settings.seed}-chapter-${chapterIndex}-${settings.themeId}`);
    const story = theme.story(chapterIndex, settings.candidatesPerSection, chapterSeed);
    const sections: DeductionSection[] = [];

    categories.forEach((category, categoryIndex) => {
      const seed = hashSeed(`${settings.seed}-${chapterIndex}-${categoryIndex}-${category.id}`);
      const datasetId = settings.datasetByCategory?.[category.id];
      const dataset = datasetId ? datasetById.get(datasetId) : undefined;
      if (datasetId && !dataset) {
        throw new Error(
          `Chapter ${chapterIndex}, section ${categoryIndex + 1}: the saved dataset assigned to ${category.name} is missing. Open the dataset library and choose it again.`
        );
      }
      try {
        sections.push(
          generateSection({
            categoryId: category.id,
            difficulty: settings.difficulty,
            candidateCount: settings.candidatesPerSection,
            clueCount: settings.clueCount,
            seed,
            chapterNumber: chapterIndex,
            sectionNumber: categoryIndex + 1,
            dataset,
          })
        );
      } catch (error) {
        throw new Error(
          `Chapter ${chapterIndex}, section ${categoryIndex + 1}: ${error instanceof Error ? error.message : "could not generate puzzle."}`
        );
      }
      completed += 1;
    });

    chapters.push({
      id: `chapter-${chapterIndex}-${chapterSeed}`,
      number: chapterIndex,
      title: story.title,
      story: story.paragraphs,
      sections,
    });

    onProgress?.({
      completed,
      total,
      message: `Chapter ${chapterIndex} of ${chapterCount} complete`,
    });
    await new Promise((resolve) => setTimeout(resolve, 0));
  }

  const book: DeductionBook = {
    id: `deduction-${settings.seed}`,
    title: settings.title || "Mass Deduction Puzzle Book",
    subtitle: settings.subtitle,
    author: settings.author,
    description: settings.description,
    themeId: theme.id,
    themeName: theme.name,
    trim: settings.trim,
    createdAt: new Date().toISOString(),
    settings: { ...settings, chapters: chapterCount, sectionsPerChapter: sectionCount },
    chapters,
    quality: {
      valid: false,
      checks: [],
      totals: { chapters: chapters.length, sections: 0, clues: 0, answers: 0, candidates: 0 },
    },
  };
  return regenerateBookQuality(book);
}

export function emptyBookSettings(overrides: Partial<BookSettings> = {}): BookSettings {
  return {
    title: "The Ultimate Murder Mystery Challenge",
    subtitle: "25 mass-deduction investigations",
    author: "TryTools Press",
    description:
      "Five chapters of five linked investigations. Every section contains a thousand candidates, ten verified clues and a private answer key.",
    themeId: "murder",
    chapters: 5,
    sectionsPerChapter: 5,
    candidatesPerSection: 1000,
    clueCount: 10,
    difficulty: "medium",
    trim: "letter",
    printPreset: "digital",
    kdpBleed: true,
    printFriendlyPages: true,
    pageBorder: "hairline",
    pageStyle: "roster",
    seed: 20261206,
    ...overrides,
  };
}

export { sectionTotal };
