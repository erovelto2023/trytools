import { mulberry32 } from "../word-search/generator";
import { clampTileSize, normalizeLetterTilesPhrase } from "./presets";
import type { LetterTilesPuzzle, LetterTilesSpec } from "./types";

function shuffle<T>(items: T[], random: () => number): T[] {
  for (let index = items.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(random() * (index + 1));
    [items[index], items[swap]] = [items[swap], items[index]];
  }
  return items;
}

/** Cuts the phrase into consecutive tiles of `tileSize` characters. */
export function splitIntoTiles(phrase: string, tileSize: number): string[] {
  const size = clampTileSize(tileSize);
  const tiles: string[] = [];
  for (let start = 0; start < phrase.length; start += size) {
    tiles.push(phrase.slice(start, start + size));
  }
  return tiles;
}

/** Deterministic for a given spec and seed. */
export function generateLetterTiles(spec: LetterTilesSpec): LetterTilesPuzzle {
  const phrase = normalizeLetterTilesPhrase(spec.phrase);
  const tileSize = clampTileSize(spec.tileSize);
  const tiles = splitIntoTiles(phrase, tileSize);

  const order = tiles.map((_, index) => index);
  shuffle(order, mulberry32(((spec.seed >>> 0) + 613) >>> 0));

  // A shuffle that leaves the message in order is not a puzzle.
  if (tiles.length > 2 && order.every((value, index) => value === index)) {
    order.push(order.shift() as number);
  }

  return {
    spec: { ...spec, phrase, tileSize },
    phrase,
    tiles,
    order,
  };
}

export function letterTilesFromSnapshot(snapshot: {
  title: string;
  subtitle: string;
  spec: LetterTilesSpec;
}): LetterTilesPuzzle {
  const puzzle = generateLetterTiles(snapshot.spec);
  return { ...puzzle, spec: { ...puzzle.spec, title: snapshot.title, subtitle: snapshot.subtitle } };
}

/** Tiles in the order they print. */
export function scrambledTiles(puzzle: LetterTilesPuzzle): string[] {
  return puzzle.order.map((index) => puzzle.tiles[index]);
}
