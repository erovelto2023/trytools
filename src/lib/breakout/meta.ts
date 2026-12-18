export type GameMode = "classic" | "endless" | "daily";

export type RunStats = {
  bricksBroken: number;
  powerUpsCaught: number;
  longestRally: number;
  rally: number;
  paddleHits: number;
  ballsLost: number;
  playTime: number;
};

export function emptyStats(): RunStats {
  return {
    bricksBroken: 0,
    powerUpsCaught: 0,
    longestRally: 0,
    rally: 0,
    paddleHits: 0,
    ballsLost: 0,
    playTime: 0,
  };
}

/** Local date as YYYY-MM-DD. */
export function todayString(now = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/** Turns a date into the board number for the daily puzzle. */
export function dailySeed(date: string): number {
  let hash = 2166136261;
  for (let i = 0; i < date.length; i++) {
    hash ^= date.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0) || 1;
}

/** Share of paddle saves out of all saves and lost balls, as a percent. */
export function accuracyPercent(stats: RunStats): number {
  const total = stats.paddleHits + stats.ballsLost;
  if (total === 0) return 0;
  return Math.round((stats.paddleHits / total) * 100);
}

export function formatDuration(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(total / 60);
  const rest = total % 60;
  return `${minutes}:${String(rest).padStart(2, "0")}`;
}

/** Builds a link that opens the same board again. */
export function boardLink(baseUrl: string, seed: number, level: number, mode: GameMode): string {
  const url = new URL(baseUrl);
  url.search = "";
  url.hash = "";
  url.searchParams.set("seed", String(seed >>> 0));
  url.searchParams.set("level", String(Math.max(1, Math.floor(level))));
  if (mode === "endless") url.searchParams.set("mode", "endless");
  return url.toString();
}

export function shareResultText(input: {
  mode: GameMode;
  dailyDate: string | null;
  score: number;
  level: number;
  stats: RunStats;
  url: string;
}): string {
  const title =
    input.mode === "daily" && input.dailyDate
      ? `Prism Breakout Daily ${input.dailyDate}`
      : input.mode === "endless"
        ? "Prism Breakout Endless"
        : "Prism Breakout";
  return `${title}: ${input.score} points, level ${input.level}. Bricks ${input.stats.bricksBroken}, power-ups ${input.stats.powerUpsCaught}, longest rally ${input.stats.longestRally}, save rate ${accuracyPercent(input.stats)}%. Can you beat me? ${input.url}`;
}
