/**
 * The page plan for a maze book. This part has no canvas code, so a plan can be
 * made and checked without a browser.
 */

import {
  MAZE_DIFFICULTIES,
  generateMaze,
  mazeDifficulty,
  type Maze,
  type MazeDifficulty,
  type MazeKind,
  type MazeDifficultyInfo,
} from "./generate";
import type { MazeFill, MazePaper, MazeTexture } from "./render";

export type BookAnswerLayout = 1 | 2 | 4;

export type BookSettings = {
  title: string;
  author: string;
  /** How many mazes the book holds. */
  count: number;
  startDifficulty: MazeDifficulty;
  endDifficulty: MazeDifficulty;
  /** The styles to mix, in order. At least one. */
  kinds: MazeKind[];
  /** Used when the shape style is in the mix. */
  shapeId: string;
  paper: MazePaper;
  /** The grid of the square mazes. */
  fill: MazeFill;
  /** The wall material. */
  texture: MazeTexture;
  /** Print a short line under each maze. */
  captions: boolean;
  /** Put a blank page before each maze, so a pen cannot bleed through. */
  leftPages: boolean;
  answers: boolean;
  answersPerPage: BookAnswerLayout;
  seed: number;
};

export type BookMazePlan = {
  maze: Maze;
  difficulty: MazeDifficulty;
  difficultyLabel: string;
  style: MazeKind;
  styleLabel: string;
  caption: string;
};

export type BookPage = {
  type: "title" | "blank" | "maze" | "answers";
  label: string;
  /** The maze index, from 0. Only for maze and answer pages. */
  index?: number;
  /** The mazes on this answer page. */
  entries?: { maze: Maze; label: string }[];
};

export type BookPlan = {
  pages: BookPage[];
  mazes: BookMazePlan[];
  totalPages: number;
};

export const BOOK_COUNTS = [8, 12, 16, 20, 24, 30];

export const BOOK_PAPER_VALUES: MazePaper[] = ["letter", "square", "6x9"];

export const STYLE_LABELS: Record<MazeKind, string> = {
  square: "Square",
  round: "Round",
  hex: "Hex",
  pipe: "Pipe",
  shape: "Shape",
};

function difficultyStep(start: MazeDifficulty, end: MazeDifficulty, index: number, count: number) {
  const from = MAZE_DIFFICULTIES.findIndex((item) => item.value === start);
  const to = MAZE_DIFFICULTIES.findIndex((item) => item.value === end);
  const share = count <= 1 ? 0 : index / (count - 1);
  const at = Math.round(from + (to - from) * share);
  return MAZE_DIFFICULTIES[Math.max(0, Math.min(MAZE_DIFFICULTIES.length - 1, at))]!;
}

export function planBook(settings: BookSettings): BookPlan {
  const kinds = settings.kinds.length > 0 ? settings.kinds : (["square"] as MazeKind[]);
  const count = Math.max(1, Math.round(settings.count));
  const mazes: BookMazePlan[] = [];

  for (let index = 0; index < count; index += 1) {
    const info: MazeDifficultyInfo = difficultyStep(
      settings.startDifficulty,
      settings.endDifficulty,
      index,
      count
    );
    const style = kinds[index % kinds.length]!;
    const maze = generateMaze(style, info.value, settings.seed + index * 977, {
      id: settings.shapeId,
      label: "Shape",
    });
    mazes.push({
      maze,
      difficulty: info.value,
      difficultyLabel: info.label,
      style,
      styleLabel: STYLE_LABELS[style],
      caption: settings.captions ? `${info.label} · ${STYLE_LABELS[style]}` : "",
    });
  }

  const pages: BookPage[] = [{ type: "title", label: "Title page" }];
  mazes.forEach((_, index) => {
    if (settings.leftPages) pages.push({ type: "blank", label: `Left page ${index + 1}` });
    const maze = mazes[index]!;
    pages.push({
      type: "maze",
      label: `Maze ${index + 1} — ${maze.difficultyLabel} · ${maze.styleLabel}`,
      index,
    });
  });

  if (settings.answers) {
    const perPage = settings.answersPerPage;
    const answerPages = Math.ceil(count / perPage);
    for (let page = 0; page < answerPages; page += 1) {
      const from = page * perPage;
      const to = Math.min(count, from + perPage);
      pages.push({
        type: "answers",
        label:
          perPage === 1
            ? `Answer: maze ${from + 1}`
            : `Answers ${from + 1}–${to}`,
        entries: mazes.slice(from, to).map((item, offset) => ({
          maze: item.maze,
          label: `Maze ${from + offset + 1}`,
        })),
      });
    }
  }

  if (pages.length % 2 !== 0) pages.push({ type: "blank", label: "Blank page" });

  return { pages, mazes, totalPages: pages.length };
}

export function bookDifficultySummary(settings: BookSettings): string {
  const from = mazeDifficulty(settings.startDifficulty).label;
  const to = mazeDifficulty(settings.endDifficulty).label;
  return from === to ? from : `${from} to ${to}`;
}
