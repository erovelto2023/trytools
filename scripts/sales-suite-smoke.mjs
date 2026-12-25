#!/usr/bin/env node
/**
 * Browser smoke test for the five Sales tools and the Sales category guide.
 *
 * Opens each page in headless Chrome (or Edge) and uses the real UI:
 *   1. Customer Clarity Map: clear, load sample, edit, saved brief
 *   2. Sales Voice Check: answer 16 scenarios, check result and adapt tips
 *   3. Objection Rehearsal: deep link, custom objection, evidence, history
 *   4. Sales Conversation Planner: brief, timer, agenda and saved plan
 *   5. Meeting Mirror at 390 px: tap sizes, keyboard rating, plan compare,
 *      practice link, labeled transcript talk share
 *   6. Sales category guide and five tool links
 * It also fails on any page error or console error.
 *
 * Start the site first (npm run dev), then run: npm run test:sales-ui
 *   SALES_SMOKE_URL  test another URL (default http://127.0.0.1:3000)
 *   CHROME_PATH      use a specific browser executable
 */
import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const BASE = (process.env.SALES_SMOKE_URL || "http://127.0.0.1:3000").replace(/\/$/, "");
const CANDIDATES = [
  process.env.CHROME_PATH,
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
].filter(Boolean);
const chromePath = CANDIDATES.find((path) => existsSync(path));
if (!chromePath) {
  console.log("SKIP: no Chrome or Edge found. Set CHROME_PATH to run the browser smoke test.");
  process.exit(0);
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const profile = mkdtempSync(join(tmpdir(), "sales-suite-smoke-"));
const results = [];
let failed = false;

function check(name, ok, detail = "") {
  results.push({ name, ok });
  if (!ok) failed = true;
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` — ${String(detail).replace(/\s+/g, " ").slice(0, 180)}` : ""}`);
}

const browser = spawn(
  chromePath,
  [
    "--headless=new",
    "--disable-gpu",
    "--no-first-run",
    "--no-default-browser-check",
    "--remote-debugging-port=0",
    `--user-data-dir=${profile}`,
    "--window-size=1280,1000",
    "about:blank",
  ],
  { stdio: "ignore" }
);

let ws = null;

async function cleanup() {
  try {
    ws?.close();
  } catch {
    /* Already closed. */
  }
  try {
    browser.kill();
  } catch {
    /* Browser may already be closed. */
  }
  await sleep(300);
  try {
    rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  } catch {
    /* Temp cleanup is best effort. */
  }
}

try {
  let port = 0;
  for (let i = 0; i < 150 && !port; i += 1) {
    await sleep(100);
    try {
      port = Number(readFileSync(join(profile, "DevToolsActivePort"), "utf8").split("\n")[0]);
    } catch {
      /* The port file appears when the browser is ready. */
    }
  }
  if (!port) throw new Error("the browser did not open a debug port");

  const target = await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: "PUT" }).then((r) => r.json());
  ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    ws.addEventListener("open", resolve);
    ws.addEventListener("error", () => reject(new Error("cannot connect to the browser")));
  });

  let nextId = 0;
  const pending = new Map();
  const pageErrors = [];
  ws.addEventListener("message", (event) => {
    const msg = JSON.parse(event.data);
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) reject(new Error(msg.error.message));
      else resolve(msg.result);
      return;
    }
    if (msg.method === "Runtime.exceptionThrown") {
      const details = msg.params.exceptionDetails;
      pageErrors.push(details?.exception?.description || details?.text || "page exception");
    }
    if (msg.method === "Runtime.consoleAPICalled" && msg.params.type === "error") {
      pageErrors.push(msg.params.args.map((arg) => arg.value ?? arg.description ?? "").join(" "));
    }
  });

  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      const id = ++nextId;
      pending.set(id, { resolve, reject });
      ws.send(JSON.stringify({ id, method, params }));
    });
  const evaluate = async (expression) => {
    const res = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
    if (res.exceptionDetails) throw new Error(res.exceptionDetails.exception?.description || res.exceptionDetails.text);
    return res.result?.value;
  };
  const waitFor = async (expression, timeout = 30000) => {
    const end = Date.now() + timeout;
    while (Date.now() < end) {
      try {
        if (await evaluate(expression)) return true;
      } catch {
        /* Page may still be loading. */
      }
      await sleep(120);
    }
    return false;
  };
  const go = async (path) => {
    await send("Page.navigate", { url: `${BASE}${path}` });
    await sleep(350);
  };
  const hydrated = (buttonText) =>
    `[...document.querySelectorAll("button")].some((b) => b.textContent.replace(/\\s+/g, " ").trim().includes(${JSON.stringify(
      buttonText
    )}) && Object.keys(b).some((k) => k.startsWith("__react")))`;
  const bodyText = `document.body.textContent.replace(/\\s+/g, " ")`;
  const clickButton = (label) =>
    evaluate(
      `(() => { const b = [...document.querySelectorAll("button")].find((x) => x.textContent.replace(/\\s+/g, " ").trim() === ${JSON.stringify(
        label
      )}); if (!b) return false; b.click(); return true; })()`
    );
  const hasButton = (label) =>
    evaluate(
      `[...document.querySelectorAll("button")].some((b) => b.textContent.replace(/\\s+/g, " ").trim().includes(${JSON.stringify(
        label
      )}))`
    );
  const setField = (labelText, value) =>
    evaluate(
      `(() => { const label = [...document.querySelectorAll("label")].find((el) => el.textContent.trim() === ${JSON.stringify(
        labelText
      )}); if (!label) return "no-label"; const el = document.getElementById(label.htmlFor); if (!el) return "no-input"; const proto = el.tagName === "TEXTAREA" ? HTMLTextAreaElement.prototype : el.tagName === "SELECT" ? HTMLSelectElement.prototype : HTMLInputElement.prototype; Object.getOwnPropertyDescriptor(proto, "value").set.call(el, ${JSON.stringify(
        value
      )}); el.dispatchEvent(new Event("input", { bubbles: true })); el.dispatchEvent(new Event("change", { bubbles: true })); return "ok"; })()`
    );
  const viewport = (width, height, mobile = false) =>
    send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile });
  const previewText = (label) =>
    evaluate(`(() => { const el = document.querySelector('[aria-label=${JSON.stringify(label)}]'); return el ? el.textContent.replace(/\\s+/g, " ") : ""; })()`);
  const waitPreview = async (label, needle, timeout = 15000) => {
    const end = Date.now() + timeout;
    while (Date.now() < end) {
      if ((await previewText(label)).includes(needle)) return true;
      await sleep(120);
    }
    return false;
  };

  await send("Page.enable");
  await send("Runtime.enable");
  await send("Page.bringToFront");

  /* 1. Customer Clarity Map */
  await go("/tools/customer-clarity-map");
  check("Clarity Map loads and is interactive", await waitFor(hydrated("Print brief")));
  check(
    "Clarity Map header art loads",
    await evaluate(
      `(() => { const img = document.querySelector('img[src*="/headers/customer-clarity-map.svg"]'); return Boolean(img && img.complete && img.naturalWidth > 0); })()`
    )
  );
  await evaluate("localStorage.clear()");
  await clickButton("Clear map");
  check(
    "Clear map shows 0% and lists missing fields",
    await waitFor(`(${bodyText}).includes("Still needed:") && (${bodyText}).includes("New customer")`)
  );
  await clickButton("Load sample");
  check(
    "Load sample restores the 100% brief",
    await waitFor(
      `(${bodyText}).includes("Essential fields are covered.") && (${bodyText}).includes("Northwind Logistics")`
    )
  );
  const savedBrief = await evaluate(
    `(() => { try { return JSON.parse(localStorage.getItem("trytools-sales-brief")).customer; } catch { return null; } })()`
  );
  check("Clarity Map saves the brief for other tools", savedBrief === "Northwind Logistics", savedBrief);
  const edited = await setField("Customer or company", "Acme Ltd");
  const editPreview = await waitPreview("Customer clarity map preview", "Acme Ltd");
  const editSaved = await waitFor(
    `JSON.parse(localStorage.getItem("trytools-sales-brief") || "{}").customer === "Acme Ltd"`
  );
  check("Customer edit updates the preview and saved brief", edited === "ok" && editPreview && editSaved, edited);
  await clickButton("Load sample");
  await waitFor(`JSON.parse(localStorage.getItem("trytools-sales-brief") || "{}").customer === "Northwind Logistics"`, 5000);
  check("Print brief button is present", await hasButton("Print brief"));

  /* 2. Sales Voice Check */
  await go("/tools/sales-voice-check");
  check("Voice Check loads and is interactive", await waitFor(hydrated("Back")));
  let voiceOk = true;
  for (let index = 0; index < 16; index += 1) {
    const before = await evaluate(bodyText);
    if (!before.includes(`Question ${index + 1} of 16`)) {
      voiceOk = false;
      break;
    }
    const clicked = await evaluate(
      `(() => { const group = document.querySelector('[role="group"][aria-label="Choose the reply closest to what you would do"]'); const b = group && group.querySelector("button"); if (!b) return false; b.click(); return true; })()`
    );
    if (!clicked) {
      voiceOk = false;
      break;
    }
    const next =
      index === 15
        ? `(${bodyText}).includes("Your selling style:")`
        : `(${bodyText}).includes(${JSON.stringify(`Question ${index + 2} of 16`)})`;
    if (!(await waitFor(next, 5000))) {
      voiceOk = false;
      break;
    }
  }
  check("Voice Check completes 16 answers", voiceOk);
  const voiceSummary = await evaluate(bodyText);
  check(
    "Voice Check shows a style and tips for other styles",
    /Your selling style: (Partner|Supporter|Driver|Observer)/.test(voiceSummary) &&
      voiceSummary.includes("When you meet another style") &&
      ["Supporter:", "Partner:", "Observer:", "Driver:"].every((part) => voiceSummary.includes(part))
  );
  const noteInVoice = await evaluate(
    `(() => { const el = document.querySelector('[aria-label="Saved customer brief"]'); return el ? el.innerText : ""; })()`
  );
  check("Voice Check reads the saved brief", noteInVoice.includes("Northwind Logistics"));
  await clickButton("Retake the check");
  check("Retake resets the check", await waitFor(`(${bodyText}).includes("Question 1 of 16")`));

  /* 3. Objection Rehearsal */
  await go("/tools/objection-rehearsal?scenario=trust");
  check("Objection Rehearsal loads and is interactive", await waitFor(hydrated("Send reply")));
  check(
    "Deep link opens the Trust objection",
    await waitFor(`(() => { const b = [...document.querySelectorAll('[role="group"][aria-label="Choose an objection"] button')].find((x) => x.textContent.trim() === "Trust"); return Boolean(b && b.getAttribute("aria-pressed") === "true"); })()`)
  );
  check(
    "Saved brief shows in Objection Rehearsal",
    await waitFor(`Boolean(document.querySelector('[aria-label="Saved customer brief"]'))`)
  );
  await clickButton("Your own");
  check("Custom objection fields appear", await waitFor(`(${bodyText}).includes("Their objection")`));
  const prefill = await evaluate(
    `(() => { const get = (labelText) => { const l = [...document.querySelectorAll("label")].find((el) => el.textContent.trim() === labelText); const el = l && document.getElementById(l.htmlFor); return el ? el.value : ""; }; return { name: get("Customer name or role (optional)"), outcome: get("What result matters to them (optional)") }; })()`
  );
  check(
    "Custom objection prefills from the brief",
    prefill.name.length > 0 && prefill.outcome.length > 0,
    JSON.stringify(prefill)
  );
  await setField("Their objection", "Your setup takes too long for our team.");
  await setField("What result matters to them (optional)", "go live in one week, avoid overtime");
  await setField(
    "Your reply",
    "That is a fair concern. What would make a one-week start worth it for your team? Teams like yours go live in one week and avoid overtime. Can we map the first week together on Friday?"
  );
  await clickButton("Send reply");
  check("Custom objection gives feedback", await waitFor(`Boolean(document.querySelector('[aria-label="Reply feedback"]'))`));
  const customFeedback = await previewText("Reply feedback");
  const hasEvidence = await evaluate(
    `(() => { const el = document.querySelector('[aria-label="Reply feedback"]'); return Boolean(el && [...el.querySelectorAll("p")].some((p) => p.textContent.startsWith("\\u201c"))); })()`
  );
  const afterCustom = await evaluate(bodyText);
  check(
    "Custom objection scores 100, shows evidence and hides the model reply",
    customFeedback.includes("100/100") &&
      afterCustom.includes("Best for this objection: 100/100 in 1 try") &&
      hasEvidence &&
      !(await hasButton("Show a stronger reply")),
    customFeedback.slice(0, 120)
  );
  check(
    "Custom run is saved in local history",
    await waitFor(
      `(() => { try { const h = JSON.parse(localStorage.getItem("trytools-objection-history") || "{}"); return Boolean(h.custom && h.custom.best === 100 && h.custom.rounds === 1); } catch { return false; } })()`
    )
  );
  check("Copy feedback button is present", await hasButton("Copy feedback"));
  await clickButton("Price");
  check("Price objection opens", await waitFor(`(${bodyText}).includes("Jordan, budget owner")`));
  await setField(
    "Your reply",
    "I hear you. What would the extra spend need to return for this to feel like an easy yes? The pilot saves about ten hours a week and pays for itself this quarter. Would that work for you?"
  );
  await clickButton("Send reply");
  check("Price feedback scores 100", await waitPreview("Reply feedback", "100/100"));
  check(
    "Stronger reply toggle shows the model reply",
    (await clickButton("Show a stronger reply")) && (await waitFor(`(${bodyText}).includes("One stronger reply")`))
  );
  check("Price record shows in the toolbar", (await evaluate(bodyText)).includes("in 1 try"));

  /* 4. Sales Conversation Planner */
  await go("/tools/sales-conversation-planner");
  check("Planner loads and is interactive", await waitFor(hydrated("Print plan")));
  check(
    "Planner shows the saved brief and button",
    await waitFor(
      `Boolean(document.querySelector('[aria-label="Saved customer brief"]')) && (${bodyText}).includes("Use customer brief")`
    )
  );
  await setField("Customer or company", "Temp Co");
  check("Customer edit updates the plan preview", await waitPreview("Conversation plan preview", "Temp Co"));
  await clickButton("Use customer brief");
  check(
    "Use customer brief fills customer and focus",
    (await waitPreview("Conversation plan preview", "Northwind Logistics")) &&
      (await waitPreview("Conversation plan preview", "Cut late deliveries"))
  );
  const timerBefore = await previewText("Call timer");
  await clickButton("Start");
  const timerRunning = await waitPreview("Call timer", "Pause", 5000);
  await sleep(1400);
  const timerAfter = await previewText("Call timer");
  check(
    "Call timer starts and counts down",
    timerRunning && timerAfter !== timerBefore && timerAfter.includes("1. Launch"),
    `${timerBefore.replace(/\s+/g, " ")} -> ${timerAfter.replace(/\s+/g, " ")}`
  );
  await clickButton("Pause");
  check("Copy agenda and Print plan are present", (await hasButton("Copy agenda")) && (await hasButton("Print plan")));
  const savedPlan = await evaluate(
    `(() => { try { const p = JSON.parse(localStorage.getItem("trytools-sales-plan") || "null"); return p ? { customer: p.customer, launch: p.fields.launch_humanize } : null; } catch { return null; } })()`
  );
  check(
    "Plan is saved for Meeting Mirror",
    Boolean(savedPlan && savedPlan.customer === "Northwind Logistics" && savedPlan.launch.length > 0),
    JSON.stringify(savedPlan)
  );

  /* 5. Meeting Mirror at phone width */
  await viewport(390, 844, true);
  await go("/tools/sales-meeting-review");
  check("Meeting Mirror loads and is interactive", await waitFor(hydrated("Quick review")));
  check(
    "Brief note and 15 rating groups appear",
    await waitFor(
      `Boolean(document.querySelector('[aria-label="Saved customer brief"]')) && [...document.querySelectorAll('[role="group"]')].filter((g) => g.querySelectorAll("button").length === 5).length === 15`
    )
  );
  const mobile = await evaluate(
    `(() => { const groups = [...document.querySelectorAll('[role="group"]')].filter((g) => g.querySelectorAll("button").length === 5); const buttons = groups.flatMap((g) => [...g.querySelectorAll("button")]); return { overflow: document.documentElement.scrollWidth > window.innerWidth, scroll: document.documentElement.scrollWidth, width: window.innerWidth, minSize: Math.min(...buttons.map((b) => { const r = b.getBoundingClientRect(); return Math.min(r.width, r.height); })), labelsOk: groups.every((g) => Boolean(g.getAttribute("aria-label")) && [...g.querySelectorAll("button")].every((b) => (b.getAttribute("aria-label") || "").includes(g.getAttribute("aria-label")))) }; })()`
  );
  check("Meeting Mirror has no sideways scroll at 390 px", !mobile.overflow, `${mobile.scroll} > ${mobile.width}`);
  check("Rating buttons are at least 44 px", mobile.minSize >= 44, `smallest ${mobile.minSize} px`);
  check("Rating buttons carry the statement in their labels", mobile.labelsOk);
  const focused = await evaluate(
    `(() => { const g = [...document.querySelectorAll('[role="group"]')].filter((x) => x.querySelectorAll("button").length === 5)[0]; const b = [...g.querySelectorAll("button")].find((x) => x.textContent.trim() === "2"); b.focus(); return document.activeElement === b; })()`
  );
  await send("Input.dispatchKeyEvent", {
    type: "keyDown",
    key: "Enter",
    code: "Enter",
    text: "\r",
    unmodifiedText: "\r",
    windowsVirtualKeyCode: 13,
    nativeVirtualKeyCode: 13,
  });
  await sleep(120);
  await send("Input.dispatchKeyEvent", {
    type: "keyUp",
    key: "Enter",
    code: "Enter",
    windowsVirtualKeyCode: 13,
    nativeVirtualKeyCode: 13,
  });
  check(
    "Keyboard Enter selects a rating",
    await waitFor(
      `(() => { const g = [...document.querySelectorAll('[role="group"]')].filter((x) => x.querySelectorAll("button").length === 5)[0]; const b = [...g.querySelectorAll("button")].find((x) => x.textContent.trim() === "2"); return b.getAttribute("aria-pressed") === "true"; })()`,
      5000
    ),
    `focused=${focused}`
  );
  check("Answered count updates", await waitFor(`(${bodyText}).includes("1 of 15 answered")`));
  await evaluate(
    `(() => { const pattern = [4, 4, 4, 2, 2, 2, 3, 3, 3, 1, 1, 1, 4, 4, 4]; const groups = [...document.querySelectorAll('[role="group"]')].filter((x) => x.querySelectorAll("button").length === 5); if (groups.length !== 15) return 0; groups.forEach((g, i) => { const b = [...g.querySelectorAll("button")].find((x) => x.textContent.trim() === String(pattern[i])); if (b) b.click(); }); return groups.length; })()`
  );
  check(
    "Review summary shows 70/100 with stage scores",
    await waitFor(
      `(() => { const el = document.querySelector('[aria-label="Meeting review summary"]'); if (!el) return false; const t = el.innerText.replace(/\\s+/g, " "); return t.includes("70/100") && t.includes("100/100") && t.includes("25/100"); })()`
    )
  );
  const reviewInfo = await evaluate(
    `(() => { const el = document.querySelector('[aria-label="Meeting review summary"]'); const t = el ? el.innerText.replace(/\\s+/g, " ") : ""; const link = document.querySelector('a[href="/tools/objection-rehearsal?scenario=trust"]'); return { planned: (t.match(/You planned:/g) || []).length, linkText: link ? link.textContent.replace(/\\s+/g, " ").trim() : null }; })()`
  );
  check("Review compares each stage with the saved plan", reviewInfo.planned >= 3, String(reviewInfo.planned));
  check(
    "Review links the lowest stage to a practice drill",
    Boolean(reviewInfo.linkText && reviewInfo.linkText.includes("Practise Defuse")),
    reviewInfo.linkText
  );
  check(
    "Use customer brief fills the meeting name",
    (await clickButton("Use customer brief")) &&
      (await waitFor(
        `(() => { const l = [...document.querySelectorAll("label")].find((el) => el.textContent.trim() === "Meeting with (optional)"); const el = l && document.getElementById(l.htmlFor); return Boolean(el && el.value === "Northwind Logistics"); })()`
      ))
  );
  await clickButton("Scan a transcript");
  check("Transcript tab opens", await waitFor(`(${bodyText}).includes("Conversation transcript")`));
  const transcript = [
    "Seller: Thank you for your time, Maya. That sounds stressful. How is that impacting your team?",
    "Customer: We are behind on deliveries every week and the team is really tired of it.",
    "Seller: I hear you. What would help most this week? Can we book a review on Friday?",
    "Customer: Yes, Friday works for me. Please send a plan before then.",
  ].join("\n");
  await setField("Conversation transcript", transcript);
  check(
    "Labeled transcript shows talk share and seller questions",
    await waitFor(`(${bodyText}).includes("Your talk share") && (${bodyText}).includes("Your questions")`)
  );
  const scanStats = await evaluate(
    `(() => { const get = (label) => { const p = [...document.querySelectorAll("p")].find((el) => el.textContent.trim() === label); return p && p.nextElementSibling ? p.nextElementSibling.textContent.trim() : null; }; return { share: get("Your talk share"), questions: get("Your questions") }; })()`
  );
  check(
    "Talk share is a percent and seller questions are counted",
    /^\d+%$/.test(scanStats.share || "") && Number(scanStats.questions) === 3,
    JSON.stringify(scanStats)
  );
  check(
    "Transcript results have no sideways scroll at 390 px",
    !(await evaluate("document.documentElement.scrollWidth > window.innerWidth"))
  );

  /* 6. Sales category guide */
  await viewport(1440, 900, false);
  await go("/categories/sales");
  check("Sales category shows the how-to guide", await waitFor(`(${bodyText}).includes("How to use these together")`));
  const guide = await evaluate(
    `(() => { const sec = document.querySelector('section[aria-label="How to use the Sales tools together"]'); if (!sec) return null; return { steps: sec.querySelectorAll("li").length, links: [...sec.querySelectorAll("a")].map((a) => a.getAttribute("href")).join(",") }; })()`
  );
  check(
    "Guide lists five steps with the five tool links",
    Boolean(
      guide &&
        guide.steps === 5 &&
        guide.links ===
          "/tools/customer-clarity-map,/tools/sales-conversation-planner,/tools/objection-rehearsal,/tools/sales-meeting-review,/tools/sales-voice-check"
    ),
    JSON.stringify(guide)
  );

  /* 7. No runtime errors */
  check("No page errors or console errors", pageErrors.length === 0, pageErrors.slice(0, 3).join(" | "));

  const passed = results.filter((item) => item.ok).length;
  console.log(`\nSales UI smoke: ${passed}/${results.length} checks passed.`);
  await cleanup();
  process.exit(failed ? 1 : 0);
} catch (error) {
  console.error("FAIL sales UI smoke:", error?.message || error);
  await cleanup();
  process.exit(1);
}
