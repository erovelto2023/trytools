import { cleanTitle, parseCardLines, romanNumeral, splitCardLine } from "../sheet";
import type { CardFace, CardToolConfig } from "../types";

const DEFAULT_CARDS = [
  "The Lantern | light, guidance, patience | You already know the next step; the card asks you to trust it. | The map is not the territory. Look again before you move.",
  "The Tide | change, release, timing | Something is leaving. Let it go before it pulls you under. | You are holding on to what has already gone out.",
  "The Anvil | work, discipline, weight | Steady effort is the shortcut here. Keep the promise small and repeat it. | Rest is not a reward you have to earn.",
  "The Mirror | honesty, self-knowledge | Someone is showing you something you already suspected. | You are being hard on yourself and calling it truth.",
  "The Seed | beginnings, patience, hidden work | The roots are growing where nobody can see them yet. | You are waiting for proof instead of watering.",
  "The Gate | choice, thresholds, courage | A door is open; it will not stay open forever. | You are standing in the doorway and calling it a decision.",
  "The Hearth | home, belonging, care | Make the room warm before you invite anyone in. | You are giving everyone else the shelter you need.",
  "The Storm | disruption, clarity, force | The thing that interrupts you is also the thing that clears the air. | Not every strong feeling needs to become an action.",
];

export const tarotCard: CardToolConfig = {
  slug: "tarot-card-maker",
  tagline: "Tall oracle cards with keywords, upright and reversed readings.",
  instructions:
    "Write one card per line as Name | keywords | upright meaning | reversed meaning. Numbering is automatic, and each card gets its own upright and reversed section.",
  fields: [
    {
      key: "lines",
      label: "Cards",
      rows: 10,
      placeholder: "The Lantern | light, guidance, patience | You already know the next step.",
      hint: "Name | keywords | upright | reversed — split each part with a pipe.",
    },
    {
      key: "option",
      label: "Numbering",
      options: [
        { value: "roman", label: "Roman numerals" },
        { value: "arabic", label: "Numbers" },
      ],
    },
    { key: "flag", label: "Print keywords under the name" },
  ],
  defaults: {
    title: "The Quiet Arcana",
    subtitle: "A small oracle deck",
    lines: DEFAULT_CARDS.join("\n"),
    option: "roman",
    flag: true,
  },
  examples: [
    { label: "The Quiet Arcana", spec: { title: "The Quiet Arcana", subtitle: "A small oracle deck", option: "roman", flag: true } },
    {
      label: "Kitchen oracle",
      spec: {
        title: "Kitchen Oracle",
        subtitle: "For everyday cooking",
        option: "arabic",
        flag: true,
        lines: [
          "The Simmer | patience, depth | Leave it alone for a while; it is still becoming. | You are stirring because you are anxious.",
          "The Pinch | balance, small adjustments | A little more of one thing will fix this. | You are correcting something that was already right.",
          "The Shared Table | community, generosity | Feed someone and the problem gets smaller. | You are hosting instead of resting.",
          "The Sharp Knife | clarity, precision | Cut cleanly and do not apologise for the edge. | You are being blunt where you could be kind.",
        ].join("\n"),
      },
    },
    {
      label: "Mixed numbering",
      spec: { title: "The Quiet Arcana", option: "arabic", flag: false },
    },
  ],
  size: "tarot",
  build: (spec) => {
    const rows = parseCardLines(spec.lines).map((line) => splitCardLine(line, 4)).filter((row) => row[0]);
    if (!rows.length) {
      return {
        deck: { title: spec.title, subtitle: spec.subtitle, faces: [] },
        stats: [{ label: "Cards", value: 0 }],
        warning: "Add at least one oracle card.",
      };
    }
    const faces: CardFace[] = rows.map(([name, keywords, upright, reversed], index) => ({
      style: "tarot",
      eyebrow: spec.option === "arabic" ? String(index + 1) : romanNumeral(index + 1),
      title: name,
      subtitle: spec.flag ? keywords : "",
      body: upright,
      sections: [{ title: "Reversed", lines: [reversed] }],
      footerRight: "Oracle",
    }));
    return {
      deck: { title: cleanTitle(spec.title, "Oracle Cards"), subtitle: spec.subtitle, faces },
      stats: [
        { label: "Cards", value: faces.length },
        { label: "Size", value: '2.75" × 4.75"' },
        { label: "Readings", value: faces.length * 2 },
      ],
      note: "Tarot proportions leave a wider margin for shuffling; the backs use the same pattern as other decks.",
    };
  },
};
