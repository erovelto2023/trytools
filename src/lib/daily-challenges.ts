import { dailyDealNumber } from "./daily.ts";
import { dayNumber, utcDayKey } from "./daily-date.ts";

export type DailyChallenge = {
  id: string;
  /** The game name, shown as the big title on the card. */
  game: string;
  blurb: string;
  /** How the daily works, in a few words on the card. */
  rule: string;
  href: string;
  /** The cover picture for the game, under /public/images/daily. */
  image: string;
};

/**
 * Every game with a daily challenge. The order turns by one card each Eastern day,
 * so every game lands at the front of the carousel over time.
 * The FreeCell link carries today's shared deal number, and every other link
 * opens its game with ?mode=daily so today's challenge starts at once.
 */
export function dailyChallenges(day: string = utcDayKey()): DailyChallenge[] {
  const deal = dailyDealNumber(day);

  const list: DailyChallenge[] = [
    {
      id: "word-guess",
      game: "Daily Word Guess",
      blurb:
        "Everyone gets the same hidden word. Fewer tries breaks a tie on the board.",
      rule: "One try a day",
      href: "/word-guess/play/daily",
      image: "/images/daily/word-guess.webp",
    },
    {
      id: "dice-bingo",
      game: "Dice Bingo",
      blurb:
        "One game against Nadia Vale with the same cards and dice for all players. Win 3 days in a row for +1 bonus win.",
      rule: "One try a day",
      href: "/tools/dice-bingo?mode=daily",
      image: "/images/daily/dice-bingo.webp",
    },
    {
      id: "freecell",
      game: "FreeCell",
      blurb: `Today's deal is ${deal}. The same 52 cards for every player, and a faster win with fewer moves ranks higher.`,
      rule: "First finished round counts",
      href: `/tools/freecell?deal=${deal}`,
      image: "/images/daily/freecell.webp",
    },
    {
      id: "maze-runner-x",
      game: "Maze Runner X",
      blurb: "Every pilot gets the same maze today. Escape fast for the daily board.",
      rule: "Best score today",
      href: "/tools/maze-runner-x?mode=daily",
      image: "/images/daily/maze-runner-x.webp",
    },
    {
      id: "space-defender",
      game: "Space Defender",
      blurb:
        "The same seeded battle for every pilot today: six waves and a boss.",
      rule: "Best score today",
      href: "/tools/space-defender?mode=daily",
      image: "/images/daily/space-defender.webp",
    },
    {
      id: "neon-shift",
      game: "Neon Shift",
      blurb:
        "One shared seeded maze each day. Clear it for a place on the daily board.",
      rule: "Best score today",
      href: "/tools/neon-shift?mode=daily",
      image: "/images/daily/neon-shift.webp",
    },
    {
      id: "fluxball",
      game: "Fluxball 2030",
      blurb: "One shared event and rule change for every player on the date.",
      rule: "Best score today",
      href: "/tools/fluxball?mode=daily",
      image: "/images/daily/fluxball.webp",
    },
    {
      id: "breakout",
      game: "Breakout",
      blurb: "The same bricks for everyone today. Clear the board for a high score.",
      rule: "Best score today",
      href: "/tools/breakout?mode=daily",
      image: "/images/daily/breakout.webp",
    },
    {
      id: "crystal-crush",
      game: "Crystal Crush 2030",
      blurb:
        "One shared puzzle for the date. Beat your best score and keep your daily streak.",
      rule: "Best score today",
      href: "/tools/crystal-crush?mode=daily",
      image: "/images/daily/crystal-crush.webp",
    },
    {
      id: "skyhopper",
      game: "Skyhopper 2030",
      blurb:
        "One level a day. Your best run today becomes a see-through ghost that races you.",
      rule: "Best time today",
      href: "/tools/skyhopper?mode=daily",
      image: "/images/daily/skyhopper.webp",
    },
  ];

  const offset = ((dayNumber(day) % list.length) + list.length) % list.length;
  return [...list.slice(offset), ...list.slice(0, offset)];
}
