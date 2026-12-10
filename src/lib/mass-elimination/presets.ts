import { massThemeInfo } from "./types";
import type { MassBookDesign, MassEliminationSettings, MassTheme } from "./types";

export type AudiencePreset = {
  value: string;
  label: string;
  category: string;
  detail: string;
  settings: Partial<MassEliminationSettings>;
  design: Partial<MassBookDesign>;
};

/** Headings and colours that make a theme feel at home. */
function themeHeadings(theme: MassTheme): Partial<MassBookDesign> {
  const info = massThemeInfo(theme);
  return {
    accentColor: info.accent,
    coverTagline: "Every clue is a fact. One answer is left standing.",
    caseFileHeading: info.caseFileHeading,
    cluesHeading: info.cluesHeading,
    pageNoteHeading: info.pageNoteHeading,
    challengeHeading: info.challengeHeading,
    epilogueHeading: info.epilogueHeading,
  };
}

export const AUDIENCE_PRESETS: AudiencePreset[] = [
  {
    value: "perfect-date",
    label: "Perfect Date",
    category: "Romance and dating",
    detail: "5 chapters, 120 singles a page, 10 easy questions, soft pastel design.",
    settings: { theme: "romance", mystery: "missing-person", chapters: 5, namesPerPage: 120, questionCount: 10, difficulty: "easy", clueComplexity: "direct", useSurnames: false },
    design: { ...themeHeadings("romance"), bodyFont: "serif", storyMode: true, coverStyle: "modern" },
  },
  {
    value: "soulmate-search",
    label: "Soulmate Search",
    category: "Romance and dating",
    detail: "7 chapters, 150 singles a page, 12 medium questions, elegant serif type.",
    settings: { theme: "romance", mystery: "missing-person", chapters: 7, namesPerPage: 150, questionCount: 12, difficulty: "medium", clueComplexity: "moderate", useSurnames: false },
    design: { ...themeHeadings("romance"), bodyFont: "serif", storyMode: true, coverStyle: "classic" },
  },
  {
    value: "galactic-path",
    label: "Galactic Path",
    category: "Science fiction and space",
    detail: "10 chapters, 250 crew members a page, 20 medium questions, clean neon design.",
    settings: { theme: "scifi", mystery: "impostor", chapters: 10, namesPerPage: 250, questionCount: 20, difficulty: "medium", clueComplexity: "moderate", useSurnames: false },
    design: { ...themeHeadings("scifi"), bodyFont: "sans", storyMode: true, coverStyle: "modern" },
  },
  {
    value: "alien-invasion",
    label: "Alien Invasion",
    category: "Science fiction and space",
    detail: "8 chapters, 220 crew members a page, 16 hard questions, file-card design.",
    settings: { theme: "scifi", mystery: "impostor", chapters: 8, namesPerPage: 220, questionCount: 16, difficulty: "hard", clueComplexity: "complex", useSurnames: false },
    design: { ...themeHeadings("scifi"), bodyFont: "typewriter", storyMode: false, coverStyle: "classic" },
  },
  {
    value: "wizards-quest",
    label: "Wizard's Quest",
    category: "Fantasy and magic",
    detail: "8 chapters, 200 travelers a page, 15 medium questions, parchment design.",
    settings: { theme: "fantasy", mystery: "thief", chapters: 8, namesPerPage: 200, questionCount: 15, difficulty: "medium", clueComplexity: "moderate", useSurnames: false },
    design: { ...themeHeadings("fantasy"), bodyFont: "serif", storyMode: true, coverStyle: "classic" },
  },
  {
    value: "dragons-hoard",
    label: "Dragon's Hoard",
    category: "Fantasy and magic",
    detail: "6 chapters, 180 travelers a page, 12 easy questions, gold accent.",
    settings: { theme: "fantasy", mystery: "thief", chapters: 6, namesPerPage: 180, questionCount: 12, difficulty: "easy", clueComplexity: "direct", useSurnames: false },
    design: { ...themeHeadings("fantasy"), bodyFont: "serif", storyMode: false, coverStyle: "classic" },
  },
  {
    value: "survive-the-night",
    label: "Survive the Night",
    category: "Horror and thriller",
    detail: "7 chapters, 180 guests a page, 16 hard questions, dark typewriter design.",
    settings: { theme: "horror", mystery: "killer", chapters: 7, namesPerPage: 180, questionCount: 16, difficulty: "hard", clueComplexity: "complex", useSurnames: false },
    design: { ...themeHeadings("horror"), bodyFont: "typewriter", storyMode: true, coverStyle: "minimal" },
  },
  {
    value: "asylum-escape",
    label: "Asylum Escape",
    category: "Horror and thriller",
    detail: "9 chapters, 240 guests a page, 22 hard questions, patient-file design.",
    settings: { theme: "horror", mystery: "missing-person", chapters: 9, namesPerPage: 240, questionCount: 22, difficulty: "hard", clueComplexity: "complex", useSurnames: false },
    design: { ...themeHeadings("horror"), bodyFont: "sans", storyMode: false, coverStyle: "modern" },
  },
  {
    value: "safari-adventure",
    label: "Safari Adventure",
    category: "Kids and family",
    detail: "4 chapters, 100 explorers a page, 8 easy questions, bright design.",
    settings: { theme: "kids", mystery: "thief", chapters: 4, namesPerPage: 100, questionCount: 8, difficulty: "beginner", clueComplexity: "direct", useSurnames: false },
    design: { ...themeHeadings("kids"), bodyFont: "sans", storyMode: true, coverStyle: "classic" },
  },
  {
    value: "space-explorers",
    label: "Space Explorers",
    category: "Kids and family",
    detail: "5 chapters, 120 explorers a page, 10 easy questions, bright modern design.",
    settings: { theme: "kids", mystery: "missing-person", chapters: 5, namesPerPage: 120, questionCount: 10, difficulty: "easy", clueComplexity: "direct", useSurnames: false },
    design: { ...themeHeadings("kids"), bodyFont: "sans", storyMode: true, coverStyle: "modern" },
  },
  {
    value: "time-traveler",
    label: "Time Traveler",
    category: "Historical and educational",
    detail: "9 chapters, 220 citizens a page, 18 medium questions, sepia design.",
    settings: { theme: "historical", mystery: "missing-person", chapters: 9, namesPerPage: 220, questionCount: 18, difficulty: "medium", clueComplexity: "moderate", useSurnames: false },
    design: { ...themeHeadings("historical"), bodyFont: "serif", storyMode: true, coverStyle: "classic" },
  },
  {
    value: "mythic-realms",
    label: "Mythic Realms",
    category: "Historical and educational",
    detail: "10 chapters, 260 travelers a page, 22 hard questions, marble and gold design.",
    settings: { theme: "fantasy", mystery: "thief", chapters: 10, namesPerPage: 260, questionCount: 22, difficulty: "hard", clueComplexity: "complex", useSurnames: false },
    design: { ...themeHeadings("fantasy"), accentColor: "#b08d3f", bodyFont: "serif", storyMode: true, coverStyle: "classic", caseFileHeading: "The ancient scroll", cluesHeading: "The myths" },
  },
  {
    value: "master-chef",
    label: "Master Chef",
    category: "Culinary and lifestyle",
    detail: "6 chapters, 150 guests a page, 12 easy questions, menu-card design.",
    settings: { theme: "culinary", mystery: "poisoner", chapters: 6, namesPerPage: 150, questionCount: 12, difficulty: "easy", clueComplexity: "direct", useSurnames: false },
    design: { ...themeHeadings("culinary"), bodyFont: "serif", storyMode: true, coverStyle: "classic" },
  },
  {
    value: "fitness-journey",
    label: "Fitness Journey",
    category: "Culinary and lifestyle",
    detail: "7 chapters, 180 members a page, 14 medium questions, clean minimal design.",
    settings: { theme: "fitness", mystery: "impostor", chapters: 7, namesPerPage: 180, questionCount: 14, difficulty: "medium", clueComplexity: "moderate", useSurnames: false },
    design: { ...themeHeadings("fitness"), bodyFont: "sans", storyMode: false, coverStyle: "minimal" },
  },
  {
    value: "corporate-ladder",
    label: "Corporate Ladder",
    category: "Humor and niche",
    detail: "8 chapters, 200 employees a page, 15 medium questions, memo design.",
    settings: { theme: "corporate", mystery: "saboteur", chapters: 8, namesPerPage: 200, questionCount: 15, difficulty: "medium", clueComplexity: "moderate", useSurnames: false },
    design: { ...themeHeadings("corporate"), bodyFont: "typewriter", storyMode: false, coverStyle: "minimal" },
  },
  {
    value: "wasteland-survivor",
    label: "Wasteland Survivor",
    category: "Humor and niche",
    detail: "11 chapters, 280 survivors a page, 25 hard questions, ration-book design.",
    settings: { theme: "wasteland", mystery: "missing-person", chapters: 11, namesPerPage: 280, questionCount: 25, difficulty: "hard", clueComplexity: "complex", useSurnames: false },
    design: { ...themeHeadings("wasteland"), bodyFont: "typewriter", storyMode: true, coverStyle: "classic" },
  },
];
