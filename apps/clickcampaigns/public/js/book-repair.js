// Chapter ending checks shared by the Book Builder repair panel.
// Pure functions so they can be tested outside the browser.

const TERMINAL = /[.!?…]["'”’)\]]*$/;
// An ellipsis is a trailing-off, not an ending — and it is how a word cut off
// mid-way reaches us from the source manuscript (“…the edges of the infirma…”).
const ELLIPSIS = /(?:\.{3,}|…)["'”’)\]]*$/;
const openEnded = (text) => !TERMINAL.test(text) || ELLIPSIS.test(text);
const SCENE = /^((\*\s*){3,}|---+|#{1,3}\s.*)$/;

export function splitBlocks(body) {
  return String(body || "")
    .replace(/\r\n?/g, "\n")
    .trim()
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter(Boolean);
}

function lastProseIndex(blocks) {
  for (let i = blocks.length - 1; i >= 0; i -= 1) {
    if (!blocks[i]) continue;
    if (SCENE.test(blocks[i])) continue;
    return i;
  }
  return -1;
}

export function lastParagraph(body) {
  const blocks = splitBlocks(body);
  const index = lastProseIndex(blocks);
  return index === -1 ? "" : blocks[index].replace(/\s+/g, " ").trim();
}

export function endingIssue(section) {
  const body = String(section?.body || "");
  if (!body.trim()) return null;
  const blocks = splitBlocks(body);
  const index = lastProseIndex(blocks);
  if (index === -1) return null;
  const paragraph = blocks[index].replace(/\s+/g, " ").trim();
  if (!paragraph || !openEnded(paragraph)) return null;

  let reason = "The last sentence stops in the middle.";
  if (ELLIPSIS.test(paragraph)) reason = "The chapter trails off on an ellipsis instead of ending.";
  else if (/[,;:—–-]$/.test(paragraph)) reason = "The last sentence trails off on a comma or dash.";
  else if (/["“]$/.test(paragraph)) reason = "A quotation is left open at the end.";
  else if (/[a-z]$/.test(paragraph)) reason = "The chapter cuts off mid-word or mid-sentence.";

  return {
    index,
    paragraph,
    reason,
    tail: paragraph.slice(-220),
    words: paragraph.split(/\s+/).filter(Boolean).length,
  };
}

const DANGLING = new Set(
  ("a an the and but or nor so yet for of to in on at by with from as if than that which who whom whose " +
    "is are was were be been being am it its he she they we you i my his her their our your " +
    "had has have do does did not no nor very just then when while because after before into over under")
    .split(" ")
);

function appendStop(text) {

  let out = String(text || "").trim().replace(/[,;:—–\-\s]+$/, "");
  if (!out) return "";
  if (!/[.!?…]$/.test(out)) {
    if (/["'”’)\]]$/.test(out)) out = out.replace(/(["'”’)\]]+)$/, ".$1");
    else out = `${out}.`;
  }
  if ((out.match(/“/g) || []).length > (out.match(/”/g) || []).length) out += "”";
  if ((out.match(/"/g) || []).length % 2 === 1) out += '"';
  return out;
}

const CLAUSE = /(?:,(?:["'”’)\]]*)\s|\s(?:and|but|so|because|while|as|when|which|that|who|where|then)\s)/gi;

function clauseCut(text) {
  let cut = -1;
  for (const match of text.matchAll(CLAUSE)) {
    if (text.slice(0, match.index).trim().split(/\s+/).length >= 5) cut = match.index;
  }
  return cut;
}

// Returns the tidied last paragraph, or null when the paragraph is a bare
// fragment that cannot be closed without inventing words.
function closeParagraph(paragraph) {
  const text = String(paragraph || "").replace(/\s+/g, " ").trim();
  if (!text) return null;
  if (!openEnded(text)) return text;

  // Keep everything up to the last complete sentence.
  const re = /[.!?…]["'”’)\]]*(?=\s|$)/g;
  let end = -1;
  let match;
  while ((match = re.exec(text))) end = match.index + match[0].length;
  if (end > 0) return text.slice(0, end).trim();

  // No complete sentence: end the last full clause instead.
  const cut = clauseCut(text);
  if (cut > 0) return appendStop(text.slice(0, cut));

  // A couple of stray words cannot carry an ending; callers drop the block
  // and close the paragraph before it instead.
  if (text.split(" ").length < 8) return null;

  // Otherwise drop the words that cannot end a sentence.
  const words = text.split(" ");
  while (words.length > 4) {
    const word = words[words.length - 1].toLowerCase().replace(/[^a-z']/g, "");
    if (!DANGLING.has(word)) break;
    words.pop();
  }
  return appendStop(words.join(" "));
}

// Returns the whole chapter body with its unfinished ending closed. Falls back
// through the final paragraphs when the last one is only a fragment.
export function cleanEnding(body) {
  const original = String(body || "");
  const blocks = splitBlocks(original);
  let removed = 0;
  let changed = false;

  for (let index = lastProseIndex(blocks); index !== -1; index = lastProseIndex(blocks)) {
    const before = blocks[index];
    if (!openEnded(before)) break;
    const after = closeParagraph(before);
    if (after && after !== before) {
      blocks[index] = after;
      removed += Math.max(0, before.length - after.length);
      changed = true;
      break;
    }
    removed += before.length;
    blocks.splice(index, 1);
    changed = true;
  }

  if (!changed) return { body: original, changed: false, removed: 0 };
  return {
    body: blocks.length ? blocks.join("\n\n") : original,
    changed: blocks.length > 0,
    removed,
  };
}

export function replaceLastParagraph(body, paragraph) {
  const blocks = splitBlocks(body);
  const index = lastProseIndex(blocks);
  if (index === -1) return String(body || "");
  blocks[index] = String(paragraph || "").trim();
  return blocks.join("\n\n");
}

export function needsEndingFix(section) {
  return Boolean(endingIssue(section));
}
