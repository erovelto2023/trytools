import type { BoardSpec, BoardToolConfig } from "../types";
import { bingoBoard } from "./bingo";
import { classicBoard } from "./classic";
import { snakesBoard } from "./snakes";
import { raceBoard } from "./race";
import { hexBoard } from "./hex";
import { adventureBoard } from "./adventure";
import { triviaBoard } from "./trivia";
import { habitBoard } from "./habit";

export const BOARD_TOOL_CONFIGS: BoardToolConfig[] = [bingoBoard, classicBoard, snakesBoard, raceBoard, hexBoard, adventureBoard, triviaBoard, habitBoard];

const BY_SLUG = new Map(BOARD_TOOL_CONFIGS.map((config) => [config.slug, config]));

export function configForBoard(slug: string): BoardToolConfig | undefined {
  return BY_SLUG.get(slug);
}

/** A complete starting spec for a board tool, including its example defaults. */
export function defaultBoardSpec(config: BoardToolConfig): BoardSpec {
  const optionField = config.fields.find((field) => field.key === "option");
  return {
    title: "",
    subtitle: "",
    lines: "",
    text: "",
    number: 10,
    option: optionField && "options" in optionField ? optionField.options[0]?.value ?? "" : "",
    flag: true,
    seed: 20261206,
    ...config.defaults,
  };
}
