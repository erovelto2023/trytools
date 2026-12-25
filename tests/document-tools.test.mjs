import test from "node:test";
import assert from "node:assert/strict";
import JSZip from "jszip";
import {
  BUSINESS_PLAN_SECTION_TITLES,
  COLUMN_GAP_OPTIONS,
  DEFAULT_BUSINESS_PLAN_INPUT,
  DEFAULT_MENU,
  DEFAULT_RESUME,
  XLSX_MIME,
  buildResumeText,
  buildXlsx,
  businessPlanFigures,
  businessPlanFileName,
  businessPlanToMarkdown,
  businessPlanToText,
  columnName,
  escapeHtml,
  escapeXml,
  fileSlug,
  formatMenuPrice,
  formatMoney,
  gapForColumnGap,
  generateBusinessPlan,
  isNumericCell,
  isValidMenuLink,
  menuFileName,
  menuQrFileName,
  menuToHtml,
  menuToText,
  normalizeMenu,
  parseAmount,
  parseSkills,
  resumeContactLine,
  resumeFileName,
  safeSheetName,
  tableFromTextItems,
  tableToCsv,
} from "../src/lib/document-tools.ts";

const item = (str, x, y, width = 30, height = 10) => ({ str, x, y, width, height });

test("tableFromTextItems joins items on the same line into one row", () => {
  const rows = tableFromTextItems([
    [item("Invoice", 40, 700, 40), item("Date", 300, 700, 24), item("Total", 470, 701, 30)],
    [item("A-1042", 40, 680, 40), item("2026-01-04", 300, 680, 60), item("120.00", 470, 680, 34)],
  ]);
  assert.deepEqual(rows, [
    ["Invoice", "Date", "Total"],
    ["A-1042", "2026-01-04", "120.00"],
  ]);
});

test("tableFromTextItems splits cells where the horizontal gap is wider than the threshold", () => {
  /* Gaps between items: 12, 206, 14 and 20 points. */
  const page = [[item("Qty", 40, 500, 18), item("Item", 70, 500, 24), item("Price", 300, 500, 26), item("Notes", 340, 500, 30), item("Paid", 390, 500, 22)]];
  const normal = tableFromTextItems(page, 18);
  assert.deepEqual(normal[0], ["Qty Item", "Price Notes", "Paid"]);
  const tight = tableFromTextItems(page, 8);
  assert.deepEqual(tight[0], ["Qty", "Item", "Price", "Notes", "Paid"]);
  const wide = tableFromTextItems(page, 36);
  assert.deepEqual(wide[0], ["Qty Item", "Price Notes Paid"]);
});

test("column gap presets map to points", () => {
  assert.deepEqual(COLUMN_GAP_OPTIONS.map((option) => option.id), ["tight", "normal", "wide"]);
  assert.equal(gapForColumnGap("tight"), 8);
  assert.equal(gapForColumnGap("normal"), 18);
  assert.equal(gapForColumnGap("wide"), 36);
});

test("tableFromTextItems pads ragged rows and drops empty rows and blank strings", () => {
  const rows = tableFromTextItems([
    [item("Name", 40, 700, 30), item("Note", 200, 700, 30)],
    [item("   ", 40, 680, 10), item("", 200, 680, 10)],
    [item("Single", 40, 660, 40)],
  ]);
  assert.deepEqual(rows, [
    ["Name", "Note"],
    ["Single", ""],
  ]);
  assert.deepEqual(tableFromTextItems([[]]), []);
});

test("tableFromTextItems keeps pages in order and restarts row grouping per page", () => {
  const rows = tableFromTextItems([
    [item("Page one", 40, 700, 50), item("A", 200, 700, 8)],
    [item("Page two", 40, 700, 50), item("B", 200, 700, 8)],
    [item("Last", 40, 680, 24), item("C", 200, 680, 8)],
  ]);
  assert.deepEqual(rows, [
    ["Page one", "A"],
    ["Page two", "B"],
    ["Last", "C"],
  ]);
});

test("tableToCsv quotes cells with commas, quotes and line breaks", () => {
  const csv = tableToCsv([
    ["Name", "Note"],
    ["Smith, Ann", 'Said "hello"'],
    ["Plain", "One\nTwo"],
  ]);
  assert.equal(csv, 'Name,Note\n"Smith, Ann","Said ""hello"""\nPlain,"One\nTwo"');
});

test("isNumericCell accepts plain numbers and keeps codes as text", () => {
  assert.equal(isNumericCell("42"), true);
  assert.equal(isNumericCell("-3.5"), true);
  assert.equal(isNumericCell("0.25"), true);
  assert.equal(isNumericCell(".5"), true);
  assert.equal(isNumericCell("007"), false);
  assert.equal(isNumericCell("1,200"), false);
  assert.equal(isNumericCell("1234567890123456"), false);
  assert.equal(isNumericCell("$12"), false);
  assert.equal(isNumericCell(""), false);
});

test("columnName handles single letters and rolls over after Z", () => {
  assert.deepEqual([0, 1, 25, 26, 27, 51, 52].map(columnName), ["A", "B", "Z", "AA", "AB", "AZ", "BA"]);
});

test("escapeXml and safeSheetName clean up dangerous values", () => {
  assert.equal(escapeXml("A & B <tag> \"q\" 'x'"), "A &amp; B &lt;tag&gt; &quot;q&quot; &apos;x&apos;");
  assert.equal(escapeXml("bad\u0000value"), "badvalue");
  assert.equal(safeSheetName("Sales/Q1: [draft]*?"), "Sales Q1 draft");
  assert.equal(safeSheetName("   "), "Sheet1");
  assert.equal(safeSheetName("x".repeat(50)).length, 31);
});

test("buildXlsx makes a real spreadsheet zip with inline strings and numbers", async () => {
  const rows = [
    ["Item", "Qty", "Code", "Note"],
    ["Coffee & tea <beans>", "12", "0042", "a\"b"],
    ["Total", "12.5", "", ""],
  ];
  const bytes = await buildXlsx(rows, "Sales/Q1 report", true);
  assert.ok(bytes instanceof Uint8Array);
  assert.ok(bytes.length > 400);
  assert.equal(XLSX_MIME, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");

  const zip = await JSZip.loadAsync(bytes);
  const names = Object.keys(zip.files).sort();
  for (const required of [
    "[Content_Types].xml",
    "_rels/.rels",
    "xl/workbook.xml",
    "xl/_rels/workbook.xml.rels",
    "xl/styles.xml",
    "xl/worksheets/sheet1.xml",
  ]) {
    assert.ok(names.includes(required), `missing ${required}`);
  }

  const sheet = await zip.file("xl/worksheets/sheet1.xml").async("string");
  assert.ok(sheet.includes("<t xml:space=\"preserve\">Coffee &amp; tea &lt;beans&gt;</t>"));
  assert.ok(sheet.includes("<c r=\"B2\"><v>12</v></c>"));
  assert.ok(sheet.includes("<t xml:space=\"preserve\">0042</t>"));
  assert.ok(sheet.includes("a&quot;b"));
  assert.ok(sheet.includes("<c r=\"A1\" s=\"1\" t=\"inlineStr\">"));
  assert.ok(!sheet.includes("<c r=\"C3\" s=\"1\"><v>"));
  assert.ok(sheet.includes("<c r=\"B3\"><v>12.5</v></c>"));

  const workbook = await zip.file("xl/workbook.xml").async("string");
  assert.ok(workbook.includes('name="Sales Q1 report"'));

  const plain = await buildXlsx([["A", "B"]], "Sheet1", false);
  const plainSheet = await (await JSZip.loadAsync(plain)).file("xl/worksheets/sheet1.xml").async("string");
  assert.ok(!plainSheet.includes('s="1"'));
});

test("resume text includes sections, contact details and bullets", () => {
  const text = buildResumeText(DEFAULT_RESUME);
  assert.ok(text.startsWith("Jordan Avery\nMarketing Manager\n"));
  assert.ok(text.includes("jordan.avery@example.com · (555) 014-2386 · Austin, TX · linkedin.com/in/jordanavery"));
  assert.ok(text.includes("\nSUMMARY\n"));
  assert.ok(text.includes("\nEXPERIENCE\n"));
  assert.ok(text.includes("Marketing Manager — Brightline Studio | 2021 – Present"));
  assert.ok(text.includes("• Grew organic traffic by 62% in 18 months"));
  assert.ok(text.includes("\nEDUCATION\nB.A. Communications — University of Texas at Austin | 2014 – 2018"));
  assert.ok(text.includes("\nSKILLS\nMarketing strategy · SEO ·"));
  assert.ok(text.endsWith("\n"));
});

test("resume text omits empty sections and optional contact details", () => {
  const text = buildResumeText({
    name: "  Sam Lee ",
    title: "",
    email: "sam@example.com",
    phone: "",
    location: "",
    website: "",
    summary: "",
    experience: [{ role: "Clerk", company: "", dates: "", description: "- Handled orders\n- * Stocked shelves" }],
    education: [],
    skills: "Excel, excel , , Timekeeping",
  });
  assert.ok(text.startsWith("Sam Lee\nsam@example.com\n"));
  assert.ok(!text.includes("SUMMARY"));
  assert.ok(!text.includes("EDUCATION"));
  assert.ok(text.includes("EXPERIENCE\nClerk\n• Handled orders\n• Stocked shelves"));
  assert.ok(text.includes("SKILLS\nExcel · Timekeeping"));
});

test("resume helpers: skills, contact line, file names", () => {
  assert.deepEqual(parseSkills("Excel, excel ; Timekeeping\nExcel"), ["Excel", "Timekeeping"]);
  assert.equal(resumeContactLine({ ...DEFAULT_RESUME, phone: "", website: "", location: "" }), "jordan.avery@example.com");
  assert.equal(resumeFileName("Jordan Avery"), "jordan-avery-resume.pdf");
  assert.equal(resumeFileName("  "), "resume-resume.pdf");
  assert.equal(fileSlug("Café Münster!", "menu"), "cafe-munster");
});

test("business plan money parsing and figures", () => {
  assert.equal(parseAmount("38,000"), 38000);
  assert.equal(parseAmount(" $4,200.50 "), 4200.5);
  assert.equal(parseAmount(""), null);
  assert.equal(parseAmount("abc"), null);
  assert.equal(parseAmount("-5"), null);
  assert.equal(formatMoney(38000), "$38,000");
  assert.equal(formatMoney(1234.5), "$1,234.50");

  const figures = businessPlanFigures(DEFAULT_BUSINESS_PLAN_INPUT);
  assert.equal(figures.startup, 38000);
  assert.equal(figures.monthly, 4200);
  assert.equal(figures.yearOneCost, 38000 + 12 * 4200);
  assert.equal(figures.breakEvenUnits, Math.ceil(4200 / 18));
  assert.equal(figures.fundingGap, 13000);
});

test("generated business plan has the ten sections in order", () => {
  const plan = generateBusinessPlan(DEFAULT_BUSINESS_PLAN_INPUT);
  assert.equal(plan.title, "Riverbend Coffee Roasters — Business Plan");
  assert.deepEqual(plan.sections.map((section) => section.heading), [...BUSINESS_PLAN_SECTION_TITLES]);
  assert.equal(plan.sections.length, 10);
  const flat = plan.sections.flatMap((section) => section.body).join("\n");
  assert.ok(flat.includes("Riverbend Coffee Roasters"));
  assert.ok(flat.includes("Coffee subscriptions (whole bean or ground)"));
  assert.ok(flat.includes("• Startup costs: $38,000"));
  assert.ok(flat.includes("• Monthly running costs: $4,200"));
  assert.ok(flat.includes("• Year-one cost estimate: $88,400"));
  assert.ok(flat.includes("• Break-even: about 234 sales per month at $18 each"));
  assert.ok(flat.includes("leaves a gap of $13,000"));
  assert.ok(flat.includes("Sign 150 subscribers in the first six months"));
});

test("business plan falls back to prompts for blank fields and handles covered funding", () => {
  const plan = generateBusinessPlan({
    businessName: "",
    pitch: "",
    industry: "",
    customers: "",
    products: "",
    pricing: "",
    startupCosts: "10000",
    monthlyCosts: "",
    averagePrice: "",
    funding: "15000",
    location: "",
    team: "",
    goals: "",
  });
  assert.equal(plan.title, "Your business — Business Plan");
  const finance = plan.sections.find((section) => section.heading === "Financial Plan");
  assert.ok(finance.body.some((line) => line.includes("Startup costs: $10,000")));
  assert.ok(finance.body.some((line) => line.includes("Year-one cost estimate: $10,000")));
  assert.ok(finance.body.some((line) => line.includes("[Add monthly running costs")));
  assert.ok(finance.body.some((line) => line.includes("leaves $5,000 for working capital")));
  const text = plan.sections.flatMap((section) => section.body).join("\n");
  assert.ok(text.includes("[Describe what the business does"));
  assert.ok(text.includes("[List each product or service"));
  assert.ok(text.includes("30 days:"));
  assert.ok(!text.includes("undefined"));
  assert.ok(!text.includes("NaN"));
});

test("business plan markdown and text formats", () => {
  const plan = generateBusinessPlan(DEFAULT_BUSINESS_PLAN_INPUT);
  const markdown = businessPlanToMarkdown(plan);
  assert.ok(markdown.startsWith("# Riverbend Coffee Roasters — Business Plan\n"));
  assert.ok(markdown.includes("## 1. Executive Summary"));
  assert.ok(markdown.includes("## 7. Financial Plan"));
  assert.ok(markdown.includes("## 10. Next Steps"));
  assert.ok(markdown.includes("- Startup costs: $38,000"));
  assert.ok(!markdown.includes("• "));
  const text = businessPlanToText(plan);
  assert.ok(text.includes("7. Financial Plan"));
  assert.ok(text.includes("• Startup costs: $38,000"));
  assert.equal(businessPlanFileName("Riverbend Coffee Roasters"), "riverbend-coffee-roasters-business-plan.md");
});

test("menu prices format numbers with the chosen symbol and leave text alone", () => {
  assert.equal(formatMenuPrice("6.5", "$"), "$6.50");
  assert.equal(formatMenuPrice("12", "€"), "€12.00");
  assert.equal(formatMenuPrice(" 1,250 ", "₹"), "₹1250.00");
  assert.equal(formatMenuPrice("Market price", "$"), "Market price");
  assert.equal(formatMenuPrice("", "$"), "");
});

test("normalizeMenu trims content and removes blank items and sections", () => {
  const clean = normalizeMenu({
    restaurant: "  Test Diner ",
    tagline: " ",
    currency: "$",
    sections: [
      { title: " Starters ", items: [{ name: " Soup ", description: "", price: " 4 " }, { name: "", description: "", price: "" }] },
      { title: "Empty", items: [{ name: " ", description: "", price: "" }] },
    ],
  });
  assert.equal(clean.restaurant, "Test Diner");
  assert.equal(clean.tagline, "");
  assert.equal(clean.sections.length, 1);
  assert.deepEqual(clean.sections[0], { title: "Starters", items: [{ name: "Soup", description: "", price: "4" }] });
});

test("menu link validation accepts only full http(s) links", () => {
  assert.equal(isValidMenuLink("https://cafe.example/menu"), true);
  assert.equal(isValidMenuLink("http://example.com"), true);
  assert.equal(isValidMenuLink("example.com/menu"), false);
  assert.equal(isValidMenuLink("javascript:alert(1)"), false);
  assert.equal(isValidMenuLink("ftp://example.com/menu"), false);
  assert.equal(isValidMenuLink("https://example.com/menu with space"), false);
  assert.equal(isValidMenuLink(""), false);
});

test("menu HTML is standalone, responsive and escapes user text", () => {
  const html = menuToHtml({
    restaurant: "Café <Bistro> & \"Bar\"",
    tagline: "Fresh > frozen",
    currency: "$",
    sections: [
      {
        title: "Mains",
        items: [
          { name: "Fish & <chips>", description: "Crisp 'n' hot", price: "9.5" },
          { name: "", description: "", price: "" },
        ],
      },
    ],
  });
  assert.ok(html.startsWith("<!doctype html>"));
  assert.ok(html.includes('<meta name="viewport" content="width=device-width, initial-scale=1">'));
  assert.ok(html.includes("<title>Café &lt;Bistro&gt; &amp; &quot;Bar&quot; — Menu</title>"));
  assert.ok(html.includes("<h1>Café &lt;Bistro&gt; &amp; &quot;Bar&quot;</h1>"));
  assert.ok(html.includes("Fresh &gt; frozen"));
  assert.ok(html.includes("Fish &amp; &lt;chips&gt;"));
  assert.ok(html.includes("Crisp &#39;n&#39; hot"));
  assert.ok(html.includes("$9.50"));
  assert.ok(!html.includes("<Bistro>"));
  assert.ok(!html.includes("<chips>"));
  assert.ok(html.includes("@media (max-width: 420px)"));
});

test("menu HTML shows a friendly note when there are no items", () => {
  const html = menuToHtml({ restaurant: "", tagline: "", currency: "$", sections: [] });
  assert.ok(html.includes("<h1>Menu</h1>"));
  assert.ok(html.includes("being updated"));
});

test("menu text lists sections, items and prices", () => {
  const text = menuToText(DEFAULT_MENU);
  assert.ok(text.startsWith("Green Olive Café\nFresh Mediterranean plates, made each morning\n"));
  assert.ok(text.includes("\nSTARTERS\n- Hummus & warm pita — $6.50\n  Whipped chickpeas, olive oil, smoked paprika\n"));
  assert.ok(text.includes("- Chicken shawarma bowl — $13.50"));
  assert.ok(text.includes("\nDRINKS\n"));
  assert.equal(menuFileName("Green Olive Café"), "green-olive-cafe-menu.html");
  assert.equal(menuQrFileName("Green Olive Café"), "green-olive-cafe-menu-qr.png");
  assert.equal(escapeHtml("<a href=\"x\">'&'</a>"), "&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;");
});
