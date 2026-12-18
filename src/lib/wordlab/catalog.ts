import type { Tool } from "../tools";
import { puzzleGroupFor } from "../puzzleGroups";

export type LabCatalogEntry = Tool & { labSlug: string };

const entry = (
  labSlug: string,
  name: string,
  description: string,
  about: string,
  icon: string,
  keywords: string[],
  /** Use when the page address differs from the lab name. */
  slug?: string
): LabCatalogEntry => {
  const pageSlug = slug ?? `${labSlug}-maker`;
  return {
    slug: pageSlug,
    headerImage: `/headers/${pageSlug}.svg`,
    labSlug,
    name,
    description,
    about,
    category: "Puzzles",
    puzzleGroup: puzzleGroupFor(labSlug),
    icon,
    keywords,
  };
};

/** Metadata for the Word Lab family, spread into the tools catalogue. */
export const WORD_LAB_TOOLS: LabCatalogEntry[] = [
  entry(
    "word-scramble",
    "Word Scramble Maker",
    "Scramble the letters of your words and print a solve-the-word worksheet.",
    "Type a word list and every word is scrambled into a fresh jumble, with a numbered answer line beside it. The answer key prints every word in full. Choose how many words appear and whether a word bank is shown, then print on eight page sizes with borders, palettes, fonts, header art, watermarks and background images. Everything is generated in your browser — nothing is uploaded.",
    "Shuffle",
    ["word scramble", "scrambled words", "word jumble", "unscramble", "vocabulary worksheet", "printable word puzzle", "answer key"]
  ),
  entry(
    "anagram",
    "Anagram Maker",
    "Turn words and phrases into anagram puzzles with an answer key.",
    "Each word or short phrase is broken into its letters, shuffled into a fresh anagram, and printed with a numbered answer line. Add a word bank, choose how many puzzles to include, and print a solution page with every answer. Eight page sizes come with the full design suite: borders, palettes, fonts, header art, watermarks and background images. Everything is generated in your browser — nothing is uploaded.",
    "Repeat",
    ["anagram", "anagram maker", "anagram puzzle", "jumbled letters", "word puzzle", "printable worksheet", "answer key"]
  ),
  entry(
    "word-ladder",
    "Word Ladder Maker",
    "Build a ladder of words that change one letter at a time.",
    "Enter a ladder of words where each rung differs from the one above by a single letter. The puzzle prints the first and last words and leaves the middle rungs blank for solvers to work out, with a clue line for each step. The answer key prints the whole ladder. Eight page sizes come with borders, palettes, fonts, header art, watermarks and background images. Everything is generated in your browser — nothing is uploaded.",
    "ArrowUpDown",
    ["word ladder", "word ladder maker", "ladder puzzle", "change one letter", "word puzzle", "printable worksheet", "answer key"]
  ),
  entry(
    "hidden-message-search",
    "Hidden Message Word Search Maker",
    "Hide a secret message in the leftover letters of a word search.",
    "Your words are placed across, down and diagonally in a letter grid, and the letters that are left over spell a secret message. Solvers find the words, then read the unused letters in order to reveal the message. The answer key highlights every word and prints the hidden message. Eight page sizes come with borders, palettes, fonts, header art, watermarks and background images. Everything is generated in your browser — nothing is uploaded.",
    "Search",
    ["hidden message", "word search", "word search maker", "secret message", "leftover letters", "printable puzzle", "answer key"]
  ),
  entry(
    "acrostic",
    "Acrostic Maker",
    "Print acrostic puzzles where answer clues build a vertical word.",
    "Enter answer-and-clue pairs, one per line. The puzzle prints numbered clues with an answer blank for each, and the first letters of the answers spell the vertical acrostic word. The answer key fills in every answer and shows the acrostic. Eight page sizes come with borders, palettes, fonts, header art, watermarks and background images. Everything is generated in your browser — nothing is uploaded.",
    "AlignLeft",
    ["acrostic", "acrostic puzzle", "acrostic maker", "clue puzzle", "vertical word", "printable worksheet", "answer key"]
  ),
  entry(
    "word-fill-in",
    "Word Fill-In Maker",
    "Build a crossword-style fill-in grid with a word bank and no clues.",
    "Your words are arranged into an interlocking crossword grid, but the clues are replaced with a word bank — solvers work out where each word belongs. The answer key prints the completed grid. Eight page sizes come with borders, palettes, fonts, header art, watermarks and background images. Everything is generated in your browser — nothing is uploaded.",
    "Table",
    ["word fill in", "fill in puzzle", "word fill in maker", "word bank puzzle", "crossword", "printable puzzle", "answer key"]
  ),
  entry(
    "missing-letter",
    "Missing Letter Maker",
    "Remove letters from words and print a fill-in-the-blanks worksheet.",
    "Each word loses some of its letters and prints with blanks in their place. Choose how many letters to remove, whether to take vowels or random letters, and whether a word bank is shown. The answer key prints the complete words. Eight page sizes come with borders, palettes, fonts, header art, watermarks and background images. Everything is generated in your browser — nothing is uploaded.",
    "Pilcrow",
    ["missing letter", "missing letters", "fill in the blanks", "spelling worksheet", "word puzzle", "printable worksheet", "answer key"]
  ),
  entry(
    "word-sudoku",
    "Word Sudoku Maker",
    "Build a 9×9 word sudoku grid using the letters of a keyword.",
    "Nine letters from a keyword replace the digits 1–9 in a standard sudoku grid. Choose how many starting letters to show and print a 9×9 puzzle that follows normal sudoku rules. The answer key prints the completed grid. Eight page sizes come with borders, palettes, fonts, header art, watermarks and background images. Everything is generated in your browser — nothing is uploaded.",
    "Grid3x3",
    ["word sudoku", "word sudoku maker", "letter sudoku", "sudoku puzzle", "logic puzzle", "printable puzzle", "answer key"]
  ),
  entry(
    "codeword",
    "Codeword Maker",
    "Turn a crossword grid into a number-to-letter codeword puzzle.",
    "Your words are arranged into a crossword grid, then every letter is replaced by a number. A few letters are given away and a number key prints underneath, so solvers can break the code and fill the grid. The answer key prints the completed grid and the full key. Eight page sizes come with borders, palettes, fonts, header art, watermarks and background images. Everything is generated in your browser — nothing is uploaded.",
    "KeyRound",
    ["codeword", "codeword puzzle", "codeword maker", "number code", "cipher crossword", "printable puzzle", "answer key"]
  ),
  entry(
    "double-definition",
    "Double Definition Maker",
    "Print words with two definitions and a blank for the answer.",
    "Enter a word with two different definitions, one per line. The puzzle prints both definitions with a numbered answer blank, so solvers have to find the single word that fits both meanings. The answer key prints every word. Eight page sizes come with borders, palettes, fonts, header art, watermarks and background images. Everything is generated in your browser — nothing is uploaded.",
    "Quote",
    ["double definition", "double definition puzzle", "two meanings", "word puzzle", "vocabulary worksheet", "printable puzzle", "answer key"]
  ),
  entry(
    "synonym-antonym",
    "Synonym and Antonym Maker",
    "Give a word and ask for a synonym and an antonym.",
    "Enter a word with its synonym and antonym, one per line. The puzzle prints the word with two ruled answer spaces; the answer key prints the matching synonym and antonym. Eight page sizes come with borders, palettes, fonts, header art, watermarks and background images. Everything is generated in your browser — nothing is uploaded.",
    "ArrowLeftRight",
    ["synonym", "antonym", "synonyms and antonyms", "vocabulary worksheet", "word relationships", "printable worksheet", "answer key"]
  ),
  entry(
    "compound-word",
    "Compound Word Maker",
    "Show the first half of a compound word and ask for the whole word.",
    "Enter compound words and each one is split into its two parts. The puzzle prints the first part with a blank for the rest; the answer key prints every complete compound word. Eight page sizes come with borders, palettes, fonts, header art, watermarks and background images. Everything is generated in your browser — nothing is uploaded.",
    "Merge",
    ["compound word", "compound words", "compound word puzzle", "word parts", "vocabulary worksheet", "printable worksheet", "answer key"]
  ),
  entry(
    "hangman",
    "Hangman Maker",
    "Print hangman-style word puzzles with blank dashes and hints.",
    "Each word or phrase prints as a row of blank dashes with an optional hint underneath. Solvers guess letters to reveal the answer, and the answer key prints every word. Eight page sizes come with borders, palettes, fonts, header art, watermarks and background images. Everything is generated in your browser — nothing is uploaded.",
    "Brain",
    ["hangman", "hangman maker", "hangman puzzle", "word guessing", "spelling game", "printable puzzle", "answer key"]
  ),
  entry(
    "word-association",
    "Word Association Maker",
    "Give a set of associated words and ask for the category.",
    "Enter a category with its words. The puzzle prints the word set with a blank for the category that links them; the answer key prints the category for every set. Eight page sizes come with borders, palettes, fonts, header art, watermarks and background images. Everything is generated in your browser — nothing is uploaded.",
    "Lightbulb",
    ["word association", "word association puzzle", "category puzzle", "brainstorm", "vocabulary worksheet", "printable worksheet", "answer key"]
  ),
  entry(
    "alphabetical-order",
    "Alphabetical Ordering Maker",
    "Shuffle a word list and ask solvers to put it in alphabetical order.",
    "Your words print in a shuffled order with numbered blanks beside them, and solvers rewrite the list alphabetically. The answer key prints the correctly ordered list. Eight page sizes come with borders, palettes, fonts, header art, watermarks and background images. Everything is generated in your browser — nothing is uploaded.",
    "ListOrdered",
    ["alphabetical order", "alphabetical ordering", "ABC order", "sorting worksheet", "vocabulary worksheet", "printable worksheet", "answer key"]
  ),
  entry(
    "word-pyramid",
    "Word Pyramid Maker",
    "Build a pyramid of words that grows by one letter per row.",
    "Enter a pyramid of words where each row is one letter longer than the one above. The puzzle prints the empty pyramid shape; the answer key prints every word. Eight page sizes come with borders, palettes, fonts, header art, watermarks and background images. Everything is generated in your browser — nothing is uploaded.",
    "Rows3",
    ["word pyramid", "word pyramid maker", "pyramid puzzle", "growing words", "vocabulary worksheet", "printable puzzle", "answer key"]
  ),
  entry(
    "vocabulary-challenge",
    "Vocabulary Challenge Maker",
    "Match words to definitions in a printable vocabulary challenge.",
    "Enter a word with its definition, one per line. The puzzle prints the words and a shuffled list of definitions, and solvers match each word to its meaning. The answer key prints every pairing. Eight page sizes come with borders, palettes, fonts, header art, watermarks and background images. Everything is generated in your browser — nothing is uploaded.",
    "Sparkles",
    ["vocabulary challenge", "match words to definitions", "vocabulary worksheet", "matching quiz", "word meaning", "printable worksheet", "answer key"]
  ),
];

const puzzleEntry = (
  labSlug: string,
  name: string,
  description: string,
  icon: string,
  keywords: string[],
  slug?: string
) =>
  entry(
    labSlug,
    name,
    description,
    `${description} Every puzzle is generated in your browser with a full answer key, then printed on eight page sizes with borders, palettes, fonts, header art, watermarks and background images. Nothing is uploaded.`,
    icon,
    keywords,
    slug
  );

/** Number, logic and visual puzzle makers that share the same studio and PDF pipeline. */
WORD_LAB_TOOLS.push(
  puzzleEntry("sudoku", "Sudoku Maker", "Print a classic 9x9 sudoku with the number of starting digits you choose.", "Grid3x3", ["sudoku", "sudoku maker", "number puzzle", "logic puzzle", "printable sudoku"]),
  puzzleEntry("killer-sudoku", "Killer Sudoku Maker", "Build sudoku with dashed cages and sum clues.", "Grid3x3", ["killer sudoku", "cage sudoku", "sum sudoku", "logic puzzle"]),
  puzzleEntry("kakuro", "Kakuro Maker", "Create cross-sum number puzzles with across and down clues.", "Hash", ["kakuro", "cross sums", "number crossword", "logic puzzle"]),
  puzzleEntry("kenken", "KenKen Maker", "Print a Latin-square puzzle with arithmetic cages.", "Calculator", ["kenken", "mathdoku", "arithmetic cage", "logic puzzle"]),
  puzzleEntry("hitori", "Hitori Maker", "Build a Hitori grid where solvers shade repeated numbers.", "Grid2x2", ["hitori", "shading puzzle", "number logic", "japanese puzzle"]),
  puzzleEntry("hidato", "Hidato Maker", "Create a numbered path puzzle that snakes through every cell.", "Hash", ["hidato", "number path", "path puzzle", "logic puzzle"]),
  puzzleEntry("futoshiki", "Futoshiki Maker", "Print a Latin square with inequality clues between cells.", "Grid3x3", ["futoshiki", "inequality puzzle", "latin square", "logic puzzle"]),
  puzzleEntry("nonogram", "Nonograms (Picross) Maker", "Turn a hidden bitmap into a nonogram with row and column clues.", "Grid2x2", ["nonogram", "picross", "griddler", "picture logic"]),
  puzzleEntry("number-fill-in", "Number Fill-In Maker", "Arrange numbers into a fill-in grid with a number bank.", "Hash", ["number fill in", "fill in puzzle", "number bank", "cross number"]),
  puzzleEntry("math-crossword", "Math Crossword Maker", "Build a crossword of crossing arithmetic equations.", "Calculator", ["math crossword", "arithmetic puzzle", "equation puzzle", "math worksheet"]),
  puzzleEntry("magic-square", "Magic Square Maker", "Print a magic square with some cells missing.", "Grid3x3", ["magic square", "number puzzle", "math puzzle", "addition"]),
  puzzleEntry("number-sequence", "Number Sequence Maker", "Give sequences with missing terms to work out.", "ListOrdered", ["number sequence", "sequence puzzle", "pattern", "math worksheet"]),
  puzzleEntry("missing-number", "Missing Number Maker", "Print equations with one number missing from each.", "Hash", ["missing number", "equation puzzle", "math worksheet", "arithmetic"]),
  puzzleEntry("binary", "Binary Number Maker", "Practise binary conversions and binary addition.", "Binary", ["binary", "binary puzzle", "binary conversion", "computer science"]),
  puzzleEntry("calcudoku", "Calcudoku Maker", "Build a smaller Latin-square puzzle with arithmetic cages.", "Calculator", ["calcudoku", "mathdoku", "arithmetic puzzle", "latin square"]),
  puzzleEntry("math-maze", "Math Maze Maker", "Find a path through a grid by following the arithmetic rule.", "Blocks", ["math maze", "number maze", "arithmetic", "path puzzle"]),
  puzzleEntry("arithmetic-logic", "Arithmetic Logic Maker", "Solve for shapes and letters in short equation systems.", "Calculator", ["arithmetic logic", "equation system", "math logic", "algebra"]),
  puzzleEntry("numberlink", "Numberlink Maker", "Connect matching numbers with paths that fill the grid.", "Link2", ["numberlink", "number path", "connect pairs", "logic puzzle"]),
  puzzleEntry("shikaku", "Shikaku Maker", "Divide a grid into rectangles that match each area clue.", "Blocks", ["shikaku", "rectangle puzzle", "area puzzle", "japanese puzzle"]),
  puzzleEntry("slitherlink", "Slitherlink Maker", "Draw one closed loop using the numbers in the grid.", "Grid3x3", ["slitherlink", "loop puzzle", "fences", "logic puzzle"]),
  puzzleEntry("logic-grid", "Logic Grid Maker", "Print a logic grid with categories and deduction clues.", "Table", ["logic grid", "logic puzzle", "deduction", "grid puzzle"]),
  puzzleEntry("einstein-riddle", "Einstein's Riddle Maker", "A house-and-attributes deduction riddle with clues.", "Brain", ["einstein riddle", "zebra puzzle", "deduction", "logic puzzle"]),
  puzzleEntry("who-owns-what", "Who Owns What? Maker", "Match neighbours to their homes, cars and pets.", "Brain", ["who owns what", "matching puzzle", "deduction", "logic puzzle"]),
  puzzleEntry("truth-lie", "Truth and Lie Maker", "Statements, suspects and a truth-teller puzzle.", "Lightbulb", ["truth and lie", "truth teller", "logic puzzle", "deduction"]),
  puzzleEntry("seating-arrangement", "Seating Arrangement Maker", "Seat a group using a list of placement clues.", "Table", ["seating arrangement", "circular seating", "logic puzzle", "deduction"]),
  puzzleEntry("family-relationship", "Family Relationship Maker", "Work out who is related to whom from family clues.", "Brain", ["family relationship", "family tree", "logic puzzle", "deduction"]),
  puzzleEntry("knights-knaves", "Knights and Knaves Maker", "Islanders who always lie or always tell the truth.", "Lightbulb", ["knights and knaves", "truth puzzle", "logic puzzle", "deduction"]),
  puzzleEntry("sequence-deduction", "Sequence Deduction Maker", "Order a set of items from a list of relative clues.", "ListOrdered", ["sequence deduction", "ordering puzzle", "logic puzzle", "deduction"]),
  puzzleEntry("murder-mystery", "Murder Mystery Logic Maker", "A short whodunit with suspects, clues and a solution.", "Search", ["murder mystery", "whodunit", "logic puzzle", "deduction"]),
  puzzleEntry("matchstick", "Matchstick Maker", "Move one matchstick to repair each equation.", "Puzzle", ["matchstick", "match puzzle", "equation puzzle", "brain teaser"]),
  puzzleEntry("balance-scale", "Balance Scale Maker", "Balance puzzles with shape weights and equations.", "Ruler", ["balance scale", "weight puzzle", "math logic", "brain teaser"]),
  puzzleEntry("river-crossing", "River Crossing Maker", "Classic river-crossing puzzles with safe step solutions.", "Puzzle", ["river crossing", "wolf goat cabbage", "logic puzzle", "brain teaser"]),
  puzzleEntry("scheduling", "Scheduling Logic Maker", "Fit activities into a timetable from scheduling clues.", "Clock", ["scheduling", "timetable puzzle", "logic puzzle", "deduction"]),
  puzzleEntry("island-bridge", "Island and Bridge Maker", "Count the bridges on an island map and spot the odd-degree islands.", "Link2", ["island bridge", "bridge counting", "odd degree", "graph puzzle", "logic puzzle"]),
  puzzleEntry("deductive-reasoning", "Deductive Reasoning Maker", "A mixed set of short deduction questions.", "Brain", ["deductive reasoning", "logic questions", "brain teaser", "worksheet"]),
  puzzleEntry("maze", "Grid Maze Maker", "Generate a printable square maze with a solved route.", "Blocks", ["grid maze", "square maze", "printable maze", "path puzzle"], "grid-maze-maker"),
  puzzleEntry("spot-difference", "Spot the Difference Maker", "Two nearly identical scenes with differences to find.", "Search", ["spot the difference", "picture puzzle", "visual puzzle", "worksheet"]),
  puzzleEntry("hidden-object", "Hidden Object Maker", "A busy scene with objects hidden among the shapes.", "Search", ["hidden object", "seek and find", "picture puzzle", "visual puzzle"]),
  puzzleEntry("picture-matching", "Picture Matching Maker", "Match pairs of shape pictures in a shuffled set.", "Shapes", ["picture matching", "matching pairs", "visual puzzle", "worksheet"]),
  puzzleEntry("tangram", "Tangram Maker", "Cut-out tangram pieces with a silhouette to build.", "Shapes", ["tangram", "shape puzzle", "silhouette", "visual puzzle"]),
  puzzleEntry("connect-dots", "Connect the Dots Maker", "Numbered dots that reveal a picture when joined.", "Shapes", ["connect the dots", "dot to dot", "number puzzle", "kids puzzle"]),
  puzzleEntry("visual-sequence", "Visual Sequence Maker", "Work out the next shape in a visual pattern.", "Shapes", ["visual sequence", "shape pattern", "visual puzzle", "worksheet"]),
  puzzleEntry("shape-recognition", "Shape Recognition Maker", "Count and identify shapes in a composite picture.", "Shapes", ["shape recognition", "counting shapes", "visual puzzle", "worksheet"]),
  puzzleEntry("mirror-image", "Mirror Image Maker", "Complete a picture across a mirror line.", "Crop", ["mirror image", "symmetry", "visual puzzle", "drawing"]),
  puzzleEntry("rotation-reflection", "Rotation and Reflection Maker", "Identify rotated and mirrored versions of a shape.", "Repeat", ["rotation", "reflection", "visual puzzle", "spatial reasoning"]),
  puzzleEntry("pattern-recognition", "Pattern Recognition Maker", "Complete repeating shape and colour patterns.", "Palette", ["pattern recognition", "shape pattern", "visual puzzle", "worksheet"]),
  puzzleEntry("optical-illusion", "Optical Illusion Maker", "Print classic optical illusions with explanations.", "Image", ["optical illusion", "illusion", "visual puzzle", "brain teaser"]),
  puzzleEntry("whats-missing", "What's Missing? Picture Maker", "Find the missing feature in a picture and its choices.", "Image", ["whats missing", "picture puzzle", "visual puzzle", "worksheet"]),
  puzzleEntry("picture-rebus", "Picture Rebus Maker", "Picture and word rebuses that hide a phrase.", "Puzzle", ["picture rebus", "rebus puzzle", "word picture", "brain teaser"]),
  puzzleEntry("spatial-awareness", "Spatial Awareness Maker", "Fold a cube net and answer spatial questions.", "Blocks", ["spatial awareness", "cube net", "spatial reasoning", "visual puzzle"])
);

/** Brain teaser and speciality puzzle makers. */
WORD_LAB_TOOLS.push(
  puzzleEntry("lateral-thinking", "Lateral Thinking Puzzles", "Short situations that need a sideways explanation, with full answers.", "Brain", ["lateral thinking", "lateral puzzle", "brain teaser", "situation puzzle"]),
  puzzleEntry("tricky-riddles", "Tricky Riddles", "Word riddles whose answers hide in plain sight.", "Lightbulb", ["tricky riddles", "riddles", "word riddles", "brain teaser"]),
  puzzleEntry("lateral-logic", "Lateral Logic Challenges", "Logic puzzles that reward a change of perspective, with proofs.", "Puzzle", ["lateral logic", "logic challenge", "deduction", "brain teaser"]),
  puzzleEntry("impossible-questions", "Impossible Questions", "Questions that sound impossible until you read them closely.", "Lightbulb", ["impossible questions", "trick questions", "lateral thinking", "brain teaser"]),
  puzzleEntry("lateral-numbers", "Lateral Number Puzzles", "Number puzzles where the obvious answer is usually wrong.", "Hash", ["lateral numbers", "number puzzle", "math trick", "brain teaser"]),
  puzzleEntry("matchstick-equations", "Matchstick Equation Puzzles", "Repair a set of false equations by moving exactly one match.", "Puzzle", ["matchstick equations", "match puzzle", "equation puzzle", "brain teaser"]),
  puzzleEntry("brain-teaser-challenges", "Brain Teaser Challenges", "A mixed set of short word, number and lateral challenges.", "Brain", ["brain teaser", "challenge puzzles", "mixed puzzles", "quick puzzles"]),
  puzzleEntry("iq-test", "IQ Test Puzzles", "A multiple-choice IQ-style quiz with explained answers.", "Brain", ["iq test", "iq puzzle", "quiz", "reasoning test"]),
  puzzleEntry("sequence-completion", "Sequence Completion Puzzles", "Find the missing term in number and letter sequences.", "ListOrdered", ["sequence completion", "missing term", "number sequence", "pattern"]),
  puzzleEntry("what-comes-next", "What Comes Next? Puzzles", "Choose the next shape in a visual pattern.", "Shapes", ["what comes next", "visual sequence", "shape pattern", "visual puzzle"]),
  puzzleEntry("liar-truth-challenges", "Liar and Truth-Teller Challenges", "Work out who always lies and who always tells the truth.", "Lightbulb", ["liar truth", "truth teller", "logic puzzle", "deduction"]),
  puzzleEntry("lateral-pictures", "Lateral Picture Puzzles", "Read word arrangements and simple pictures to find hidden phrases.", "Image", ["lateral pictures", "picture puzzle", "rebus", "word picture"]),
  puzzleEntry("paradoxes", "Paradox Puzzles", "Classic paradoxes with space to write a resolution.", "Quote", ["paradox", "paradoxes", "philosophy puzzle", "brain teaser"]),
  puzzleEntry("lateral-word-riddles", "Lateral Word Riddles", "Wordplay riddles that reward careful reading.", "Type", ["lateral word riddles", "word riddles", "wordplay", "brain teaser"]),
  puzzleEntry("critical-thinking", "Critical Thinking Puzzles", "Spot the assumption, bias or missing evidence in short scenarios.", "Search", ["critical thinking", "assumption", "evidence", "reasoning"]),
  puzzleEntry("escape-room", "Escape Room Puzzles", "Solve four locks and a final code in a printable escape room.", "KeyRound", ["escape room", "escape puzzle", "locks", "adventure puzzle"]),
  puzzleEntry("codebreaking", "Codebreaking Puzzles", "Break Caesar-shifted messages using a known crib.", "Fingerprint", ["codebreaking", "caesar cipher", "decode", "cipher puzzle"]),
  puzzleEntry("secret-cipher", "Secret Cipher Puzzles", "Decode mixed Atbash, number and Caesar ciphers.", "KeyRound", ["secret cipher", "cipher puzzle", "atbash", "number cipher"]),
  puzzleEntry("treasure-hunt", "Treasure Hunt Puzzles", "Follow direction clues across a coordinate map to the treasure.", "Search", ["treasure hunt", "map puzzle", "directions", "adventure puzzle"]),
  puzzleEntry("mystery-investigation", "Mystery Investigation Puzzles", "Read alibis and evidence to identify the culprit.", "Search", ["mystery investigation", "whodunit", "alibi", "detective puzzle"]),
  puzzleEntry("rebus-books", "Rebus Puzzle Books", "A little book of word-picture rebuses with an answer key.", "Puzzle", ["rebus book", "rebus puzzles", "word picture", "brain teaser"]),
  puzzleEntry("board-game-logic", "Board Game Logic Puzzles", "Place labelled pieces on a board using positional clues.", "Grid3x3", ["board game logic", "placement puzzle", "board puzzle", "deduction"]),
  puzzleEntry("pathfinding", "Pathfinding Puzzles", "Find the shortest route through a walled grid.", "Link2", ["pathfinding", "shortest path", "maze", "grid puzzle"]),
  puzzleEntry("paper-folding", "Paper Folding Puzzles", "Fold, punch and work out the pattern of holes.", "Shapes", ["paper folding", "fold and cut", "hole puzzle", "spatial puzzle"]),
  puzzleEntry("match-the-clues", "Match the Clues Puzzles", "Pair each riddle clue with the right answer.", "Link2", ["match the clues", "matching puzzle", "clue puzzle", "worksheet"]),
  puzzleEntry("mathematical-mystery", "Mathematical Mystery Puzzles", "Use arithmetic clues to crack a code or catch a culprit.", "Calculator", ["mathematical mystery", "math puzzle", "detective puzzle", "arithmetic"]),
  puzzleEntry("sequence-mapping", "Sequence Mapping Puzzles", "Work out the rule that maps each input sequence to its output.", "Repeat", ["sequence mapping", "pattern rule", "input output", "sequence puzzle"]),
  puzzleEntry("chain-reaction", "Chain Reaction Puzzles", "Put cause-and-effect events into the right order.", "Link2", ["chain reaction", "cause and effect", "ordering puzzle", "logic"]),
  puzzleEntry("recursive-pattern", "Recursive Pattern Puzzles", "Find the missing term in a sequence built from the term before.", "Repeat", ["recursive pattern", "recursion", "sequence puzzle", "pattern"]),
  puzzleEntry("multi-stage-challenge", "Multi-Stage Puzzle Challenges", "Carry one answer through five linked stages to the final code.", "Puzzle", ["multi stage", "linked puzzles", "challenge puzzle", "escape puzzle"])
);
