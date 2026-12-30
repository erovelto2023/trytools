import { cleanTitle, parseCardLines } from "../sheet";
import type { CardFace, CardSizeId, CardToolConfig } from "../types";

type CardKind = { label: string; eyebrow: string };

const CARD_KINDS: Record<string, CardKind> = {
  invitation: { label: "Wedding invitation", eyebrow: "Wedding Invitation" },
  savedate: { label: "Save the date", eyebrow: "Save the Date" },
};

const SIZES: Record<string, { label: string; size: CardSizeId; note: string }> = {
  "5x7": {
    label: '5" × 7"',
    size: "invite5x7",
    note: "Letter portrait fits one 5 × 7 card per sheet; landscape fits two.",
  },
  "4x6": {
    label: '4" × 6"',
    size: "invite4x6",
    note: "One 4 × 6 card fits on a Letter portrait sheet; switch to landscape in Design to fit two.",
  },
  square: {
    label: '5" × 5" square',
    size: "inviteSquare",
    note: "Letter portrait fits one 5 × 5 card per sheet; A4 paper or landscape fits two.",
  },
};

function monogramFor(names: string) {
  const paired = names
    .split(/\s*(?:&|\+|＋|\band\b)\s*/i)
    .map((part) => part.trim())
    .filter(Boolean);
  if (paired.length >= 2) return `${paired[0][0]} & ${paired[1][0]}`.toUpperCase();
  const words = names.trim().split(/\s+/).filter(Boolean);
  if (words.length >= 2) return `${words[0][0]} & ${words[1][0]}`.toUpperCase();
  return names.trim().slice(0, 2).toUpperCase();
}

export const invitationCard: CardToolConfig = {
  slug: "wedding-invitation-maker",
  tagline: "Print-ready wedding invitations and save-the-date cards in 5 × 7, 4 × 6 and square sizes.",
  instructions:
    "Add the couple's names, the date and the details. Every line is centred and scales to fit, so long names and addresses stay on the card. Pick invitation or save the date, then choose a size. Use the Design tab for the font, colours, border and paper size.",
  fields: [
    {
      key: "option",
      label: "Card size",
      options: [
        { value: "5x7", label: '5" × 7" invitation' },
        { value: "4x6", label: '4" × 6" postcard' },
        { value: "square", label: '5" × 5" square' },
      ],
    },
    {
      key: "choice",
      label: "Card type",
      options: [
        { value: "invitation", label: "Wedding invitation" },
        { value: "savedate", label: "Save the date" },
      ],
    },
    {
      key: "text",
      label: "Date line",
      rows: 3,
      placeholder: "Saturday, June 12, 2027\nat four o'clock in the afternoon",
      hint: "One line per row; printed under the names.",
    },
    {
      key: "lines",
      label: "Details",
      rows: 7,
      placeholder: "The Rosewood Garden\n123 Elm Street, Seattle\nDinner and dancing to follow\nRSVP by May 1, 2027",
      hint: "One per line: venue, address, reception and RSVP. Up to eight lines.",
    },
    {
      key: "number",
      label: "Copies to print",
      min: 1,
      max: 60,
      step: 1,
      hint: "Each copy prints as its own card, so several can fill one sheet.",
    },
    { key: "flag", label: "Add a matching back", hint: "Prints a mirrored back sheet with a monogram, the names and the date." },
  ],
  defaults: {
    title: "Maya & Daniel",
    subtitle: "Together with their families",
    text: ["Saturday, June 12, 2027", "at four o'clock in the afternoon"].join("\n"),
    lines: ["The Rosewood Garden", "123 Elm Street, Seattle", "Dinner and dancing to follow", "RSVP by May 1, 2027"].join("\n"),
    option: "5x7",
    choice: "invitation",
    flag: false,
  },
  examples: [
    {
      label: "Classic 5 × 7 invitation",
      spec: {
        title: "Maya & Daniel",
        subtitle: "Together with their families",
        text: ["Saturday, June 12, 2027", "at four o'clock in the afternoon"].join("\n"),
        lines: ["The Rosewood Garden", "123 Elm Street, Seattle", "Dinner and dancing to follow", "RSVP by May 1, 2027"].join("\n"),
        option: "5x7",
        choice: "invitation",
        flag: false,
      },
    },
    {
      label: "4 × 6 save the date",
      spec: {
        title: "Maya & Daniel",
        subtitle: "We're getting married",
        text: "Saturday, June 12, 2027",
        lines: ["Seattle, Washington", "Formal invitation to follow"].join("\n"),
        option: "4x6",
        choice: "savedate",
        flag: false,
      },
    },
    {
      label: "5 × 5 square invitation",
      spec: {
        title: "Maya & Daniel",
        subtitle: "invite you to celebrate their marriage",
        text: ["Saturday, June 12, 2027", "at half past four"].join("\n"),
        lines: ["The Rosewood Garden", "123 Elm Street, Seattle", "Reception to follow"].join("\n"),
        option: "square",
        choice: "invitation",
        flag: true,
      },
    },
  ],
  size: "invite5x7",
  sizeForOption: { "5x7": "invite5x7", "4x6": "invite4x6", square: "inviteSquare" },
  titleLabel: "Couple's names",
  subtitleLabel: "Opening line",
  deckLabel: "Card",
  hideDeckExtras: true,
  design: {
    border: "double",
    font: "times",
    titleColor: "#8a5a2b",
    gridColor: "#26211d",
    pageNumbers: false,
  },
  build: (spec) => {
    const kind = CARD_KINDS[spec.choice] ?? CARD_KINDS.invitation;
    const sizeInfo = SIZES[spec.option] ?? SIZES["5x7"];
    const names = cleanTitle(spec.title, "Maya & Daniel");
    const opening = spec.subtitle.trim();
    const dateLines = parseCardLines(spec.text, 4);
    const details = parseCardLines(spec.lines, 8);
    const copies = Math.max(1, Math.min(60, Math.round(spec.number || 1)));

    const face: CardFace = {
      style: "invite",
      eyebrow: kind.eyebrow,
      title: names,
      subtitle: opening || undefined,
      headline: dateLines.join("\n"),
      details,
    };
    const back: CardFace = {
      style: "inviteBack",
      eyebrow: kind.eyebrow,
      badge: monogramFor(names),
      title: names,
      headline: dateLines.join("\n"),
    };
    const faces = Array.from({ length: copies }, () => ({ ...face }));
    const backs = spec.flag ? Array.from({ length: copies }, () => ({ ...back })) : undefined;

    return {
      deck: { title: names, subtitle: opening || kind.label, faces, backs },
      stats: [
        { label: "Card type", value: kind.label },
        { label: "Size", value: sizeInfo.label },
        { label: "Copies", value: copies },
      ],
      note: `${sizeInfo.note} Print at 100% scale so the card keeps its exact size.`,
    };
  },
};
