import test from "node:test";
import assert from "node:assert/strict";
import {
  applyGrammarFixes,
  checkGrammar,
  generateBusinessNames,
  generateEmail,
  generateSlogans,
  paraphrase,
  summarizeText,
  topicFrom,
} from "../src/lib/writing-tools.ts";

test("grammar checker finds and fixes misspellings", () => {
  const text = "Teh cat sat on teh mat.";
  const issues = checkGrammar(text);
  assert.equal(issues.filter((issue) => issue.kind === "spelling").length, 2);
  assert.equal(applyGrammarFixes(text, issues), "The cat sat on the mat.");
});

test("grammar checker fixes spacing, articles, pronoun and final period", () => {
  const text = "i has  a apple";
  const fixed = applyGrammarFixes(text);
  assert.equal(fixed, "I has an apple.");
});

test("grammar checker fixes spaces around punctuation", () => {
  const text = "Hello ,world! This is fine.";
  assert.equal(applyGrammarFixes(text), "Hello, world! This is fine.");
});

test("grammar checker finds repeated words and wordy phrases", () => {
  const text = "The the report is due in order to win.";
  const issues = checkGrammar(text);
  assert.ok(issues.some((issue) => issue.kind === "grammar"));
  assert.ok(issues.some((issue) => issue.kind === "style"));
  assert.equal(applyGrammarFixes(text), "The report is due to win.");
});

test("grammar checker keeps correct text clean", () => {
  assert.deepEqual(checkGrammar("The quick brown fox jumps over the lazy dog."), []);
  assert.deepEqual(checkGrammar("   "), []);
});

test("grammar checker accepts a university and an hour", () => {
  assert.deepEqual(checkGrammar("She has a university plan and an hour to spare."), []);
});

test("summarizer keeps the most important sentences in order", () => {
  const text =
    "Coffee is one of the most popular drinks in the world. " +
    "Many people drink coffee every morning to start their day. " +
    "The sun rose over the quiet hills and the birds sang. " +
    "Coffee beans are grown in warm climates around the equator. " +
    "Baristas grind the beans and brew them with hot water. " +
    "A red bicycle leaned against the old wooden fence.";
  const result = summarizeText(text, 0.5);

  assert.equal(result.originalSentences, 6);
  assert.equal(result.summarySentences, 3);
  assert.ok(result.reduction > 0);
  const sentences = result.summary.split(/(?<=\.)\s+/);
  assert.equal(sentences.length, 3);
  const first = text.indexOf(sentences[0]);
  const last = text.indexOf(sentences[2]);
  assert.ok(first >= 0 && last > first);
  assert.ok(result.summary.toLowerCase().includes("coffee"));
});

test("summarizer returns short text unchanged", () => {
  const result = summarizeText("Only one sentence here.", 0.3);
  assert.equal(result.summary, "Only one sentence here.");
  assert.equal(result.reduction, 0);
  assert.equal(summarizeText("", 0.3).summary, "");
});

test("paraphrase swaps words and keeps capital letters", () => {
  const text = "We use this good tool to help teams.";
  const standard = paraphrase(text, "standard", 0);
  assert.notEqual(standard, text);
  assert.match(standard, /^We /);

  const formal = paraphrase("We use this tool to help teams.", "formal");
  assert.match(formal, /utilize/);
  assert.match(formal, /assist/);

  const simple = paraphrase("We utilize numerous tools.", "simple");
  assert.match(simple, /use/);
  assert.match(simple, /many/);
});

test("paraphrase gives a different result for the next variant", () => {
  const text = "Bright teams build good things and help many people.";
  assert.notEqual(paraphrase(text, "standard", 0), paraphrase(text, "standard", 1));
  assert.equal(paraphrase("", "standard", 0), "");
});

test("email generator builds a subject and all parts of the message", () => {
  const draft = generateEmail({
    purpose: "meeting",
    tone: "formal",
    recipient: "Ana",
    sender: "Sam",
    points: "Project kickoff\nBudget review",
  });
  assert.match(draft.subject, /^Meeting request: Project kickoff/);
  assert.match(draft.body, /^Dear Ana,/);
  assert.match(draft.body, /• Project kickoff/);
  assert.match(draft.body, /• Budget review/);
  assert.match(draft.body, /Best regards,\nSam$/);
});

test("email generator handles no recipient and no points", () => {
  const draft = generateEmail({ purpose: "thanks", tone: "friendly", points: "" });
  assert.match(draft.subject, /^Thank you for your help$/);
  assert.match(draft.body, /^Hello,/);
  assert.ok(!draft.body.includes("•"));
});

test("topicFrom takes the first line and shortens it", () => {
  assert.equal(topicFrom("\n- Pricing question?\nMore", "fallback"), "Pricing question");
  assert.equal(topicFrom("", "fallback"), "fallback");
  assert.ok(topicFrom("a ".repeat(60), "fallback").length <= 53);
});

test("business name generator returns unique names with the keyword", () => {
  const names = generateBusinessNames({ keywords: "coffee, bakery", style: "classic", count: 10, seed: 1 });
  assert.equal(names.length, 10);
  assert.equal(new Set(names.map((name) => name.toLowerCase())).size, 10);
  for (const name of names) {
    assert.match(name.toLowerCase(), /coffee|bakery/);
  }
});

test("business names change with the seed and support compound style", () => {
  const first = generateBusinessNames({ keywords: "coffee", style: "compound", count: 8, seed: 1 });
  const second = generateBusinessNames({ keywords: "coffee", style: "compound", count: 8, seed: 2 });
  assert.equal(first.length, 8);
  assert.notDeepEqual(first, second);
  for (const name of first) {
    assert.match(name.toLowerCase(), /coffee/);
    assert.ok(!name.includes(" "));
  }
});

test("business name generator works without keywords", () => {
  const names = generateBusinessNames({ keywords: "", style: "modern", count: 6, seed: 3 });
  assert.equal(names.length, 6);
});

test("slogan generator returns unique slogans with brand or keyword", () => {
  const slogans = generateSlogans({ brand: "Northwind", keyword: "coffee", tone: "bold", count: 8, seed: 3 });
  assert.equal(slogans.length, 8);
  assert.equal(new Set(slogans).size, 8);
  for (const slogan of slogans) {
    assert.match(slogan.toLowerCase(), /northwind|coffee/);
  }
});

test("slogans change with the seed and use fallback text", () => {
  const first = generateSlogans({ brand: "Northwind", keyword: "coffee", tone: "luxury", count: 5, seed: 1 });
  const second = generateSlogans({ brand: "Northwind", keyword: "coffee", tone: "luxury", count: 5, seed: 4 });
  assert.notDeepEqual(first, second);

  const fallback = generateSlogans({ brand: "", keyword: "", tone: "playful", count: 4, seed: 1 });
  assert.equal(fallback.length, 4);
  assert.ok(fallback.every((slogan) => slogan.includes("Your Brand") || slogan.includes("quality")));
});
