import { dailyDealNumber } from "./daily";
import { utcDateKey } from "./word-guess/date";

export type DailyChallengeIcon =
  | "word"
  | "dice"
  | "cards"
  | "maze"
  | "space"
  | "neon"
  | "pinball"
  | "bricks"
  | "gem"
  | "sky";

export type DailyChallenge = {
  id: string;
  game: string;
  name: string;
  blurb: string;
  href: string;
  icon: DailyChallengeIcon;
};

/**
 * Every game with a daily challenge, in the order shown on the home page.
 * The FreeCell link carries today's shared deal number, and every other link
 * opens its game with ?mode=daily so today's challenge starts at once.
 */
export function dailyChallenges(day: string = utcDateKey()): DailyChallenge[] {
  const deal = dailyDealNumber(day);

  return [
    {
      id: "word-guess",
      game: "Daily Word Guess",
      name: "Five letters, six tries",
      blurb:
        "Everyone gets the same hidden word. Fewer tries breaks a tie on the board.",
      href: "/word-guess/play/daily",
      icon: "word",
    },
    {
      id: "dice-bingo",
      game: "Dice Bingo",
      name: "Daily challenge",
      blurb:
        "One game against Nadia Vale with the same cards and dice for all players. Win 3 days in a row for +1 bonus win.",
      href: "/tools/dice-bingo?mode=daily",
      icon: "dice",
    },
    {
      id: "freecell",
      game: "FreeCell",
      name: `Daily deal ${deal}`,
      blurb:
        "The same 52 cards for every player. A faster win with fewer moves ranks higher.",
      href: `/tools/freecell?deal=${deal}`,
      icon: "cards",
    },
    {
      id: "maze-runner-x",
      game: "Maze Runner X",
      name: "Daily Maze",
      blurb: "Every pilot gets the same maze today. Escape fast for the daily board.",
      href: "/tools/maze-runner-x?mode=daily",
      icon: "maze",
    },
    {
      id: "space-defender",
      game: "Space Defender",
      name: "Daily Galactic Challenge",
      blurb:
        "The same seeded battle for every pilot today: six waves and a boss.",
      href: "/tools/space-defender?mode=daily",
      icon: "space",
    },
    {
      id: "neon-shift",
      game: "Neon Shift",
      name: "Daily Protocol",
      blurb:
        "One shared seeded maze each day. Clear it for a place on the daily board.",
      href: "/tools/neon-shift?mode=daily",
      icon: "neon",
    },
    {
      id: "fluxball",
      game: "Fluxball 2030",
      name: "Daily Challenge",
      blurb: "One shared event and rule change for every player on the date.",
      href: "/tools/fluxball?mode=daily",
      icon: "pinball",
    },
    {
      id: "breakout",
      game: "Breakout",
      name: "Daily board",
      blurb: "The same bricks for everyone today. Clear the board for a high score.",
      href: "/tools/breakout?mode=daily",
      icon: "bricks",
    },
    {
      id: "crystal-crush",
      game: "Crystal Crush 2030",
      name: "Daily Challenge",
      blurb:
        "One shared puzzle for the date. Beat your best score and keep your daily streak.",
      href: "/tools/crystal-crush?mode=daily",
      icon: "gem",
    },
    {
      id: "skyhopper",
      game: "Skyhopper 2030",
      name: "Daily Challenge",
      blurb:
        "One level a day. Your best run today becomes a see-through ghost that races you.",
      href: "/tools/skyhopper?mode=daily",
      icon: "sky",
    },
  ];
}
