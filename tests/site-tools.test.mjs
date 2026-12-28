import test from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_CHATBOT,
  analyzeHtml,
  analyzePixels,
  answerMessage,
  buildChatbotDemoHtml,
  buildChatbotEmbed,
  createTtlCache,
  detectIntent,
  filterKeywords,
  generateKeywordIdeas,
  keywordsToCsv,
  matchRule,
  normalizeHttpUrl,
  normalizeKeywords,
  organizeKeywords,
  sanitizeConfig,
  scoreSpeed,
  thumbnailDimensionsCheck,
  wordCount,
} from "../src/lib/site-tools.ts";

/* ------------------------------------------------------------------ */
/* Chatbot                                                             */
/* ------------------------------------------------------------------ */

test("normalizeKeywords splits, lowercases and removes duplicates", () => {
  assert.deepEqual(normalizeKeywords("Price, COST, how  much, price"), ["price", "cost", "how much"]);
  assert.deepEqual(normalizeKeywords(["Open", "hours", ""]), ["open", "hours"]);
  assert.deepEqual(normalizeKeywords(" , ; "), []);
});

test("sanitizeConfig fills defaults and drops empty rules", () => {
  const safe = sanitizeConfig({
    name: "  Helper  ",
    accent: "not-a-colour",
    rules: [
      { keywords: "price, cost", answer: " It costs 10. " },
      { keywords: "", answer: "No keywords" },
      { keywords: "hours", answer: "   " },
    ],
  });
  assert.equal(safe.name, "Helper");
  assert.equal(safe.accent, DEFAULT_CHATBOT.accent);
  assert.equal(safe.welcome, DEFAULT_CHATBOT.welcome);
  assert.equal(safe.rules.length, 1);
  assert.deepEqual(safe.rules[0].keywords, ["price", "cost"]);
  assert.equal(safe.rules[0].answer, "It costs 10.");
  const empty = sanitizeConfig({ rules: [] });
  assert.deepEqual(empty.rules, []);
  assert.equal(sanitizeConfig({ name: "X", accent: "#ABCDEF" }).accent, "#abcdef");
});

test("matchRule picks the rule with the most keyword hits", () => {
  const rules = sanitizeConfig(DEFAULT_CHATBOT).rules;
  assert.equal(matchRule("How much does it cost?", rules)?.id, "rule-1");
  assert.equal(matchRule("What are your opening hours?", rules)?.id, "rule-2");
  assert.equal(matchRule("Do you ship to Canada?", rules)?.id, "rule-3");
  assert.equal(matchRule("Something unrelated", rules), null);
  assert.equal(matchRule("   ", rules), null);
});

test("matchRule breaks ties by rule order", () => {
  const rules = [
    { id: "a", keywords: ["help"], answer: "First" },
    { id: "b", keywords: ["help"], answer: "Second" },
  ];
  const message = "help";
  assert.equal(matchRule(message, rules)?.id, "a");
});

test("matchRule counts more keyword hits over a single hit", () => {
  const rules = [
    { id: "one", keywords: ["shipping"], answer: "One" },
    { id: "two", keywords: ["shipping", "price"], answer: "Two" },
  ];
  const message = "shipping price";
  assert.equal(matchRule(message, rules)?.id, "two");
});

test("answerMessage returns the matched answer or the fallback", () => {
  const config = { ...DEFAULT_CHATBOT };
  assert.match(answerMessage("What is the price?", config), /Starter plan/);
  assert.equal(answerMessage("Tell me a joke", config), DEFAULT_CHATBOT.fallback);
});

test("buildChatbotEmbed escapes script-breaking text and keeps one closing tag", () => {
  const snippet = buildChatbotEmbed({
    name: 'Evil </script><script>alert("x")</script>',
    welcome: "Hello <b>there</b>",
    rules: [{ keywords: "price", answer: "It is </SCRIPT> cheap" }],
  });
  const closing = snippet.split("</script>").length - 1;
  assert.equal(closing, 1);
  assert.ok(snippet.includes("\\u003c/script"));
  assert.ok(snippet.includes("\\u003cscript\\u003e"));
  assert.ok(snippet.includes('"name":"Evil \\u003c/script\\u003e'));
  assert.ok(snippet.startsWith("<!--"));
  assert.ok(snippet.includes("tt-chat-panel"));
  assert.ok(snippet.includes("config.rules"));
});

test("buildChatbotEmbed includes the bot name and custom accent", () => {
  const snippet = buildChatbotEmbed({ name: "Helper Bot", accent: "#059669", rules: [] });
  assert.ok(snippet.includes("Helper Bot"));
  assert.ok(snippet.includes("#059669"));
});

test("buildChatbotDemoHtml escapes HTML in the heading", () => {
  const html = buildChatbotDemoHtml({ name: "<b>Bot</b>", welcome: "Hi <img src=x onerror=1>" });
  assert.ok(html.includes("&lt;b&gt;Bot&lt;/b&gt;"));
  assert.ok(html.includes("Hi &lt;img src=x onerror=1&gt;"));
  assert.ok(html.includes("tt-chat-btn"));
  assert.equal(html.split("</script>").length - 1, 1);
});

/* ------------------------------------------------------------------ */
/* Thumbnail analyzer                                                  */
/* ------------------------------------------------------------------ */

function solid(width, height, r, g, b, a = 255) {
  const out = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < width * height; i += 1) {
    out[i * 4] = r;
    out[i * 4 + 1] = g;
    out[i * 4 + 2] = b;
    out[i * 4 + 3] = a;
  }
  return out;
}

function checkerboard(width, height) {
  const out = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const value = (x + y) % 2 === 0 ? 0 : 255;
      const i = (y * width + x) * 4;
      out[i] = value;
      out[i + 1] = value;
      out[i + 2] = value;
      out[i + 3] = 255;
    }
  }
  return out;
}

test("thumbnailDimensionsCheck reads the shape and size", () => {
  const good = thumbnailDimensionsCheck(1280, 720);
  assert.equal(good.is16by9, true);
  assert.equal(good.isRecommendedSize, true);
  assert.equal(good.aspect, 1.78);
  assert.deepEqual(good.notes, []);

  const fullHd = thumbnailDimensionsCheck(1920, 1080);
  assert.equal(fullHd.is16by9, true);
  assert.equal(fullHd.isRecommendedSize, false);
  assert.ok(fullHd.notes.some((note) => note.includes("1280 × 720")));

  const square = thumbnailDimensionsCheck(1080, 1080);
  assert.equal(square.is16by9, false);
  assert.equal(square.aspect, 1);
  assert.ok(square.notes.some((note) => note.includes("16:9")));

  const tiny = thumbnailDimensionsCheck(320, 180);
  assert.ok(tiny.notes.some((note) => note.includes("small")));
});

test("analyzePixels measures an all-white image", () => {
  const result = analyzePixels(solid(16, 9, 255, 255, 255), 16, 9);
  assert.equal(result.metrics.brightness, 100);
  assert.equal(result.metrics.contrast, 0);
  assert.equal(result.metrics.saturation, 0);
  assert.equal(result.metrics.busyness, 0);
  assert.equal(result.metrics.darkShare, 0);
  assert.equal(result.metrics.lightShare, 100);
  assert.ok(result.tips.some((tip) => /washed out|very bright/i.test(tip)));
  assert.ok(result.tips.some((tip) => /contrast/i.test(tip)));
  assert.ok(result.score < 40);
});

test("analyzePixels measures an all-black image", () => {
  const result = analyzePixels(solid(16, 9, 0, 0, 0), 16, 9);
  assert.equal(result.metrics.brightness, 0);
  assert.equal(result.metrics.darkShare, 100);
  assert.equal(result.metrics.lightShare, 0);
  assert.ok(result.tips.some((tip) => /very dark/i.test(tip)));
});

test("analyzePixels gives full contrast to black and white halves", () => {
  const width = 4;
  const height = 2;
  const pixels = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const value = x < 2 ? 0 : 255;
      const i = (y * width + x) * 4;
      pixels[i] = value;
      pixels[i + 1] = value;
      pixels[i + 2] = value;
      pixels[i + 3] = 255;
    }
  }
  const result = analyzePixels(pixels, width, height);
  assert.equal(result.metrics.brightness, 50);
  assert.equal(result.metrics.contrast, 100);
  assert.equal(result.metrics.darkShare, 50);
  assert.equal(result.metrics.lightShare, 50);
});

test("analyzePixels measures saturation and busyness", () => {
  const red = analyzePixels(solid(8, 8, 255, 0, 0), 8, 8);
  assert.equal(red.metrics.saturation, 100);
  assert.equal(red.metrics.busyness, 0);

  const busy = analyzePixels(checkerboard(16, 9), 16, 9);
  assert.ok(busy.metrics.busyness >= 85, `busyness was ${busy.metrics.busyness}`);
  assert.ok(busy.tips.some((tip) => /busy/i.test(tip)));
});

test("analyzePixels uses the original size for the shape check", () => {
  const scaled = analyzePixels(solid(32, 18, 120, 120, 120), 32, 18, { width: 1280, height: 720 });
  assert.equal(scaled.dimensions.is16by9, true);
  assert.equal(scaled.dimensions.isRecommendedSize, true);
  assert.equal(scaled.dimensions.width, 1280);

  const portrait = analyzePixels(solid(8, 12, 120, 120, 120), 8, 12, { width: 1080, height: 1920 });
  assert.equal(portrait.dimensions.is16by9, false);
  assert.ok(portrait.tips.some((tip) => tip.includes("16:9")));
});

test("analyzePixels rejects pixel data that does not match the size", () => {
  assert.throws(() => analyzePixels(new Uint8ClampedArray(4), 10, 10), /does not match/);
  assert.throws(() => analyzePixels(solid(2, 2, 0, 0, 0), 0, 2), /no pixels/);
});

/* ------------------------------------------------------------------ */
/* Keyword research                                                    */
/* ------------------------------------------------------------------ */

test("detectIntent classifies common keyword shapes", () => {
  assert.equal(detectIntent("how to clean a coffee machine"), "question");
  assert.equal(detectIntent("is a coffee machine worth it?"), "question");
  assert.equal(detectIntent("buy coffee machine"), "transactional");
  assert.equal(detectIntent("coffee machine price near me"), "transactional");
  assert.equal(detectIntent("best coffee machine reviews"), "commercial");
  assert.equal(detectIntent("coffee machine vs espresso machine"), "commercial");
  assert.equal(detectIntent("coffee machine for beginners guide"), "informational");
  assert.equal(detectIntent("coffee machine"), "informational");
  assert.equal(detectIntent(""), "informational");
});

test("generateKeywordIdeas makes unique grouped ideas from a seed", () => {
  const ideas = generateKeywordIdeas("Coffee  Machine");
  assert.ok(ideas.length >= 30);
  assert.ok(ideas.length <= 120);
  const words = new Set(ideas.map((idea) => idea.keyword));
  assert.equal(words.size, ideas.length);
  assert.ok(ideas.some((idea) => idea.keyword === "buy coffee machine" && idea.intent === "transactional"));
  assert.ok(ideas.some((idea) => idea.keyword === "best coffee machine" && idea.intent === "commercial"));
  assert.ok(ideas.some((idea) => idea.keyword === "how to use coffee machine" && idea.intent === "question"));
  assert.ok(ideas.some((idea) => idea.keyword === "coffee machine guide" && idea.intent === "informational"));
  assert.ok(ideas.every((idea) => idea.keyword === idea.keyword.toLowerCase()));
  assert.deepEqual(generateKeywordIdeas("   "), []);
  assert.deepEqual(generateKeywordIdeas("Coffee Machine"), ideas);
});

test("filterKeywords applies intent, include, exclude and sort", () => {
  const list = generateKeywordIdeas("coffee machine");
  const questions = filterKeywords(list, { intent: "question" });
  assert.ok(questions.length > 0);
  assert.ok(questions.every((idea) => idea.intent === "question"));

  const buy = filterKeywords(list, { include: "buy", sort: "az" });
  assert.ok(buy.length >= 3);
  assert.ok(buy.every((idea) => idea.keyword.includes("buy")));
  const sorted = [...buy].map((idea) => idea.keyword);
  assert.deepEqual(sorted, [...sorted].sort((a, b) => a.localeCompare(b)));

  const noBest = filterKeywords(list, { exclude: "best" });
  assert.ok(noBest.every((idea) => !idea.keyword.includes("best") && !idea.keyword.includes("Best")));

  const short = filterKeywords(list, { sort: "shortest" });
  for (let i = 1; i < short.length; i += 1) {
    assert.ok(short[i - 1].keyword.length <= short[i].keyword.length);
  }
});

test("organizeKeywords cleans, dedupes and labels a pasted list", () => {
  const organized = organizeKeywords(`
    1. Best Coffee Machine
    - buy espresso grinder
    * how to clean a grinder?
    best coffee machine
    ;
    coffee machine tips
    coffee machine tips
    ${"x".repeat(150)}
  `);
  const words = organized.map((idea) => idea.keyword);
  assert.equal(new Set(words).size, words.length);
  assert.ok(words.includes("best coffee machine"));
  assert.ok(words.includes("buy espresso grinder"));
  assert.ok(!words.includes("1. best coffee machine"));
  assert.ok(!words.includes("- buy espresso grinder"));
  assert.ok(words.every((word) => word.length <= 120));
  const byWord = Object.fromEntries(organized.map((idea) => [idea.keyword, idea.intent]));
  assert.equal(byWord["best coffee machine"], "commercial");
  assert.equal(byWord["buy espresso grinder"], "transactional");
  assert.equal(byWord["how to clean a grinder?"], "question");
  assert.equal(byWord["coffee machine tips"], "informational");
  assert.equal(organized[0].intent, "informational");
  assert.deepEqual(organizeKeywords(""), []);
});

test("keywordsToCsv writes a header and escapes commas and quotes", () => {
  const csv = keywordsToCsv([
    { keyword: "best coffee machine", intent: "commercial" },
    { keyword: 'coffee, "machine"', intent: "informational" },
  ]);
  const lines = csv.split("\n");
  assert.equal(lines[0], "keyword,intent,words");
  assert.equal(lines[1], "best coffee machine,commercial,3");
  assert.equal(lines[2], '"coffee, ""machine""",informational,2');
  assert.equal(wordCount("  one   two "), 2);
  assert.equal(wordCount(""), 0);
});

/* ------------------------------------------------------------------ */
/* Website speed analyzer                                              */
/* ------------------------------------------------------------------ */

test("normalizeHttpUrl accepts public http and https addresses", () => {
  const good = normalizeHttpUrl("https://example.com/page?x=1#top");
  assert.equal(good.ok, true);
  assert.equal(good.url, "https://example.com/page?x=1");

  const bare = normalizeHttpUrl("example.com");
  assert.equal(bare.ok, true);
  assert.equal(bare.url, "https://example.com/");

  const http = normalizeHttpUrl("http://sub.example.co.uk");
  assert.equal(http.ok, true);
  assert.ok(http.url.startsWith("http://sub.example.co.uk/"));
});

test("normalizeHttpUrl blocks local, private and non-http addresses", () => {
  const blocked = [
    "",
    "localhost",
    "http://localhost:3000/",
    "http://app.localhost/",
    "http://127.0.0.1/",
    "http://127.1/",
    "http://2130706433/",
    "http://10.0.0.5/",
    "http://172.16.0.1/",
    "http://172.31.255.255/",
    "http://192.168.1.10/",
    "http://169.254.169.254/latest/meta-data",
    "http://0.0.0.0/",
    "http://[::1]/",
    "http://[fd00::1]/",
    "http://[fe80::1]/",
    "http://intranet/",
    "http://printer.local/",
    "http://service.internal/",
    "ftp://example.com/",
    "javascript:alert(1)",
    "file:///etc/passwd",
    "not a url at all",
  ];
  for (const value of blocked) {
    const result = normalizeHttpUrl(value);
    assert.equal(result.ok, false, `should block ${JSON.stringify(value)}`);
    assert.ok(result.error.length > 0);
  }
  /* A public address just outside the private ranges is allowed. */
  assert.equal(normalizeHttpUrl("http://172.32.0.1/").ok, true);
  assert.equal(normalizeHttpUrl("http://8.8.8.8/").ok, true);
});

test("analyzeHtml counts scripts, styles, images and inline code", () => {
  const html = `<!doctype html>
  <html><head>
    <title>  My &amp; Test   Page </title>
    <meta name="viewport" content="width=device-width">
    <script src="/a.js"></script>
    <script src="/b.js" defer></script>
    <script src="/c.js" async></script>
    <script type="module" src="/d.js"></script>
    <script src="/e.js"></script>
    <link rel="stylesheet" href="/one.css">
    <link rel="preload" href="/x.woff2">
    <link rel="stylesheet" href="/two.css" media="screen">
    <style>.a{color:red}</style>
    <script>console.log("inline");</script>
  </head><body>
    <!-- <img src="commented.png"> -->
    <img src="1.png"><img src="2.png">
    <iframe src="https://video.example/embed"></iframe>
  </body></html>`;
  const result = analyzeHtml(html);
  assert.equal(result.title, "My & Test Page");
  assert.equal(result.viewport, true);
  assert.equal(result.scriptCount, 6);
  assert.equal(result.blockingScriptCount, 2);
  assert.equal(result.styleCount, 2);
  assert.equal(result.imageCount, 2);
  assert.equal(result.iframeCount, 1);
  assert.equal(result.inlineScriptBytes, 'console.log("inline");'.length);
  assert.equal(result.inlineStyleBytes, ".a{color:red}".length);
});

test("analyzeHtml handles an empty or minimal page", () => {
  const empty = analyzeHtml("");
  assert.equal(empty.title, "");
  assert.equal(empty.viewport, false);
  assert.equal(empty.scriptCount, 0);
  assert.equal(empty.blockingScriptCount, 0);
  assert.equal(empty.inlineScriptBytes, 0);
});

function speedReport(overrides = {}) {
  return {
    url: "https://example.com/",
    finalUrl: "https://example.com/",
    status: 200,
    ttfbMs: 220,
    totalMs: 600,
    bytes: 48 * 1024,
    encoding: "gzip",
    contentType: "text/html; charset=utf-8",
    cacheControl: "public, max-age=3600",
    truncated: false,
    html: {
      title: "Example",
      viewport: true,
      scriptCount: 2,
      blockingScriptCount: 0,
      styleCount: 1,
      imageCount: 3,
      iframeCount: 0,
      inlineScriptBytes: 400,
      inlineStyleBytes: 200,
    },
    ...overrides,
  };
}

test("scoreSpeed gives full marks to a fast, compressed, cached page", () => {
  const result = scoreSpeed(speedReport());
  assert.equal(result.score, 100);
  assert.equal(result.grade, "Very fast");
  assert.deepEqual(result.tips, []);
});

test("scoreSpeed lowers the score and adds tips for a slow heavy page", () => {
  const result = scoreSpeed(
    speedReport({
      ttfbMs: 3500,
      totalMs: 9000,
      bytes: 2_500_000,
      encoding: "none",
      cacheControl: "",
      html: {
        title: "Heavy",
        viewport: false,
        scriptCount: 20,
        blockingScriptCount: 5,
        styleCount: 8,
        imageCount: 40,
        iframeCount: 2,
        inlineScriptBytes: 100000,
        inlineStyleBytes: 50000,
      },
    })
  );
  assert.ok(result.score <= 5, `score was ${result.score}`);
  assert.equal(result.grade, "Slow");
  assert.ok(result.tips.some((tip) => /first byte/i.test(tip)));
  assert.ok(result.tips.some((tip) => /block/i.test(tip)));
  assert.ok(result.tips.some((tip) => /not compressed/i.test(tip)));
  assert.ok(result.tips.some((tip) => /Cache-Control/i.test(tip)));
  assert.ok(result.tips.some((tip) => /viewport/i.test(tip)));
  assert.ok(result.tips.some((tip) => /lazy-load/i.test(tip)));
});

test("scoreSpeed caps the score for an error status and notes truncation", () => {
  const error = scoreSpeed(speedReport({ status: 404 }));
  assert.ok(error.score <= 35);
  assert.ok(error.tips[0].includes("404"));

  const truncated = scoreSpeed(speedReport({ truncated: true }));
  assert.equal(truncated.score, 100);
  assert.ok(truncated.tips.some((tip) => /3 MB/.test(tip)));
});

test("scoreSpeed handles compression and cache variants", () => {
  assert.equal(scoreSpeed(speedReport({ encoding: "br" })).score, 100);
  assert.equal(scoreSpeed(speedReport({ encoding: "none" })).score, 90);
  assert.equal(scoreSpeed(speedReport({ cacheControl: "public, s-maxage=600" })).score, 100);
  assert.equal(scoreSpeed(speedReport({ cacheControl: "no-store" })).score, 95);
  assert.equal(scoreSpeed(speedReport({ cacheControl: "max-age=0" })).score, 95);
  const middle = scoreSpeed(speedReport({ ttfbMs: 1200, totalMs: 3000, bytes: 800 * 1024 }));
  assert.equal(middle.score, 70);
  assert.equal(middle.grade, "Needs work");
});

test("createTtlCache keeps values, expires them and drops the oldest entry", () => {
  const cache = createTtlCache(1000, 2);
  assert.equal(cache.get("a", 0), null);
  cache.set("a", 1, 0);
  cache.set("b", 2, 0);
  assert.equal(cache.get("a", 999), 1);
  assert.equal(cache.get("a", 1000), null);
  cache.set("c", 3, 1000);
  cache.set("d", 4, 1000);
  assert.equal(cache.get("b", 1000), null);
  assert.equal(cache.get("c", 1000), 3);
  assert.equal(cache.get("d", 1000), 4);
  cache.set("c", 9, 1500);
  assert.equal(cache.get("c", 2499), 9);
  assert.equal(cache.get("c", 2500), null);
});
