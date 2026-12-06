import { memorySymbolArt, memorySymbols } from "../art";
import { cardRandom, cleanTitle, parseCardLines, shuffleCards } from "../sheet";
import type { CardFace, CardToolConfig } from "../types";

export const memoryCard: CardToolConfig = {
  slug: "memory-match-card-maker",
  tagline: "Square matching pairs, duplicated and shuffled, with symbol-only faces.",
  instructions:
    "Choose how many pairs and the deck is built for you: every symbol appears exactly twice, shuffled with your seed. Add your own labels if you want words under the pictures.",
  fields: [
    { key: "number", label: "Pairs", min: 2, max: 12, step: 1, hint: "Each pair makes two cards." },
    {
      key: "lines",
      label: "Custom labels (optional)",
      rows: 8,
      placeholder: "Star\nMoon\nSun",
      hint: "One per pair, in order. Blank names use the symbol names.",
    },
    {
      key: "option",
      label: "Order",
      options: [
        { value: "shuffle", label: "Shuffle the pairs" },
        { value: "ordered", label: "Keep pairs together" },
      ],
    },
    { key: "flag", label: "Print labels under the symbols" },
  ],
  defaults: {
    title: "Memory Match",
    subtitle: "12 pairs, one ink",
    number: 6,
    option: "shuffle",
    flag: true,
    seed: 17,
  },
  examples: [
    { label: "Classic six pairs", spec: { title: "Memory Match", subtitle: "12 pairs, one ink", number: 6, option: "shuffle", flag: true, seed: 17 } },
    {
      label: "Big table set",
      spec: {
        title: "Memory Match",
        subtitle: "For a big table",
        number: 10,
        option: "shuffle",
        flag: true,
        seed: 42,
        lines: ["Star", "Moon", "Sun", "Leaf", "Fish", "Key", "Heart", "Bolt", "Flower", "Mushroom"].join("\n"),
      },
    },
    {
      label: "Picture only",
      spec: { title: "Memory Match", subtitle: "No words", number: 8, option: "ordered", flag: false, seed: 99, lines: "" },
    },
  ],
  size: "square",
  build: (spec) => {
    const pairs = Math.min(12, Math.max(2, Math.round(spec.number || 6)));
    const symbols = memorySymbols(pairs);
    const labels = parseCardLines(spec.lines, 12);
    const cards = symbols.flatMap((symbol, index) => [
      { symbol, label: labels[index] || symbol.charAt(0).toUpperCase() + symbol.slice(1) },
      { symbol, label: labels[index] || symbol.charAt(0).toUpperCase() + symbol.slice(1) },
    ]);
    const shuffled = spec.option === "ordered" ? cards : shuffleCards(cards, cardRandom(spec.seed || 17));
    const faces: CardFace[] = shuffled.map((card) => ({
      style: "memory",
      title: spec.flag ? card.label : "",
      subtitle: card.label,
      symbol: card.symbol,
      art: memorySymbolArt(card.symbol),
    }));
    const backs: CardFace[] = faces.map(() => ({ style: "memoryBack", title: "" }));
    return {
      deck: { title: cleanTitle(spec.title, "Memory Match"), subtitle: spec.subtitle, faces, backs },
      stats: [
        { label: "Pairs", value: pairs },
        { label: "Cards", value: faces.length },
        { label: "Per sheet", value: "12" },
      ],
      note: "Square cards print two across and three down on Letter; the backs are identical, so the mirror does not matter.",
    };
  },
};
