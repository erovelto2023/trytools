import test from "node:test";
import assert from "node:assert/strict";
import {
  formatHsl,
  formatHtml,
  formatRgb,
  generateMetaTags,
  generateRobotsTxt,
  generateSitemapXml,
  hexToRgb,
  isHttpUrl,
  minifyCss,
  minifyJs,
  normalizeHex,
  readableTextColor,
  rgbToHsl,
} from "../src/lib/dev-tools.ts";

test("HTML formatter indents nested tags and collapses text spaces", () => {
  const html =
    "<!DOCTYPE html><html><head><title>Hi</title></head><body><p>Hello    world</p><img src=\"a.png\"></body></html>";
  assert.equal(
    formatHtml(html),
    [
      "<!DOCTYPE html>",
      "<html>",
      "  <head>",
      "    <title>Hi</title>",
      "  </head>",
      "  <body>",
      "    <p>Hello world</p>",
      "    <img src=\"a.png\">",
      "  </body>",
      "</html>",
    ].join("\n")
  );
});

test("HTML formatter keeps inline elements on one line and supports 4 spaces", () => {
  const html = '<div><p>Welcome to <strong>TryTools</strong>!</p><a href="#">Read more</a></div>';
  assert.equal(
    formatHtml(html, 4),
    [
      "<div>",
      "    <p>Welcome to <strong>TryTools</strong>!</p>",
      '    <a href="#">Read more</a>',
      "</div>",
    ].join("\n")
  );
});

test("HTML formatter keeps script, style and pre content", () => {
  const html =
    "<div><style>.a {\n  color: red;\n}</style><script>\n  const x = 1;\n  if (x < 2) {\n    console.log(x);\n  }\n</script><pre>line 1\n  line 2</pre></div>";
  const out = formatHtml(html, 2);
  assert.match(out, /<style>\n    \.a \{\n      color: red;\n    \}\n  <\/style>/);
  assert.match(out, /const x = 1;\n    if \(x < 2\) \{\n      console\.log\(x\);/);
  assert.match(out, /<pre>\n  line 1\n    line 2\n  <\/pre>/);
});

test("HTML formatter tidies attributes, closes open tags and keeps comments", () => {
  const html = "<div   class=\"card\"   id='main' ><!-- note --><span>Hi</span>";
  assert.equal(
    formatHtml(html),
    ["<div class=\"card\" id='main'>", "  <!-- note -->", "  <span>Hi</span>", "</div>"].join("\n")
  );
  assert.equal(formatHtml("   "), "");
});

test("CSS minifier removes comments and extra whitespace", () => {
  const css = "/* main */\n.card {\n  padding: 16px;\n  color: #1e293b;\n}\n\n.card > .title {\n  margin: 0  auto;\n}";
  assert.equal(minifyCss(css), ".card{padding:16px;color:#1e293b}.card>.title{margin:0 auto}");
});

test("CSS minifier keeps strings, calc spaces and media query spacing", () => {
  const css = '.a { content: "a  b /* not a comment */"; width: calc(100% - 10px); background: url("x y.png"); }\n@media screen and (min-width: 600px) { .b { color: red; } }';
  const out = minifyCss(css);
  assert.match(out, /content:"a  b \/\* not a comment \*\/"/);
  assert.match(out, /width:calc\(100% - 10px\)/);
  assert.match(out, /url\("x y.png"\)/);
  assert.match(out, /@media screen and \(min-width:600px\)\{\.b\{color:red\}\}/);
});

test("CSS minifier drops the last semicolon", () => {
  assert.equal(minifyCss(".a { color: red; }"), ".a{color:red}");
  assert.equal(minifyCss(""), "");
});

test("JavaScript minifier removes comments and joins safe lines", () => {
  const js = `// greet the user
function greet(name) {
  const message = "Hello, /* keep */ " + name;
  /* log it */
  console.log(message);
}`;
  assert.equal(
    minifyJs(js),
    'function greet(name){const message="Hello, /* keep */ "+ name;console.log(message);}'
  );
});

test("JavaScript minifier keeps line breaks that change meaning", () => {
  const js = "const a = 1\nconst b = 2\nreturn\nb";
  assert.equal(minifyJs(js), "const a=1\nconst b=2\nreturn\nb");
});

test("JavaScript minifier keeps strings, template literals and regex literals", () => {
  const js = "const tpl = `hi  there`;\nconst re = /a\\/\\/b/g; // note\nconst ok = re.test(\"a//b\");";
  const out = minifyJs(js);
  assert.ok(out.includes("const tpl=`hi  there`;"));
  assert.ok(out.includes("const re=/a\\/\\/b/g;"));
  assert.ok(out.includes('const ok=re.test("a//b");'));
  assert.ok(!out.includes("// note"));
});

test("JavaScript minifier joins a line that ends with an operator safely", () => {
  assert.equal(minifyJs("const total = price +\n  tax;"), "const total=price +tax;");
  assert.equal(minifyJs("const x = 1; // c\nconst y = 2;"), "const x=1;const y=2;");
  assert.equal(minifyJs(""), "");
});

test("color helpers convert hex, rgb and hsl", () => {
  assert.equal(normalizeHex("#4F46E5"), "#4f46e5");
  assert.equal(normalizeHex("fff"), "#ffffff");
  assert.equal(normalizeHex("4f46e5"), "#4f46e5");
  assert.equal(normalizeHex("#12"), null);
  assert.equal(normalizeHex("zzzzzz"), null);

  assert.deepEqual(hexToRgb("#4f46e5"), { r: 79, g: 70, b: 229 });
  assert.equal(hexToRgb("xyz"), null);

  const rgb = { r: 255, g: 0, b: 0 };
  assert.deepEqual(rgbToHsl(rgb), { h: 0, s: 100, l: 50 });
  assert.equal(formatRgb(rgb), "rgb(255, 0, 0)");
  assert.equal(formatRgb({ r: 300, g: -4, b: 16 }), "rgb(255, 0, 16)");
  assert.equal(formatHsl(rgbToHsl(rgb)), "hsl(0, 100%, 50%)");
  assert.deepEqual(rgbToHsl({ r: 0, g: 0, b: 0 }), { h: 0, s: 0, l: 0 });
});

test("readable text color picks white on dark colors and black on light colors", () => {
  assert.equal(readableTextColor("#000000"), "#ffffff");
  assert.equal(readableTextColor("#4f46e5"), "#ffffff");
  assert.equal(readableTextColor("#ffffff"), "#000000");
  assert.equal(readableTextColor("#fde68a"), "#000000");
});

test("meta tag generator builds title, canonical, Open Graph and Twitter tags", () => {
  const out = generateMetaTags({
    title: "Tools & More",
    description: 'Free "browser" tools',
    keywords: "tools, free",
    author: "Sam",
    url: "https://example.com/page",
    image: "https://example.com/og.png",
    siteName: "Example",
    type: "article",
    twitterCard: "summary",
    robots: "index, follow",
  });
  assert.match(out, /^<title>Tools &amp; More<\/title>/);
  assert.ok(out.includes('<meta name="description" content="Free &quot;browser&quot; tools">'));
  assert.ok(out.includes('<meta name="keywords" content="tools, free">'));
  assert.ok(out.includes('<meta name="author" content="Sam">'));
  assert.ok(out.includes('<meta name="robots" content="index, follow">'));
  assert.ok(out.includes('<link rel="canonical" href="https://example.com/page">'));
  assert.ok(out.includes('<meta property="og:type" content="article">'));
  assert.ok(out.includes('<meta property="og:title" content="Tools &amp; More">'));
  assert.ok(out.includes('<meta property="og:url" content="https://example.com/page">'));
  assert.ok(out.includes('<meta property="og:site_name" content="Example">'));
  assert.ok(out.includes('<meta name="twitter:card" content="summary">'));
  assert.ok(!out.includes("twitter:site"));
});

test("meta tag generator skips empty fields and empty input", () => {
  const out = generateMetaTags({ title: "Hi", twitterCard: "summary_large_image" });
  assert.ok(out.includes("<title>Hi</title>"));
  assert.ok(!out.includes("description"));
  assert.ok(!out.includes("canonical"));
  assert.ok(out.includes('<meta name="twitter:card" content="summary_large_image">'));
  assert.equal(generateMetaTags({ title: "  ", description: "" }), "");
  const special = generateMetaTags({ title: "Sam's <Tools>", description: 'Say "hi" & go' });
  assert.ok(special.includes("<title>Sam&apos;s &lt;Tools&gt;</title>"));
  assert.ok(special.includes('content="Say &quot;hi&quot; &amp; go"'));
});

test("robots.txt generator handles allow, block and custom modes", () => {
  assert.equal(generateRobotsTxt({ mode: "allow" }), "User-agent: *\nAllow: /\n");
  assert.equal(generateRobotsTxt({ mode: "disallow" }), "User-agent: *\nDisallow: /\n");
  assert.equal(
    generateRobotsTxt({ mode: "custom", allow: "/", disallow: "admin\n\n/cart\n/cart" }),
    "User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /cart\n"
  );
  assert.equal(
    generateRobotsTxt({ mode: "custom" }),
    "User-agent: *\nDisallow:\n"
  );
});

test("robots.txt generator adds crawl delay and a valid sitemap only", () => {
  assert.equal(
    generateRobotsTxt({
      mode: "allow",
      sitemap: "https://example.com/sitemap.xml",
      crawlDelay: "1.5",
    }),
    "User-agent: *\nAllow: /\nCrawl-delay: 1.5\n\nSitemap: https://example.com/sitemap.xml\n"
  );
  assert.equal(
    generateRobotsTxt({ mode: "allow", sitemap: "not a url", crawlDelay: "abc" }),
    "User-agent: *\nAllow: /\n"
  );
});

test("sitemap generator builds valid XML with optional fields", () => {
  const result = generateSitemapXml({
    urls: "https://example.com/\nhttps://example.com/about\nhttps://example.com/?a=1&b=2\nhttps://example.com/\n",
    lastmod: "2026-12-24",
    changefreq: "weekly",
    priority: "0.8",
  });
  assert.equal(result.count, 3);
  assert.deepEqual(result.invalid, []);
  assert.match(result.xml, /^<\?xml version="1\.0" encoding="UTF-8"\?>\n<urlset xmlns="http:\/\/www\.sitemaps\.org\/schemas\/sitemap\/0\.9">/);
  assert.ok(result.xml.includes("  <url>\n    <loc>https://example.com/</loc>\n    <lastmod>2026-12-24</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>0.8</priority>\n  </url>"));
  assert.ok(result.xml.includes("<loc>https://example.com/?a=1&amp;b=2</loc>"));
  assert.equal(result.xml.match(/<url>/g)?.length, 3);
  assert.ok(result.xml.endsWith("</urlset>"));
});

test("sitemap generator reports invalid lines and skips optional fields", () => {
  const result = generateSitemapXml({
    urls: ["https://example.com/", "example.com/no-scheme", "ftp://example.com", "mailto:a@b.com"],
    lastmod: "today",
    changefreq: "often",
    priority: "5",
  });
  assert.equal(result.count, 1);
  assert.equal(result.invalid.length, 3);
  assert.ok(result.xml.includes("<loc>https://example.com/</loc>"));
  assert.ok(!result.xml.includes("lastmod"));
  assert.ok(!result.xml.includes("changefreq"));
  assert.ok(!result.xml.includes("priority"));

  const empty = generateSitemapXml({ urls: "nothing here" });
  assert.equal(empty.xml, "");
  assert.equal(empty.count, 0);
  assert.deepEqual(empty.invalid, ["nothing here"]);
});

test("isHttpUrl accepts only full web addresses", () => {
  assert.equal(isHttpUrl("https://example.com/a?b=1"), true);
  assert.equal(isHttpUrl("http://example.com"), true);
  assert.equal(isHttpUrl("example.com"), false);
  assert.equal(isHttpUrl("https://exa mple.com"), false);
  assert.equal(isHttpUrl(""), false);
  const xml = generateSitemapXml({ urls: "https://example.com/a'b?x=1&y=2" }).xml;
  assert.ok(xml.includes("<loc>https://example.com/a&apos;b?x=1&amp;y=2</loc>"));
});
