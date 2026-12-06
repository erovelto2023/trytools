import { creatureEmblem } from "../art";
import { cardNumber, cleanTitle, parseCardLines, splitCardLine } from "../sheet";
import type { CardFace, CardToolConfig } from "../types";

const ELEMENTS = [
  { value: "ember", label: "Ember" },
  { value: "tide", label: "Tide" },
  { value: "grove", label: "Grove" },
  { value: "stone", label: "Stone" },
  { value: "storm", label: "Storm" },
];

const ELEMENT_LABEL: Record<string, string> = {
  ember: "Ember",
  tide: "Tide",
  grove: "Grove",
  stone: "Stone",
  storm: "Storm",
};

function rarityFor(total: number) {
  if (total >= 13) return "Mythic";
  if (total >= 10) return "Rare";
  if (total >= 7) return "Uncommon";
  return "Common";
}

export const creatureCard: CardToolConfig = {
  slug: "creature-card-maker",
  tagline: "Stat-line creature cards with art, cost, attack and health.",
  instructions:
    "Write one creature per line as Name | Attack | Health | Ability. Leave the numbers blank to use 2 / 2. Set an element, then print a whole set with matching frames.",
  fields: [
    {
      key: "lines",
      label: "Creatures",
      rows: 9,
      placeholder: "Emberling | 2 | 3 | When Emberling arrives, deal 1 damage to any creature.",
      hint: "One per line: Name | Attack | Health | Ability.",
    },
    { key: "text", label: "Fallback ability", placeholder: "Rush: this creature can attack the turn it arrives.", hint: "Used when a line leaves the ability blank." },
    { key: "option", label: "Element", options: ELEMENTS },
    { key: "number", label: "Copies of each creature", min: 1, max: 4, step: 1 },
    { key: "flag", label: "Print a cost gem", hint: "Cost is worked out from attack and health." },
  ],
  defaults: {
    title: "Emberwood Beasts",
    subtitle: "Starter set",
    lines: [
      "Emberling | 2 | 3 | When Emberling arrives, deal 1 damage to any creature.",
      "Mossback | 1 | 5 | Mossback cannot be moved by opponent effects.",
      "Tideturner | 3 | 2 | Tap Tideturner: return a cost-2 creature to its owner's hand.",
      "Gale Wisp | 1 | 2 | Gale Wisp may attack from the back row.",
      "Stone Sentinel | 4 | 4 | Sentinel blocks two attackers each turn.",
      "Night Prowler | 3 | 3 | Prowler cannot be blocked while it is your only creature.",
      "Glasswing | 2 | 2 | When Glasswing is defeated, draw one card.",
      "Cinder Hound | 3 | 1 | Cinder Hound gains +1 attack for each Ember you control.",
    ].join("\n"),
    text: "Rush: this creature can attack the turn it arrives.",
    option: "ember",
    number: 1,
    flag: true,
  },
  examples: [
    {
      label: "Emberwood starter set",
      spec: {
        title: "Emberwood Beasts",
        subtitle: "Starter set",
        option: "ember",
        number: 1,
      },
    },
    {
      label: "Tidepool guardians",
      spec: {
        title: "Tidepool Guardians",
        subtitle: "Control deck",
        option: "tide",
        lines: [
          "Reef Warden | 1 | 6 | Warden can block creatures with flight.",
          "Brinecaller | 2 | 3 | Arrives: give a creature -1 attack until your next turn.",
          "Drift Jelly | 0 | 4 | When Drift Jelly is defeated, gain 2 life.",
          "Coral Knight | 4 | 3 | Coral Knight has +2 health while you control a Tide creature.",
          "Undertow | 2 | 2 | Undertow may swap places with a creature you control.",
        ].join("\n"),
      },
    },
    {
      label: "Storm peak",
      spec: {
        title: "Storm Peak",
        subtitle: "Aggro deck",
        option: "storm",
        number: 2,
        lines: [
          "Squall Chick | 1 | 1 | Squall Chick gains +1 attack for each other Storm creature.",
          "Thunder Ram | 3 | 3 | Arrives: deal 1 damage to all creatures in the front row.",
          "Static Mage | 2 | 4 | Tap: deal 1 damage to any creature.",
          "Cloud Serpent | 5 | 5 | Cloud Serpent costs 1 less for each Storm creature you control.",
        ].join("\n"),
      },
    },
  ],
  size: "poker",
  build: (spec) => {
    const copies = Math.min(4, Math.max(1, Math.round(spec.number || 1)));
    const element = ELEMENT_LABEL[spec.option] ?? "Ember";
    const rows = parseCardLines(spec.lines).map((line) => splitCardLine(line, 4)).filter((row) => row[0]);
    if (!rows.length) {
      return {
        deck: { title: spec.title, subtitle: spec.subtitle, faces: [] },
        stats: [{ label: "Cards", value: 0 }],
        warning: "Add at least one creature to build the deck.",
      };
    }
    const faces: CardFace[] = [];
    rows.forEach(([name, attack, health, ability], index) => {
      const atk = Number.parseInt(attack, 10);
      const hp = Number.parseInt(health, 10);
      const safeAttack = Number.isFinite(atk) ? Math.max(0, Math.min(20, atk)) : 2;
      const safeHealth = Number.isFinite(hp) ? Math.max(1, Math.min(20, hp)) : 2;
      const total = safeAttack + safeHealth;
      const stats = [{ label: "Attack", value: String(safeAttack) }, { label: "Health", value: String(safeHealth) }];
      if (spec.flag) stats.unshift({ label: "Cost", value: String(Math.max(1, Math.ceil(total / 5))) });
      for (let copy = 0; copy < copies; copy += 1) {
        faces.push({
          style: "stat",
          eyebrow: element,
          title: name,
          subtitle: "Creature",
          body: ability || spec.text,
          badge: rarityFor(total),
          stats,
          footerLeft: `No. ${cardNumber(index, rows.length)}`,
          footerRight: rarityFor(total),
          number: cardNumber(index, rows.length),
        });
      }
    });
    return {
      deck: { title: cleanTitle(spec.title, "Creature Cards"), subtitle: spec.subtitle, faces },
      stats: [
        { label: "Creatures", value: rows.length },
        { label: "Cards", value: faces.length },
        { label: "Element", value: element },
      ],
      warning: spec.flag ? undefined : "Cost gems are off.",
      note: "Print a playset by raising copies, or leave it at one for a booster-style set.",
    };
  },
};
