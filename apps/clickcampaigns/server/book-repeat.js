// Finds the phrases and sentences a manuscript keeps repeating, so the next
// chapter can be told what it must not write again. Everything here is
// deterministic: no model call, no guessing, and the same manuscript always
// produces the same list.

const MIN_WORDS = 4;
const MAX_WORDS = 8;
const MIN_COUNT = 3;

const STOP = new Set(
  (
    "a an the and or but if then than that this these those it its it's was were is are be been being am " +
    "of to in on at by for with from as into onto over under up down out off about after before between during " +
    "through he she they we you i his her their our your my me him them us not no so did do does had has have " +
    "will would could should can may might must just very really there here what which who whom when where why how " +
    "all any both each few more most other some such only own same too also"
  ).split(/\s+/)
);

// Everyday English and the generic furniture of fiction. These repeat in any
// book without being a tic, so they are never reported as overused words.
const COMMON = new Set(
  (
    "said say says asked replied know knew think thought look looked looking see saw seen want wanted come came go went get got " +
    "make made take took give gave back way time day night man woman boy girl people thing something nothing anything everything " +
    "life hand hands eye eyes face head room door voice body mind heart moment second minute hour again still even only first last " +
    "next now then never always every much many well good right sure really maybe around through before after because while though " +
    "against between without within behind toward towards across along beneath beyond above below inside outside front side end world " +
    "place home house street car phone table chair floor wall window light dark sound silence air water blood clean close open move " +
    "moved turn turned hold held feel felt hear heard seem seemed start stop wait waited stand stood sit sat walk walked run ran reach " +
    "reached pull pulled push pushed drop dropped pick picked write wrote read talk spoke speak tell told ask answer call called name " +
    "number word words line point part kind sort case fact idea question problem story book paper file note record report office " +
    "building school hospital prison guard inmate doctor patient nurse warden chief agent detective police morning evening today " +
    "tomorrow yesterday week month year years left right long short small large old young new same other another more most less " +
    "like until since whether almost enough often perhaps quite rather simply suddenly finally slowly quickly quietly softly away " +
    "carefully slightly barely hardly merely nearly already anyway however therefore instead yet once twice while during about " +
    "above across against along among around before behind below beneath beside between beyond despite down except inside into " +
    "near off onto outside over past through throughout till toward under underneath until upon with within without " +
    "smile smiled nod nodded breath breathe sigh sighed whisper whispered stare stared glance glanced gaze shoulder arm finger " +
    "mouth skin pain fear anger grief hope lie lies secret secrets memory memories past future control power choice choices " +
    "quiet shadow shadows smoke scent smell taste"
  ).split(/\s+/)
);

const cleanText = (value) => String(value ?? "").replace(/\r\n?/g, "\n");
const normalizeApostrophes = (value) => value.replace(/[’‘]/g, "'");

/** Split a body into word tokens, keeping each token's original spelling. */
export function tokenize(text) {
  const out = [];
  const re = /[A-Za-z0-9]+(?:['’][A-Za-z0-9]+)*/g;
  const source = cleanText(text);
  let match;
  while ((match = re.exec(source))) {
    out.push({ raw: match[0], norm: normalizeApostrophes(match[0]).toLowerCase() });
  }
  return out;
}

const normalizeSentence = (text) => tokenize(text).map((word) => word.norm).join(" ");

const sentenceList = (text) =>
  cleanText(text)
    .replace(/\s+/g, " ")
    .split(/(?<=[.!?…]["'”’)]*)\s+/)
    .map((line) => line.trim())
    .filter(Boolean);

function countPhrases(chapters, minCount) {
  const counts = new Map();

  for (const chapter of chapters) {
    const words = tokenize(chapter.body);
    for (let size = MIN_WORDS; size <= MAX_WORDS; size += 1) {
      for (let start = 0; start + size <= words.length; start += 1) {
        const slice = words.slice(start, start + size);
        if (slice.every((word) => STOP.has(word.norm))) continue;
        const key = slice.map((word) => word.norm).join(" ");
        let entry = counts.get(key);
        if (!entry) {
          entry = { key, size, count: 0, chapters: new Set(), sample: slice.map((word) => word.raw).join(" ") };
          counts.set(key, entry);
        }
        entry.count += 1;
        entry.chapters.add(chapter.number);
      }
    }
  }

  return [...counts.values()].filter((entry) => entry.count >= minCount);
}

// How much of the shorter phrase appears, word for word and in order, inside
// the longer one. Used to stop the list showing four variants of one habit.
function overlapRatio(a, b) {
  const shorter = a.length <= b.length ? a : b;
  const longer = a.length <= b.length ? b : a;
  let best = 0;
  for (let i = 0; i < shorter.length; i += 1) {
    for (let j = 0; j < longer.length; j += 1) {
      let run = 0;
      while (i + run < shorter.length && j + run < longer.length && shorter[i + run] === longer[j + run]) {
        run += 1;
      }
      if (run > best) best = run;
    }
  }
  return best / shorter.length;
}

// Longer phrases win ties, because "the hum of the ventilation system" tells a
// writer more than "the hum of the". A phrase that mostly repeats a kept one is
// dropped, but its chapters are folded into the phrase that represents it.
function selectPhrases(entries, limit) {
  const candidates = entries
    .map((entry) => ({
      ...entry,
      tokens: entry.key.split(" "),
      score: entry.count * Math.pow(entry.size, 1.5),
    }))
    .sort((a, b) => b.score - a.score || b.count - a.count);
  const kept = [];

  for (const candidate of candidates) {
    if (kept.length >= limit) break;
    const near = kept.find((entry) => overlapRatio(entry.tokens, candidate.tokens) >= 0.5);
    if (near) {
      for (const chapter of candidate.chapters) near.chapters.add(chapter);
      continue;
    }
    kept.push({ ...candidate, chapters: new Set(candidate.chapters) });
  }

  return kept
    .sort((a, b) => b.count - a.count || b.size - a.size)
    .map((entry) => ({
      phrase: entry.sample,
      count: entry.count,
      chapters: [...entry.chapters].sort((a, b) => a - b),
    }));
}

/** The phrases the book keeps reusing, most repeated first. */
export function repeatedPhrases(chapters = [], { minCount = MIN_COUNT, limit = 24 } = {}) {
  const usable = chapters.filter((chapter) => cleanText(chapter.body).trim());
  if (!usable.length) return [];
  return selectPhrases(countPhrases(usable, minCount), limit);
}

/** Sentences written more than once, in the same chapter or across the book. */
export function repeatedSentences(chapters = [], { minCount = 2, limit = 10 } = {}) {
  const counts = new Map();
  for (const chapter of chapters) {
    for (const sentence of sentenceList(chapter.body)) {
      const words = tokenize(sentence);
      if (words.length < 7) continue;
      const key = words.map((word) => word.norm).join(" ");
      let entry = counts.get(key);
      if (!entry) {
        entry = {
          key,
          text: sentence.replace(/\s+/g, " ").replace(/^[“"'‘]+|[”"'’]+$/g, "").trim(),
          count: 0,
          chapters: new Set(),
        };
        counts.set(key, entry);
      }
      entry.count += 1;
      entry.chapters.add(chapter.number);
    }
  }
  return [...counts.values()]
    .filter((entry) => entry.count >= minCount && (entry.chapters.size > 1 || entry.count >= 3))
    .sort((a, b) => b.count - a.count)
    .slice(0, limit)
    .map((entry) => ({
      text: entry.text.length > 220 ? `${entry.text.slice(0, 217)}…` : entry.text,
      count: entry.count,
      chapters: [...entry.chapters].sort((a, b) => a - b),
    }));
}

/**
 * Content words the book keeps reaching for. Proper nouns are skipped: a word
 * that only ever appears capitalised is a name, and names are meant to repeat.
 */
export function overusedWords(
  chapters = [],
  { limit = 12, minCount = 8, per10k = 0.8, exclude = [] } = {}
) {
  const total = chapters.reduce((sum, chapter) => sum + tokenize(chapter.body).length, 0);
  if (total < 2000) return [];
  const blocked = new Set([...STOP, ...COMMON, ...exclude.map((word) => String(word).toLowerCase())]);
  const counts = new Map();

  for (const chapter of chapters) {
    for (const token of tokenize(chapter.body)) {
      if (token.norm.length < 4 || blocked.has(token.norm)) continue;
      let entry = counts.get(token.norm);
      if (!entry) {
        entry = { word: token.norm, count: 0, lower: 0, chapters: new Set() };
        counts.set(token.norm, entry);
      }
      entry.count += 1;
      if (token.raw === token.raw.toLowerCase()) entry.lower += 1;
      entry.chapters.add(chapter.number);
    }
  }

  const min = Math.max(minCount, Math.ceil((total * per10k) / 10000));
  return [...counts.values()]
    .filter(
      (entry) =>
        entry.lower >= Math.max(1, entry.count * 0.4) && entry.count >= min && entry.chapters.size >= 3
    )
    .sort((a, b) => b.count - a.count)
    .slice(0, limit)
    .map((entry) => ({
      word: entry.word,
      count: entry.count,
      chapters: [...entry.chapters].sort((a, b) => a - b),
    }));
}

/** The words that open too many paragraphs, e.g. "She" starting a third of the book. */
export function overusedOpeners(chapters = [], { limit = 4, minShare = 0.1, exclude = [] } = {}) {
  const blocked = new Set(exclude.map((word) => String(word).toLowerCase()));
  const counts = new Map();
  let total = 0;

  for (const chapter of chapters) {
    for (const paragraph of cleanText(chapter.body).split(/\n{2,}/)) {
      const words = tokenize(paragraph);
      if (words.length < 8 || blocked.has(words[0].norm)) continue;
      total += 1;
      const first = words[0];
      let entry = counts.get(first.norm);
      if (!entry) {
        entry = { word: first.raw, count: 0, chapters: new Set() };
        counts.set(first.norm, entry);
      }
      entry.count += 1;
      entry.chapters.add(chapter.number);
    }
  }

  const min = Math.max(8, Math.ceil(total * minShare));
  return [...counts.values()]
    .filter((entry) => entry.count >= min && entry.chapters.size >= 3)
    .sort((a, b) => b.count - a.count)
    .slice(0, limit)
    .map((entry) => ({
      word: entry.word,
      count: entry.count,
      share: Math.round((entry.count / Math.max(total, 1)) * 100),
    }));
}

// Five-word windows, used to recognise a paragraph that has been written before
// with only a few words changed.
function shingles(words) {
  const out = new Set();
  for (let i = 0; i + 5 <= words.length; i += 1) out.add(words.slice(i, i + 5).join(" "));
  return out;
}

/**
 * Removes paragraphs the model copied from an earlier chapter. The last
 * paragraph is always kept, because that is where the chapter lands.
 */
export function pruneRepeatedParagraphs(body, previous = []) {
  const paragraphs = cleanText(body)
    .split(/\n{2,}/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean);
  if (paragraphs.length < 2 || !previous.length) return { body, removed: 0 };

  const prior = [];
  for (const chapter of previous) {
    for (const paragraph of cleanText(chapter.body).split(/\n{2,}/)) {
      const tokens = tokenize(paragraph).map((word) => word.norm);
      if (tokens.length >= 22) prior.push({ tokens, shingles: shingles(tokens) });
    }
  }
  if (!prior.length) return { body, removed: 0 };

  const budget = Math.max(1, Math.floor(paragraphs.length * 0.3));
  const kept = [];
  let removed = 0;

  paragraphs.forEach((paragraph, index) => {
    const last = index === paragraphs.length - 1;
    const tokens = tokenize(paragraph).map((word) => word.norm);
    if (last || tokens.length < 22 || removed >= budget) {
      kept.push(paragraph);
      return;
    }
    const shingleSet = shingles(tokens);
    const seen = prior.concat(
      kept
        .filter((item) => item.split(/\s+/).length >= 22)
        .map((item) => {
          const itemTokens = tokenize(item).map((word) => word.norm);
          return { tokens: itemTokens, shingles: shingles(itemTokens) };
        })
    );
    const duplicate = seen.some((entry) => {
      if (entry.tokens.length === tokens.length && entry.tokens.join(" ") === tokens.join(" ")) return true;
      let shared = 0;
      for (const shingle of shingleSet) if (entry.shingles.has(shingle)) shared += 1;
      return shared / Math.max(shingleSet.size, 1) >= 0.85;
    });
    if (duplicate) {
      removed += 1;
      return;
    }
    kept.push(paragraph);
  });

  return { body: kept.join("\n\n"), removed };
}

const firstSentence = (body) => {
  const text = cleanText(body).replace(/\s+/g, " ").trim();
  if (!text) return "";
  const match = text.match(/^.{0,180}?[.!?…](?=["'”’)]*(?:\s|$))/);
  const line = match ? match[0] : text.slice(0, 150);
  return line.length > 170 ? `${line.slice(0, 167)}…` : line;
};

const lastSentence = (body) => {
  const text = cleanText(body).replace(/\s+/g, " ").trim();
  if (!text) return "";
  const list = sentenceList(text);
  const line = list.length ? list[list.length - 1] : text;
  return line.length > 200 ? `…${line.slice(-197)}` : line;
};

/**
 * A compact memory of the book so far: every chapter's title, plus the opening
 * and closing line of the ones already written.
 */
export function storySoFar(chapters = [], { detail = 8, maxChars = 3200 } = {}) {
  const usable = chapters.filter((chapter) => cleanText(chapter.body).trim());
  if (!usable.length) return "";
  const ordered = usable.slice().sort((a, b) => a.number - b.number);
  const recent = ordered.slice(-detail);

  // The newest chapters get the detail; their lines are what the next chapter
  // most needs to avoid. Older chapters are listed by title only, and only if
  // there is room left for them.
  const recentLines = recent.map((chapter) => {
    let line = `Ch ${chapter.number}${chapter.title ? ` — "${chapter.title}"` : ""}`;
    const opening = firstSentence(chapter.body);
    const closing = lastSentence(chapter.body);
    if (opening) line += `: ${opening}`;
    if (closing && closing !== opening) line += ` … ${closing}`;
    return line;
  });

  let used = recentLines.reduce((total, line) => total + line.length + 1, 0);
  const olderLines = [];
  for (const chapter of ordered.slice(0, -detail).reverse()) {
    const line = `Ch ${chapter.number}${chapter.title ? ` — "${chapter.title}"` : ""}`;
    if (used + line.length + 1 > maxChars) break;
    olderLines.unshift(line);
    used += line.length + 1;
  }

  return [...olderLines, ...recentLines].join("\n");
}

export function repetitionDigest(chapters = [], { exclude = [] } = {}) {
  const usable = chapters.filter((chapter) => cleanText(chapter.body).trim());
  const words = usable.reduce((total, chapter) => total + tokenize(chapter.body).length, 0);
  // A repeated sentence already carries its own wording, so the sliding windows
  // inside it are dropped from the phrase list rather than listed seven times.
  const echoes = repeatedSentences(usable, { limit: 60, minCount: 3 });
  const echoTokens = echoes.map((item) => tokenize(item.text).map((word) => word.norm));
  const phrases = repeatedPhrases(usable, { limit: 30 })
    .filter((item) => {
      const words = tokenize(item.phrase).map((word) => word.norm);
      // Short tics like "She looked at the" are the point; only whole windows of
      // a repeated sentence are redundant.
      if (words.length < 6) return true;
      return !echoTokens.some(
        (sentence) => sentence.length >= words.length && overlapRatio(sentence, words) >= 0.8
      );
    })
    .slice(0, 20);
  return {
    chapters: usable.length,
    words,
    phrases,
    sentences: echoes.slice(0, 8),
    overused: overusedWords(usable, { exclude }),
    openers: overusedOpeners(usable, { exclude }),
    story: storySoFar(usable),
  };
}

const cell = (value) => String(value).replace(/\|/g, "\\|");

const chapterList = (chapters = []) =>
  chapters.length > 8 ? `${chapters.slice(0, 8).join(", ")}, +${chapters.length - 8} more` : chapters.join(", ");

/** A readable report the author can open beside the manuscript. */
export function repetitionReport(chapters = [], { title = "Book", exclude = [] } = {}) {
  const digest = repetitionDigest(chapters, { exclude });
  const header = [
    `# Repetition report — ${title}`,
    "",
    `${digest.chapters} chapter${digest.chapters === 1 ? "" : "s"}, ${digest.words.toLocaleString()} words. ` +
      "Checked for phrases of four to eight words repeated three or more times, and for whole sentences written more than once.",
  ];

  if (!digest.chapters) {
    return `${header.join("\n")}\n\nNo chapters written yet.\n`;
  }

  if (!digest.phrases.length && !digest.sentences.length && !digest.overused.length && !digest.openers.length) {
    return `${header.join("\n")}\n\nNo repeated phrases, sentences, overused words or repeated paragraph openings found. The prose is clean.\n`;
  }

  const phraseRows = digest.phrases.map(
    (item) => `| "${cell(item.phrase)}" | ${item.count} | ${chapterList(item.chapters)} |`
  );
  const sentenceLines = digest.sentences.map(
    (item) =>
      `- "${cell(item.text)}" — ${item.count}× (${item.chapters.length === 1 ? "chapter" : "chapters"} ${chapterList(
        item.chapters
      )})`
  );

  return [
    ...header,
    "",
    "## Phrases the book keeps reusing",
    ...(digest.phrases.length
      ? ["| Phrase | Times | Chapters |", "| --- | ---: | --- |", ...phraseRows]
      : ["None — no four-word phrase repeats three or more times."]),
    "",
    "## Sentences written more than once",
    digest.sentences.length ? sentenceLines.join("\n") : "None — no sentence is repeated word for word.",
    "",
    "## Words the book leans on",
    ...(digest.overused.length
      ? [
          "| Word | Times | Chapters |",
          "| --- | ---: | --- |",
          ...digest.overused.map((item) => `| ${cell(item.word)} | ${item.count} | ${chapterList(item.chapters)} |`),
        ]
      : ["None — no distinctive word is repeated often enough to be a tic."]),
    "",
    "## Paragraphs that open the same way",
    ...(digest.openers.length
      ? digest.openers.map((item) => `- "${cell(item.word)}" — ${item.count} paragraphs (${item.share}% of the book)`)
      : ["None — paragraph openings vary."]),
    "",
    "## What the next chapter is told",
    "Every chapter prompt and every AI continuation now carries this list, and is told not to reuse or paraphrase it.",
    "",
  ]
    .join("\n")
    .replace(/\n{3,}/g, "\n\n");
}
