export type Mark = "correct" | "present" | "absent";

export type GuessRow = {
  guess: string;
  marks: Mark[];
};

export type GameStatus = "playing" | "won" | "lost";

export type WordList = {
  id: string;
  title: string;
  description: string;
  words: string[];
  createdAt: number;
  updatedAt: number;
  builtin?: boolean;
  archived?: boolean;
};

export type DailyResponse = {
  date: string;
  maxAttempts: number;
  status: GameStatus;
  rows: GuessRow[];
  answer?: string;
};
