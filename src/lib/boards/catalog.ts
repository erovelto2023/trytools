import type { Tool } from "../tools";
import { boardGroupFor } from "../boardGroups";

export type BoardCatalogEntry = Tool & { boardSlug: string };

const entry = (boardSlug: string, name: string, description: string, about: string, icon: string, keywords: string[]): BoardCatalogEntry => ({
  slug: boardSlug,
  headerImage: `/headers/${boardSlug}.svg`,
  boardSlug,
  name,
  description,
  about,
  category: "Boards",
  boardGroup: boardGroupFor(boardSlug),
  icon,
  keywords,
});

/** Metadata for the game-board family, spread into the tools catalogue. */
export const BOARD_TOOLS: BoardCatalogEntry[] = [
  entry(
    "bingo-board-maker",
    "Bingo Board Maker",
    "Generate shuffled bingo cards from your own words or classic 1–75 numbers.",
    "Turn a list of words into a table full of bingo cards, each shuffled separately so no two players share a board. Choose a 3×3, 4×4 or 5×5 grid, use the free centre square, or switch to classic 1–75 numbers. Every card prints with a B-I-N-G-O header and strong cell borders, and up to eight cards come out on standard sheets with the rules line you write. Everything is generated in your browser — nothing is uploaded.",
    "Grid3x3",
    ["bingo", "bingo cards", "bingo maker", "printable bingo", "classroom bingo", "party game", "number bingo"]
  ),
  entry(
    "classic-board-maker",
    "Classic Board Maker",
    "Print tic-tac-toe, five-by-five strategy grids and full chessboards.",
    "A clean, oversized board for the games everyone knows. Pick tic-tac-toe with its guide marks, a five-by-five strategy grid, or a full eight-by-eight chessboard with optional alternating dark squares. Choose whether to shade squares, add a rules line, and set the title. The board fills the page, so it is comfortable for children and for pen-and-paper play. Everything is generated in your browser — nothing is uploaded.",
    "Grid2x2",
    ["tic tac toe", "chessboard", "checkers board", "printable game board", "blank board", "strategy grid", "classic games"]
  ),
  entry(
    "snakes-ladders-board-maker",
    "Snakes & Ladders Board Maker",
    "Build a numbered snakes-and-ladders board with custom ladders and snakes.",
    "Choose a board from 6×6 to 12×12, then list every jump as “from | to”. A higher number draws a ladder, a lower number draws a snake, and both are laid over a numbered serpentine grid with a marked start and finish. The default board is the classic 100 squares; shorten it for younger players or design a themed board of your own. Counts of ladders and snakes print under the board. Everything is generated in your browser — nothing is uploaded.",
    "ArrowUpDown",
    ["snakes and ladders", "snakes ladders board", "printable board game", "counting game", "family game", "kids board game", "ladders"]
  ),
  entry(
    "race-track-board-maker",
    "Race Track Board Maker",
    "Lay out a winding race track with numbered spaces and event squares.",
    "Set the number of spaces and the track snakes across the page, with arrows connecting every square. Add special spaces as “space | event” — shortcuts, flat tyres, turbo boosts, water stops — and they print inside the track with a highlighted border. Start and finish are marked, numbers are optional, and a loop option closes the circuit back to the start. Perfect for classroom rewards, party races and simple roll-and-move games. Everything is generated in your browser — nothing is uploaded.",
    "Blocks",
    ["race track", "board game path", "roll and move", "race board", "printable game", "event squares", "family race"]
  ),
  entry(
    "hex-map-board-maker",
    "Hex Map Board Maker",
    "Create a hex-grid strategy map with terrain tiles and resources.",
    "Set the map radius from two to five rings and every tile is drawn as a clean hex. Name territories as “place | resource”, or let the map fill itself from a frontier, island or desert palette. Resource totals are counted under the map so players can plan collecting and trading rules. Coordinates can be printed on each tile for a more tactical game. Everything is generated in your browser — nothing is uploaded.",
    "Shapes",
    ["hex map", "hex grid", "strategy board", "territory map", "resource game", "printable map", "tabletop strategy"]
  ),
  entry(
    "adventure-map-board-maker",
    "Adventure Map Board Maker",
    "Map a route of locations, clues and missions with connected stops.",
    "List each location as “place | clue”. The board turns them into numbered stops along a dashed route, with a start, a finish and a clue printed under every stop. Choose a one-way journey or a circular route for party trails and replayable games. Use it for treasure hunts, spy trails, classroom missions or story games — the clues stay with the board. Everything is generated in your browser — nothing is uploaded.",
    "Search",
    ["adventure map", "treasure hunt", "clue board", "story map", "party trail", "mission board", "printable adventure"]
  ),
  entry(
    "trivia-board-maker",
    "Trivia Board Maker",
    "Print a category-and-points quiz board for quiz night or the classroom.",
    "Six categories become six columns; five questions per category become increasing point values. Choose 1–5, 10–50 or the classic 100–500 scale, and add a final-challenge row where teams can wager their points. The board prints landscape so the whole quiz table fits on one page, with your own rules line across the top. Everything is generated in your browser — nothing is uploaded.",
    "Table",
    ["trivia board", "quiz board", "quiz night", "trivia maker", "family quiz", "classroom quiz", "printable quiz"]
  ),
  entry(
    "habit-tracker-board-maker",
    "Habit Tracker Board Maker",
    "Print a day-by-day challenge board with milestones and rewards.",
    "Choose 7 to 31 days and every day gets a numbered circle or square to mark. Add milestones as “day | reward” and those days become stars with a reward legend underneath, so a habit tracker looks like a game board rather than a spreadsheet. The goal line prints above the tracker, and the layout fits a month on one page. Everything is generated in your browser — nothing is uploaded.",
    "ListOrdered",
    ["habit tracker", "challenge board", "30 day challenge", "goal tracker", "printable tracker", "habit board", "milestones"]
  ),
];
