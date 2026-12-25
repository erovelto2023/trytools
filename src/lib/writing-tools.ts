/**
 * Writing tools that run fully in the browser: grammar checks, summaries,
 * paraphrasing, email drafts, business names and slogans.
 */

/* ------------------------------------------------------------------ */
/* Grammar Checker                                                     */
/* ------------------------------------------------------------------ */

export type GrammarIssueKind =
  | "spelling"
  | "grammar"
  | "spacing"
  | "capitalization"
  | "punctuation"
  | "style";

export type GrammarIssue = {
  start: number;
  end: number;
  /** The text that is wrong. Empty for an insertion such as a missing period. */
  found: string;
  /** The text that replaces [start, end). */
  replacement: string;
  message: string;
  kind: GrammarIssueKind;
};

const MISSPELLINGS: Record<string, string> = {
  teh: "the",
  adn: "and",
  recieve: "receive",
  recieved: "received",
  seperate: "separate",
  seperated: "separated",
  definately: "definitely",
  definatly: "definitely",
  occured: "occurred",
  occuring: "occurring",
  alot: "a lot",
  adress: "address",
  wierd: "weird",
  becuase: "because",
  becasue: "because",
  untill: "until",
  calender: "calendar",
  enviroment: "environment",
  goverment: "government",
  tommorow: "tomorrow",
  tommorrow: "tomorrow",
  neccessary: "necessary",
  necesary: "necessary",
  accomodate: "accommodate",
  accomodation: "accommodation",
  occassion: "occasion",
  truely: "truly",
  begining: "beginning",
  writting: "writing",
  freind: "friend",
  beleive: "believe",
  beleived: "believed",
  acheive: "achieve",
  acheived: "achieved",
  grammer: "grammar",
  speling: "spelling",
  sucess: "success",
  sucessful: "successful",
  diffrent: "different",
  probly: "probably",
  realy: "really",
  finaly: "finally",
  wich: "which",
  thier: "their",
  knowlege: "knowledge",
  lenght: "length",
  strenght: "strength",
  arguement: "argument",
  publically: "publicly",
  basicly: "basically",
  actualy: "actually",
  usefull: "useful",
  carefull: "careful",
};

const WORDY_PHRASES: [string, string][] = [
  ["due to the fact that", "because"],
  ["in spite of the fact that", "although"],
  ["at this point in time", "now"],
  ["at the present time", "now"],
  ["in my personal opinion", "I think"],
  ["in close proximity to", "near"],
  ["has the ability to", "can"],
  ["have the ability to", "can"],
  ["a large number of", "many"],
  ["for the purpose of", "for"],
  ["each and every", "every"],
  ["with regard to", "about"],
  ["in the event that", "if"],
  ["in order to", "to"],
  ["a lot of", "many"],
];

const ABBREVIATIONS = new Set([
  "mr", "mrs", "ms", "dr", "prof", "st", "vs", "etc", "fig", "inc", "ltd", "jr", "sr",
  "dept", "approx", "vol", "no", "jan", "feb", "mar", "apr", "jun", "jul", "aug", "sep",
  "sept", "oct", "nov", "dec", "eg", "ie",
]);

const A_BEFORE_CONSONANT_SOUND = /^(uni|use|usu|uti|eu|one|once|ubiq|utop|ewe|uk)/i;
const AN_BEFORE_SILENT_H = /^h(our|onest|onor|onour|eir)/i;

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function matchCase(original: string, replacement: string): string {
  if (original.length > 1 && original === original.toUpperCase() && /[A-Z]/.test(original)) {
    return replacement.toUpperCase();
  }
  if (/^[A-Z]/.test(original)) {
    return replacement.charAt(0).toUpperCase() + replacement.slice(1);
  }
  return replacement;
}

/** Keep one issue when two rules point at the same text. Earlier and longer wins. */
function resolveOverlaps(issues: GrammarIssue[]): GrammarIssue[] {
  const sorted = [...issues].sort((a, b) => a.start - b.start || b.end - a.end);
  const kept: GrammarIssue[] = [];
  let lastEnd = -1;
  for (const issue of sorted) {
    if (issue.start < lastEnd) continue;
    kept.push(issue);
    lastEnd = Math.max(lastEnd, issue.end);
  }
  return kept;
}

export function checkGrammar(text: string): GrammarIssue[] {
  if (!text.trim()) return [];
  const issues: GrammarIssue[] = [];

  /* Common misspellings. */
  for (const match of text.matchAll(/[A-Za-z][A-Za-z']*/g)) {
    const word = match[0];
    const fix = MISSPELLINGS[word.toLowerCase()];
    if (!fix) continue;
    const start = match.index ?? 0;
    issues.push({
      start,
      end: start + word.length,
      found: word,
      replacement: matchCase(word, fix),
      message: `Possible spelling mistake: "${word}" should be "${matchCase(word, fix)}".`,
      kind: "spelling",
    });
  }

  /* Wordy phrases. */
  for (const [phrase, replacement] of WORDY_PHRASES) {
    const pattern = new RegExp(phrase.split(" ").map(escapeRegex).join("\\s+"), "gi");
    for (const match of text.matchAll(pattern)) {
      const found = match[0];
      const start = match.index ?? 0;
      issues.push({
        start,
        end: start + found.length,
        found,
        replacement: matchCase(found, replacement),
        message: `"{found}" is wordy. Use "{replacement}" instead.`.replace("{found}", found).replace("{replacement}", matchCase(found, replacement)),
        kind: "style",
      });
    }
  }

  /* Repeated word, such as "the the". */
  for (const match of text.matchAll(/\b([A-Za-z][A-Za-z']*)\s+\1\b/gi)) {
    const word = match[1].toLowerCase();
    if (word === "had" || word === "that") continue;
    const found = match[0];
    const start = match.index ?? 0;
    issues.push({
      start,
      end: start + found.length,
      found,
      replacement: match[1],
      message: `Repeated word: "${match[1]}".`,
      kind: "grammar",
    });
  }

  /* Two or more spaces between words. */
  for (const match of text.matchAll(/\S( {2,})/g)) {
    const start = (match.index ?? 0) + 1;
    const found = match[1];
    issues.push({
      start,
      end: start + found.length,
      found,
      replacement: " ",
      message: "Use one space between words.",
      kind: "spacing",
    });
  }

  /* Space before punctuation. */
  for (const match of text.matchAll(/[ \t]+([,.;:!?])/g)) {
    const found = match[0];
    const start = match.index ?? 0;
    issues.push({
      start,
      end: start + found.length,
      found,
      replacement: match[1],
      message: `Remove the space before "${match[1]}".`,
      kind: "spacing",
    });
  }

  /* Missing space after punctuation. */
  for (const match of text.matchAll(/([,;:!?])([A-Za-z])/g)) {
    const start = (match.index ?? 0) + 1;
    issues.push({
      start,
      end: start,
      found: "",
      replacement: " ",
      message: `Add a space after "${match[1]}".`,
      kind: "spacing",
    });
  }
  for (const match of text.matchAll(/(?:^|[^A-Za-z])([A-Za-z]{3,})\.([A-Z])/g)) {
    const word = match[1];
    if (ABBREVIATIONS.has(word.toLowerCase())) continue;
    const start = (match.index ?? 0) + match[0].length - 1;
    issues.push({
      start,
      end: start,
      found: "",
      replacement: " ",
      message: "Add a space after the period.",
      kind: "spacing",
    });
  }

  /* Lowercase "i" used as a pronoun. */
  for (const match of text.matchAll(/\bi\b(?!\.[A-Za-z])/g)) {
    if (match[0] !== "i") continue;
    const start = match.index ?? 0;
    issues.push({
      start,
      end: start + 1,
      found: "i",
      replacement: "I",
      message: 'Write the pronoun "I" in uppercase.',
      kind: "capitalization",
    });
  }

  /* "a" before a vowel sound, and "an" before a consonant sound. */
  for (const match of text.matchAll(/\b(a|an)\s+([A-Za-z][A-Za-z'-]*)/gi)) {
    const article = match[1];
    const next = match[2];
    const startsVowel = /^[aeiou]/i.test(next);
    const needsAn = (startsVowel && !A_BEFORE_CONSONANT_SOUND.test(next)) || AN_BEFORE_SILENT_H.test(next);
    const isAn = article.toLowerCase() === "an";
    if (needsAn === isAn) continue;
    const start = match.index ?? 0;
    const fixed = isAn
      ? matchCase(article, "a")
      : matchCase(article, "an");
    issues.push({
      start,
      end: start + article.length,
      found: article,
      replacement: fixed,
      message: `Use "${fixed}" before "${next}".`,
      kind: "grammar",
    });
  }

  /* Sentence start with a lowercase letter. */
  for (const match of text.matchAll(/(^|[.!?]["')\]]*\s+)([a-z])/g)) {
    const prefix = match[1];
    if (prefix.startsWith(".")) {
      const periodIndex = match.index ?? 0;
      const before = /([A-Za-z]+)$/.exec(text.slice(0, periodIndex));
      if (!before || before[1].length <= 1 || ABBREVIATIONS.has(before[1].toLowerCase())) continue;
    }
    const start = (match.index ?? 0) + match[0].length - 1;
    issues.push({
      start,
      end: start + 1,
      found: match[2],
      replacement: match[2].toUpperCase(),
      message: "Start each sentence with a capital letter.",
      kind: "capitalization",
    });
  }

  /* Repeated exclamation or question marks. */
  for (const match of text.matchAll(/([!?])\1+/g)) {
    const found = match[0];
    const start = match.index ?? 0;
    issues.push({
      start,
      end: start + found.length,
      found,
      replacement: match[1],
      message: `Use one "${match[1]}" instead of repeats.`,
      kind: "punctuation",
    });
  }

  /* Missing final punctuation. */
  const trimmedEnd = text.replace(/\s+$/, "");
  if (
    trimmedEnd.length > 0 &&
    trimmedEnd.split(/\s+/).length >= 3 &&
    /\w$/.test(trimmedEnd) &&
    !/[.!?…:;)"'\]*]$/.test(trimmedEnd)
  ) {
    issues.push({
      start: trimmedEnd.length,
      end: trimmedEnd.length,
      found: "",
      replacement: ".",
      message: "Add a period at the end of the text.",
      kind: "punctuation",
    });
  }

  return resolveOverlaps(issues);
}

export function applyGrammarFixes(text: string, issues: GrammarIssue[] = checkGrammar(text)): string {
  const ordered = [...issues].sort((a, b) => b.start - a.start || b.end - a.end);
  let result = text;
  for (const issue of ordered) {
    result = result.slice(0, issue.start) + issue.replacement + result.slice(issue.end);
  }
  return result;
}

/* ------------------------------------------------------------------ */
/* Text Summarizer                                                     */
/* ------------------------------------------------------------------ */

const SUMMARY_STOP_WORDS = new Set([
  "the", "and", "for", "are", "but", "not", "you", "all", "any", "can", "had", "her", "was",
  "one", "our", "out", "day", "get", "has", "him", "his", "how", "its", "new", "now", "old",
  "see", "two", "way", "who", "did", "she", "use", "with", "this", "that", "from", "they",
  "will", "have", "what", "when", "were", "your", "them", "then", "than", "into", "over",
  "just", "some", "very", "also", "such", "only", "their", "there", "these", "which", "been",
  "being", "more", "most", "much", "many", "each", "other", "about", "after", "before",
  "while", "where", "would", "could", "should", "because", "through", "between", "does",
  "doing", "done", "not", "its", "it's", "is", "are", "was", "were", "be", "as", "at",
  "by", "in", "of", "on", "or", "to", "up", "we", "he", "it", "if", "so", "do", "no", "my",
]);

export function splitSentences(text: string): string[] {
  const clean = text.replace(/\s+/g, " ").trim();
  if (!clean) return [];
  const parts = clean.match(/[^.!?]+[.!?]+["')\]]*|[^.!?]+$/g) ?? [];
  return parts.map((part) => part.trim()).filter(Boolean);
}

export type SummaryResult = {
  summary: string;
  originalSentences: number;
  summarySentences: number;
  originalWords: number;
  summaryWords: number;
  /** Percent of words removed, 0 to 100. */
  reduction: number;
};

function wordList(text: string): string[] {
  return text.toLowerCase().match(/[a-z0-9']+/g) ?? [];
}

export function summarizeText(text: string, ratio: number): SummaryResult {
  const trimmed = text.trim();
  if (!trimmed) {
    return { summary: "", originalSentences: 0, summarySentences: 0, originalWords: 0, summaryWords: 0, reduction: 0 };
  }

  const sentences = splitSentences(trimmed);
  const originalWords = trimmed.split(/\s+/).length;
  const safeRatio = Math.min(Math.max(ratio, 0.05), 1);

  if (sentences.length <= 1) {
    const summary = sentences[0] ?? trimmed;
    const summaryWords = summary.split(/\s+/).filter(Boolean).length;
    return {
      summary,
      originalSentences: sentences.length,
      summarySentences: sentences.length,
      originalWords,
      summaryWords,
      reduction: 0,
    };
  }

  const frequencies = new Map<string, number>();
  for (const word of wordList(trimmed)) {
    if (word.length <= 2 || SUMMARY_STOP_WORDS.has(word)) continue;
    frequencies.set(word, (frequencies.get(word) ?? 0) + 1);
  }

  const scored = sentences.map((sentence, index) => {
    const words = wordList(sentence);
    const total = words.reduce((sum, word) => sum + (frequencies.get(word) ?? 0), 0);
    let score = total / Math.sqrt(Math.max(words.length, 1));
    if (index === 0) score *= 1.25;
    if (index === sentences.length - 1) score *= 1.1;
    return { index, score };
  });

  const count = Math.min(sentences.length, Math.max(1, Math.round(sentences.length * safeRatio)));
  const chosen = new Set(
    [...scored]
      .sort((a, b) => b.score - a.score || a.index - b.index)
      .slice(0, count)
      .map((entry) => entry.index)
  );

  const summary = sentences.filter((_, index) => chosen.has(index)).join(" ");
  const summaryWords = summary.split(/\s+/).filter(Boolean).length;
  const reduction = originalWords > 0 ? Math.round(((originalWords - summaryWords) / originalWords) * 100) : 0;

  return {
    summary,
    originalSentences: sentences.length,
    summarySentences: chosen.size,
    originalWords,
    summaryWords,
    reduction: Math.max(0, reduction),
  };
}

/* ------------------------------------------------------------------ */
/* Paraphrasing Tool                                                   */
/* ------------------------------------------------------------------ */

export type ParaphraseMode = "standard" | "formal" | "simple" | "creative";

export const PARAPHRASE_MODES: { value: ParaphraseMode; label: string }[] = [
  { value: "standard", label: "Standard" },
  { value: "formal", label: "Formal" },
  { value: "simple", label: "Simple" },
  { value: "creative", label: "Creative" },
];

const STANDARD_SYNONYMS: Record<string, string[]> = {
  good: ["great", "solid", "strong"],
  great: ["excellent", "strong", "fine"],
  bad: ["poor", "weak", "rough"],
  big: ["large", "major", "sizable"],
  small: ["little", "minor", "compact"],
  important: ["key", "essential", "crucial"],
  help: ["support", "assist", "aid"],
  helps: ["supports", "assists", "aids"],
  use: ["apply", "employ", "utilize"],
  uses: ["applies", "employs", "utilizes"],
  used: ["applied", "employed", "utilized"],
  make: ["create", "build", "produce"],
  makes: ["creates", "builds", "produces"],
  made: ["created", "built", "produced"],
  get: ["obtain", "receive", "gain"],
  gets: ["obtains", "receives", "gains"],
  show: ["demonstrate", "display", "reveal"],
  shows: ["demonstrates", "displays", "reveals"],
  need: ["require", "want"],
  needs: ["requires", "wants"],
  start: ["begin", "launch", "open"],
  starts: ["begins", "launches", "opens"],
  started: ["began", "launched", "opened"],
  end: ["finish", "close", "conclude"],
  change: ["alter", "adjust", "modify"],
  changes: ["alters", "adjusts", "modifies"],
  changed: ["altered", "adjusted", "modified"],
  find: ["locate", "discover", "spot"],
  finds: ["locates", "discovers", "spots"],
  give: ["provide", "offer", "hand"],
  gives: ["provides", "offers", "hands"],
  keep: ["maintain", "hold", "retain"],
  keeps: ["maintains", "holds", "retains"],
  think: ["believe", "feel", "suppose"],
  thinks: ["believes", "feels", "supposes"],
  want: ["wish", "desire", "need"],
  wants: ["wishes", "wants", "needs"],
  talk: ["speak", "chat", "discuss"],
  answer: ["reply", "response", "solution"],
  idea: ["thought", "concept", "notion"],
  ideas: ["thoughts", "concepts", "notions"],
  problem: ["issue", "challenge", "trouble"],
  problems: ["issues", "challenges", "troubles"],
  fast: ["quick", "rapid", "swift"],
  quick: ["fast", "rapid", "swift"],
  easy: ["simple", "straightforward", "effortless"],
  hard: ["difficult", "tough", "challenging"],
  happy: ["glad", "pleased", "delighted"],
  many: ["numerous", "several", "lots of"],
  often: ["frequently", "regularly", "commonly"],
  very: ["extremely", "highly", "quite"],
  really: ["truly", "genuinely", "actually"],
  new: ["fresh", "modern", "recent"],
  best: ["finest", "top", "leading"],
  better: ["improved", "stronger", "superior"],
  buy: ["purchase", "order", "acquire"],
  send: ["deliver", "forward", "dispatch"],
  build: ["create", "construct", "develop"],
  learn: ["study", "discover", "master"],
  explain: ["describe", "clarify", "outline"],
  check: ["review", "verify", "inspect"],
  fix: ["repair", "solve", "correct"],
  try: ["attempt", "test", "seek"],
  tell: ["inform", "explain", "notify"],
  ask: ["request", "inquire", "question"],
  people: ["individuals", "folks", "persons"],
  company: ["business", "firm", "organization"],
  job: ["role", "position", "task"],
  price: ["cost", "rate", "fee"],
  cheap: ["affordable", "low-cost", "budget"],
  expensive: ["costly", "pricey", "high-priced"],
  beautiful: ["gorgeous", "lovely", "stunning"],
  clean: ["tidy", "neat", "spotless"],
  strong: ["powerful", "sturdy", "robust"],
  enough: ["sufficient", "adequate", "ample"],
};

const FORMAL_SYNONYMS: Record<string, string[]> = {
  use: ["utilize"],
  uses: ["utilizes"],
  used: ["utilized"],
  help: ["assist"],
  helps: ["assists"],
  need: ["require"],
  needs: ["requires"],
  get: ["obtain"],
  gets: ["obtains"],
  buy: ["purchase"],
  buys: ["purchases"],
  start: ["commence"],
  starts: ["commences"],
  end: ["conclude"],
  tell: ["inform"],
  tells: ["informs"],
  ask: ["request"],
  asks: ["requests"],
  give: ["provide"],
  gives: ["provides"],
  show: ["demonstrate"],
  shows: ["demonstrates"],
  find: ["locate"],
  finds: ["locates"],
  keep: ["maintain"],
  keeps: ["maintains"],
  make: ["create"],
  makes: ["creates"],
  made: ["created"],
  think: ["believe"],
  thinks: ["believes"],
  want: ["wish"],
  wants: ["wishes"],
  about: ["regarding"],
  enough: ["sufficient"],
  many: ["numerous"],
  often: ["frequently"],
  really: ["truly"],
  very: ["highly"],
  people: ["individuals"],
  company: ["organization"],
  job: ["position"],
  cheap: ["affordable"],
  expensive: ["costly"],
  big: ["substantial"],
  small: ["minor"],
  good: ["excellent"],
  bad: ["unfavorable"],
  happy: ["pleased"],
  hard: ["challenging"],
  easy: ["straightforward"],
  fast: ["rapid"],
  send: ["forward"],
  check: ["verify"],
  fix: ["resolve"],
  try: ["attempt"],
  explain: ["clarify"],
  change: ["modify"],
  changes: ["modifies"],
  changed: ["modified"],
  idea: ["concept"],
  ideas: ["concepts"],
  problem: ["issue"],
  problems: ["issues"],
  answer: ["response"],
};

const SIMPLE_SYNONYMS: Record<string, string[]> = {
  utilize: ["use"],
  utilizes: ["uses"],
  utilized: ["used"],
  assist: ["help"],
  assists: ["helps"],
  require: ["need"],
  requires: ["needs"],
  obtain: ["get"],
  obtains: ["gets"],
  purchase: ["buy"],
  commence: ["start"],
  commences: ["starts"],
  conclude: ["end"],
  inform: ["tell"],
  request: ["ask"],
  provide: ["give"],
  provides: ["gives"],
  demonstrate: ["show"],
  demonstrates: ["shows"],
  locate: ["find"],
  maintain: ["keep"],
  create: ["make"],
  creates: ["makes"],
  believe: ["think"],
  wish: ["want"],
  regarding: ["about"],
  concerning: ["about"],
  sufficient: ["enough"],
  numerous: ["many"],
  frequently: ["often"],
  approximately: ["about"],
  additional: ["more"],
  however: ["but"],
  therefore: ["so"],
  furthermore: ["also"],
  nevertheless: ["still"],
  consequently: ["so"],
  individuals: ["people"],
  organization: ["company"],
  position: ["job"],
  affordable: ["cheap"],
  costly: ["expensive"],
  substantial: ["big"],
  minor: ["small"],
  unfavorable: ["bad"],
  pleased: ["happy"],
  challenging: ["hard"],
  straightforward: ["easy"],
  rapid: ["fast"],
  verify: ["check"],
  resolve: ["fix"],
  attempt: ["try"],
  clarify: ["explain"],
  modify: ["change"],
  modifies: ["changes"],
  modified: ["changed"],
  concept: ["idea"],
  concepts: ["ideas"],
  issue: ["problem"],
  issues: ["problems"],
  response: ["answer"],
  prior: ["before"],
};

const CREATIVE_SYNONYMS: Record<string, string[]> = {
  ...STANDARD_SYNONYMS,
  good: ["fantastic", "brilliant", "terrific"],
  great: ["wonderful", "superb", "remarkable"],
  big: ["massive", "huge", "enormous"],
  small: ["tiny", "little", "modest"],
  important: ["vital", "critical", "pivotal"],
  help: ["boost", "back", "champion"],
  make: ["craft", "shape", "build"],
  fast: ["swift", "speedy", "brisk"],
  quick: ["swift", "speedy", "brisk"],
  happy: ["cheerful", "delighted", "thrilled"],
  idea: ["spark", "vision", "concept"],
  problem: ["challenge", "hurdle", "snag"],
  new: ["fresh", "modern", "brand-new"],
  beautiful: ["stunning", "gorgeous", "radiant"],
  easy: ["effortless", "smooth", "simple"],
  hard: ["tough", "tricky", "demanding"],
  very: ["remarkably", "incredibly", "truly"],
  really: ["genuinely", "honestly", "truly"],
  show: ["reveal", "highlight", "unveil"],
  change: ["transform", "reshape", "rework"],
  build: ["craft", "develop", "assemble"],
  learn: ["discover", "explore", "absorb"],
  try: ["explore", "test", "endeavor"],
  fix: ["mend", "resolve", "patch"],
  talk: ["chat", "converse", "connect"],
};

const STANDARD_PHRASES: Record<string, string> = {
  "a lot of": "many",
  "in order to": "to",
  "at the moment": "currently",
  "a bit": "slightly",
  "make sure": "ensure",
  "right away": "immediately",
  "find out": "discover",
  "look into": "explore",
  "set up": "arrange",
  "deal with": "handle",
  "go over": "review",
  "come up with": "create",
  "get rid of": "remove",
  "keep in mind": "remember",
  "on the other hand": "however",
  "as soon as possible": "quickly",
};

const FORMAL_PHRASES: Record<string, string> = {
  "a lot of": "considerable",
  "a bit": "somewhat",
  "in order to": "to",
  "at the moment": "currently",
  "find out": "determine",
  "look into": "investigate",
  "set up": "establish",
  "go over": "review",
  "deal with": "address",
  "come up with": "devise",
  "get rid of": "eliminate",
  "make sure": "ensure",
  "right away": "immediately",
  "talk about": "discuss",
  "put off": "postpone",
  "go on": "continue",
  "a number of": "several",
  "because of": "owing to",
  "as soon as possible": "promptly",
};

const SIMPLE_PHRASES: Record<string, string> = {
  "in order to": "to",
  "prior to": "before",
  "in addition to": "besides",
  "as a result of": "because of",
  "at this point in time": "now",
  "at the present time": "now",
  "in the event that": "if",
  "due to the fact that": "because",
  "a number of": "some",
  "make a decision": "decide",
  "take into consideration": "consider",
  "is able to": "can",
  "are able to": "can",
  "has the ability to": "can",
  "have the ability to": "can",
  "a lot of": "many",
  "in spite of the fact that": "although",
  "with regard to": "about",
  "in close proximity to": "near",
  "on the other hand": "but",
  "as soon as possible": "soon",
};

const CREATIVE_PHRASES: Record<string, string> = {
  "a lot of": "plenty of",
  "very good": "excellent",
  "really good": "excellent",
  "very big": "huge",
  "very small": "tiny",
  "very important": "vital",
  "in order to": "to",
  "at the moment": "right now",
  "find out": "uncover",
  "come up with": "dream up",
  "get rid of": "clear out",
};

function applyPhrases(text: string, phrases: Record<string, string>): string {
  let result = text;
  const entries = Object.entries(phrases).sort((a, b) => b[0].length - a[0].length);
  for (const [phrase, replacement] of entries) {
    const pattern = new RegExp(`\\b${phrase.split(" ").map(escapeRegex).join("\\s+")}\\b`, "gi");
    result = result.replace(pattern, (match) => matchCase(match, replacement));
  }
  return result;
}

function applySynonyms(text: string, bank: Record<string, string[]>, variant: number): string {
  return text.replace(/[A-Za-z][A-Za-z']*/g, (word) => {
    const lower = word.toLowerCase();
    const choices = bank[lower];
    if (!choices || choices.length === 0) return word;
    const pick = choices[Math.abs(Math.trunc(variant)) % choices.length];
    if (pick.toLowerCase() === lower) return word;
    return matchCase(word, pick);
  });
}

/**
 * Rewrite text with synonyms and shorter phrases. Each variant picks a
 * different set of words, so the Rewrite button gives a new result.
 */
export function paraphrase(text: string, mode: ParaphraseMode = "standard", variant = 0): string {
  if (!text.trim()) return "";
  switch (mode) {
    case "formal":
      return applySynonyms(applyPhrases(text, FORMAL_PHRASES), FORMAL_SYNONYMS, 0);
    case "simple":
      return applySynonyms(applyPhrases(text, SIMPLE_PHRASES), SIMPLE_SYNONYMS, 0);
    case "creative":
      return applySynonyms(applyPhrases(text, CREATIVE_PHRASES), CREATIVE_SYNONYMS, variant);
    default:
      return applySynonyms(applyPhrases(text, STANDARD_PHRASES), STANDARD_SYNONYMS, variant);
  }
}

/* ------------------------------------------------------------------ */
/* Email Generator                                                     */
/* ------------------------------------------------------------------ */

export type EmailPurpose =
  | "inquiry"
  | "follow-up"
  | "meeting"
  | "sales"
  | "application"
  | "apology"
  | "thanks"
  | "reminder";

export type EmailTone = "formal" | "friendly" | "direct";

export const EMAIL_PURPOSES: { value: EmailPurpose; label: string }[] = [
  { value: "inquiry", label: "General inquiry" },
  { value: "follow-up", label: "Follow-up" },
  { value: "meeting", label: "Meeting request" },
  { value: "sales", label: "Sales pitch" },
  { value: "application", label: "Job application" },
  { value: "apology", label: "Apology" },
  { value: "thanks", label: "Thank you" },
  { value: "reminder", label: "Reminder" },
];

type EmailTemplate = {
  fallbackTopic: string;
  subject: (topic: string) => string;
  opening: Record<EmailTone, string>;
  closing: Record<EmailTone, string>;
};

const EMAIL_TEMPLATES: Record<EmailPurpose, EmailTemplate> = {
  inquiry: {
    fallbackTopic: "your service",
    subject: (topic) => `Question about ${topic}`,
    opening: {
      formal: "I hope this message finds you well. I am writing to ask for more information.",
      friendly: "Hope you are doing well! I have a quick question for you.",
      direct: "I need more information about the following.",
    },
    closing: {
      formal: "Could you share the details at your earliest convenience?",
      friendly: "Could you point me in the right direction?",
      direct: "Please send the details when you can.",
    },
  },
  "follow-up": {
    fallbackTopic: "my last message",
    subject: (topic) => `Following up: ${topic}`,
    opening: {
      formal: "I am following up on my previous message.",
      friendly: "Just checking in on my previous message.",
      direct: "Following up on my earlier note.",
    },
    closing: {
      formal: "I would appreciate a brief update when you have a moment.",
      friendly: "Let me know if you need anything else from me.",
      direct: "A short reply is enough. Thank you.",
    },
  },
  meeting: {
    fallbackTopic: "an upcoming project",
    subject: (topic) => `Meeting request: ${topic}`,
    opening: {
      formal: "I would like to arrange a short meeting to discuss the following.",
      friendly: "Would you be open to a quick chat? I would like to run through a few things.",
      direct: "Let's set up a short meeting about the following.",
    },
    closing: {
      formal: "Please let me know which time works best for you.",
      friendly: "What time works best for you this week?",
      direct: "Send me two times that work for you.",
    },
  },
  sales: {
    fallbackTopic: "your team",
    subject: (topic) => `A quick idea for ${topic}`,
    opening: {
      formal: "I work with teams that want stronger results, and I have an idea that may support your goals.",
      friendly: "I have an idea that could save you time, and I wanted to share it.",
      direct: "Here is a quick idea for your team.",
    },
    closing: {
      formal: "Would you be open to a short call this week to explore this further?",
      friendly: "Want me to send a short overview?",
      direct: "Are you free for a 15-minute call this week?",
    },
  },
  application: {
    fallbackTopic: "the open role",
    subject: (topic) => `Application: ${topic}`,
    opening: {
      formal: "I am writing to apply for the opportunity described below.",
      friendly: "I am excited to apply for the opportunity below and wanted to share why I am a good fit.",
      direct: "I am applying for the role below. Here is why I fit.",
    },
    closing: {
      formal: "Thank you for your time and consideration. I look forward to hearing from you.",
      friendly: "Thanks for reading. I would love to talk about how I can help.",
      direct: "Let me know if you want to set up a call.",
    },
  },
  apology: {
    fallbackTopic: "the recent issue",
    subject: (topic) => `Apologies regarding ${topic}`,
    opening: {
      formal: "I want to apologize for the issue described below.",
      friendly: "I am really sorry about the issue described below.",
      direct: "I apologize for the issue below.",
    },
    closing: {
      formal: "Please accept my apologies. I will make sure this does not happen again.",
      friendly: "Thank you for your patience. I will make sure this does not happen again.",
      direct: "I will fix this and make sure it does not happen again.",
    },
  },
  thanks: {
    fallbackTopic: "your help",
    subject: (topic) => `Thank you for ${topic}`,
    opening: {
      formal: "I wanted to express my sincere thanks for the following.",
      friendly: "I just wanted to say a big thank you for the following.",
      direct: "Thanks for the following.",
    },
    closing: {
      formal: "I truly appreciate your support.",
      friendly: "I really appreciate it!",
      direct: "I owe you one.",
    },
  },
  reminder: {
    fallbackTopic: "an upcoming deadline",
    subject: (topic) => `Reminder: ${topic}`,
    opening: {
      formal: "This is a friendly reminder about the following.",
      friendly: "Just a quick reminder about the following.",
      direct: "A quick reminder about the following.",
    },
    closing: {
      formal: "Please let me know if you need any further information.",
      friendly: "Let me know if you have any questions.",
      direct: "Let me know if anything is unclear.",
    },
  },
};

const EMAIL_GREETINGS: Record<EmailTone, string> = {
  formal: "Dear",
  friendly: "Hello",
  direct: "Hi",
};

const EMAIL_SIGN_OFFS: Record<EmailTone, string> = {
  formal: "Best regards,",
  friendly: "Thanks,",
  direct: "Best,",
};

/** The first meaningful line of the notes, shortened for a subject line. */
export function topicFrom(points: string, fallback: string): string {
  const firstLine = points.split(/\r?\n/).map((line) => line.trim()).find(Boolean) ?? "";
  if (!firstLine) return fallback;
  const short = firstLine.replace(/^[-•*]\s*/, "").replace(/[.!?]+$/, "");
  if (short.length <= 52) return short;
  return `${short.slice(0, 52).replace(/\s+\S*$/, "")}…`;
}

export type EmailInput = {
  purpose: EmailPurpose;
  tone: EmailTone;
  recipient?: string;
  sender?: string;
  /** One point per line. */
  points?: string;
};

export type EmailDraft = {
  subject: string;
  body: string;
};

export function generateEmail(input: EmailInput): EmailDraft {
  const template = EMAIL_TEMPLATES[input.purpose] ?? EMAIL_TEMPLATES.inquiry;
  const tone: EmailTone = input.tone in EMAIL_GREETINGS ? input.tone : "formal";
  const recipient = (input.recipient ?? "").trim();
  const sender = (input.sender ?? "").trim();
  const points = (input.points ?? "").trim();
  const topic = topicFrom(points, template.fallbackTopic);

  const greetingWord = EMAIL_GREETINGS[tone];
  const greeting = recipient
    ? `${greetingWord} ${recipient},`
    : greetingWord === "Dear"
      ? "Dear Sir or Madam,"
      : greetingWord === "Hello"
        ? "Hello,"
        : "Hi,";

  const lines = points
    .split(/\r?\n/)
    .map((line) => line.trim().replace(/^[-•*]\s*/, ""))
    .filter(Boolean);
  const details = lines.length === 1 ? lines[0] : lines.map((line) => `• ${line}`).join("\n");

  const body = [
    greeting,
    template.opening[tone],
    details,
    template.closing[tone],
    `${EMAIL_SIGN_OFFS[tone]}${sender ? `\n${sender}` : ""}`,
  ]
    .filter(Boolean)
    .join("\n\n");

  return { subject: template.subject(topic), body };
}

/* ------------------------------------------------------------------ */
/* Business Name Generator                                             */
/* ------------------------------------------------------------------ */

export type BusinessStyle = "modern" | "classic" | "playful" | "minimal" | "compound";

export const BUSINESS_STYLES: { value: BusinessStyle; label: string }[] = [
  { value: "modern", label: "Modern" },
  { value: "classic", label: "Classic" },
  { value: "playful", label: "Playful" },
  { value: "minimal", label: "Minimal" },
  { value: "compound", label: "Compound" },
];

const STYLE_WORDS: Record<Exclude<BusinessStyle, "compound">, { prefixes: string[]; suffixes: string[] }> = {
  modern: {
    prefixes: ["Nova", "Lumen", "Apex", "Kinetic", "Orbit", "Flux", "Vertex", "Pulse", "Echo", "Nimbus"],
    suffixes: ["Labs", "Studio", "Works", "Hub", "Loop", "Forge", "Stack", "Grid"],
  },
  classic: {
    prefixes: ["Royal", "Crown", "Heritage", "Anchor", "Summit", "Regal", "Sterling", "Noble", "Prime", "Oak"],
    suffixes: ["& Co", "House", "Group", "Trading", "Supply", "Mercantile", "Bros", "Company"],
  },
  playful: {
    prefixes: ["Happy", "Bubbly", "Cheeky", "Cozy", "Zippy", "Jolly", "Bright", "Sunny", "Snappy", "Mellow"],
    suffixes: ["Club", "Nest", "Bunch", "Squad", "Barn", "Corner", "Crew", "Box"],
  },
  minimal: {
    prefixes: ["Form", "Plain", "Base", "Core", "Mono", "Pure", "North", "Field", "Line", "Standard"],
    suffixes: ["Co", "Studio", "Lab", "Works", "Supply", "Goods", "House", "Room"],
  },
};

const COMPOUND_PREFIXES = ["Nova", "Bright", "True", "Blue", "Swift", "Apex", "Ember", "North", "Peak", "Prime"];
const COMPOUND_SUFFIXES = ["Labs", "Works", "Hub", "Forge", "Nest", "Loop", "Co", "House"];
const FALLBACK_KEYWORDS = ["Summit", "Harbor", "Maple", "Ember", "Atlas", "Willow", "Beacon", "Cedar"];

function seededRandom(seed: number): () => number {
  let state = (Math.trunc(seed) >>> 0) || 1;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function pick<T>(list: T[], random: () => number): T {
  return list[Math.floor(random() * list.length) % list.length];
}

function titleWord(word: string): string {
  const lower = word.toLowerCase();
  return lower.charAt(0).toUpperCase() + lower.slice(1);
}

/** Split a keyword input into single words, in title case, without repeats. */
export function parseNameKeywords(input: string): string[] {
  const words = input
    .split(/[\s,;/]+/)
    .map((word) => word.replace(/[^A-Za-z0-9]/g, ""))
    .filter(Boolean)
    .slice(0, 8);
  const seen = new Set<string>();
  const result: string[] = [];
  for (const word of words) {
    const title = titleWord(word);
    const key = title.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(title);
  }
  return result;
}

export type BusinessNameInput = {
  keywords: string;
  style: BusinessStyle;
  count: number;
  seed: number;
};

export function generateBusinessNames(input: BusinessNameInput): string[] {
  const keywords = parseNameKeywords(input.keywords);
  const words = keywords.length > 0 ? keywords : FALLBACK_KEYWORDS;
  const style: BusinessStyle = input.style in BUSINESS_STYLES.reduce<Record<string, true>>((map, item) => {
    map[item.value] = true;
    return map;
  }, {})
    ? input.style
    : "modern";
  const count = Math.min(Math.max(Math.round(Number(input.count) || 10), 1), 30);
  const random = seededRandom(input.seed);
  const names: string[] = [];
  const seen = new Set<string>();

  function add(name: string) {
    const clean = name.replace(/\s+/g, " ").trim();
    const key = clean.toLowerCase();
    if (!clean || seen.has(key)) return;
    seen.add(key);
    names.push(clean);
  }

  const pools = style === "compound" ? null : STYLE_WORDS[style];
  const maxAttempts = count * 60;

  for (let attempt = 0; attempt < maxAttempts && names.length < count; attempt += 1) {
    const keyword = pick(words, random);
    const roll = random();

    if (style === "compound") {
      if (roll < 0.4) {
        add(`${pick(COMPOUND_PREFIXES, random)}${keyword}`);
      } else if (roll < 0.75) {
        add(`${keyword}${pick(COMPOUND_SUFFIXES, random)}`);
      } else if (words.length > 1) {
        const others = words.filter((word) => word !== keyword);
        add(`${keyword}${pick(others, random)}`);
      } else {
        add(`${pick(COMPOUND_PREFIXES, random)}${keyword}`);
      }
      continue;
    }

    const pool = pools ?? STYLE_WORDS.modern;
    if (style === "classic") {
      if (roll < 0.35) add(`${keyword} ${pick(pool.suffixes, random)}`);
      else if (roll < 0.65) add(`The ${keyword} ${pick(pool.suffixes, random)}`);
      else add(`${pick(pool.prefixes, random)} ${keyword}`);
    } else if (style === "playful") {
      if (roll < 0.45) add(`${keyword} ${pick(pool.suffixes, random)}`);
      else if (roll < 0.8) add(`${pick(pool.prefixes, random)} ${keyword}`);
      else add(`${pick(pool.prefixes, random)} ${keyword} ${pick(pool.suffixes, random)}`);
    } else if (style === "minimal") {
      if (roll < 0.5) add(`${keyword} ${pick(pool.suffixes, random)}`);
      else if (roll < 0.85) add(`${pick(pool.prefixes, random)} ${keyword}`);
      else add(keyword);
    } else {
      if (roll < 0.45) add(`${pick(pool.prefixes, random)} ${keyword}`);
      else if (roll < 0.85) add(`${keyword} ${pick(pool.suffixes, random)}`);
      else add(keyword);
    }
  }

  return names;
}

/* ------------------------------------------------------------------ */
/* Slogan Generator                                                    */
/* ------------------------------------------------------------------ */

export type SloganTone = "professional" | "playful" | "bold" | "luxury";

export const SLOGAN_TONES: { value: SloganTone; label: string }[] = [
  { value: "professional", label: "Professional" },
  { value: "playful", label: "Playful" },
  { value: "bold", label: "Bold" },
  { value: "luxury", label: "Luxury" },
];

const SLOGAN_TEMPLATES: Record<SloganTone, ((brand: string, keyword: string) => string)[]> = {
  professional: [
    (b, k) => `${b}. Built for ${k}.`,
    (_b, k) => `The smarter way to ${k}.`,
    (b, k) => `${b}: ${k}, done right.`,
    (_b, k) => `Reliable ${k}, every time.`,
    (_b, k) => `Where ${k} meets precision.`,
    (b, k) => `${b}. Your partner in ${k}.`,
    (_b, k) => `Simple ${k}. Serious results.`,
    (_b, k) => `Trusted ${k} for modern teams.`,
    (b, k) => `${b}. Making ${k} easier.`,
    (_b, k) => `Clear ${k}. Confident decisions.`,
  ],
  playful: [
    (b, k) => `${k}? ${b} has it.`,
    (b, k) => `More ${k}. Less worry. ${b}.`,
    (b, k) => `${b}. Because ${k} should be fun.`,
    (_b, k) => `Say hello to happier ${k}.`,
    (_b, k) => `Big smiles. Better ${k}.`,
    (_b, k) => `${k}, but make it fun.`,
    (_b, k) => `Good ${k}, great vibes.`,
    (b, k) => `${b}. Your new favorite ${k}.`,
    (_b, k) => `Seriously good ${k}. Seriously.`,
    (b, k) => `Small joy, big ${k}. ${b}.`,
  ],
  bold: [
    (b, k) => `${b}. Own ${k}.`,
    (b, k) => `No shortcuts. Just ${k}. ${b}.`,
    (b, k) => `${k} without limits. ${b}.`,
    (b, _k) => `Think bigger. ${b}.`,
    (_b, k) => `Stop settling for average ${k}.`,
    (b, _k) => `${b}. Built to lead.`,
    (_b, k) => `Make ${k} impossible to ignore.`,
    (b, k) => `${k}, redefined. ${b}.`,
    (_b, k) => `Bold ${k}. Real results.`,
    (b, _k) => `Lead the way. ${b}.`,
  ],
  luxury: [
    (b, k) => `${b}. The art of ${k}.`,
    (b, k) => `Refined ${k}, by ${b}.`,
    (_b, k) => `Where ${k} becomes an experience.`,
    (_b, k) => `Crafted ${k}. Timeless style.`,
    (b, _k) => `${b}. Elegance in every detail.`,
    (_b, k) => `The finer side of ${k}.`,
    (_b, k) => `Exceptional ${k}, quietly delivered.`,
    (b, _k) => `${b}. For those who choose better.`,
    (_b, k) => `A new standard for ${k}.`,
    (b, k) => `Timeless ${k}. Unmistakably ${b}.`,
  ],
};

export type SloganInput = {
  brand: string;
  keyword: string;
  tone: SloganTone;
  count: number;
  seed: number;
};

export function generateSlogans(input: SloganInput): string[] {
  const brand = input.brand.trim() || "Your Brand";
  const keyword = input.keyword.trim() || "quality";
  const tone: SloganTone = input.tone in SLOGAN_TEMPLATES ? input.tone : "professional";
  const templates = SLOGAN_TEMPLATES[tone];
  const count = Math.min(Math.max(Math.round(Number(input.count) || 8), 1), templates.length);
  const random = seededRandom(input.seed);

  /* Shuffle the templates so each round starts from a different place. */
  const order = templates.map((_, index) => index);
  for (let i = order.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }

  return order.slice(0, count).map((index) => templates[index](brand, keyword));
}
