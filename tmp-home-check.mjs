import { spawn } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const PORT = 9242;
const BASE = "http://127.0.0.1:3038";
const profile = mkdtempSync(path.join(tmpdir(), "home-check-"));
const chrome = spawn(CHROME, [
  "--headless=new", `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`,
  "--no-first-run", "--no-default-browser-check", "--disable-gpu", "--window-size=1240,1200", "about:blank",
], { stdio: "ignore" });
for (let i = 0; i < 100; i += 1) {
  try { if ((await fetch(`http://127.0.0.1:${PORT}/json/version`)).ok) break; } catch {}
  await new Promise((r) => setTimeout(r, 200));
}
const tab = await (await fetch(`http://127.0.0.1:${PORT}/json/new?about:blank`, { method: "PUT" })).json();
const ws = new WebSocket(tab.webSocketDebuggerUrl);
await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
let nextId = 1;
const pending = new Map();
const errors = [];
ws.onmessage = (event) => {
  const msg = JSON.parse(event.data);
  if (msg.id && pending.has(msg.id)) {
    const { resolve, reject } = pending.get(msg.id);
    pending.delete(msg.id);
    msg.error ? reject(new Error(JSON.stringify(msg.error))) : resolve(msg.result);
    return;
  }
  if (msg.method === "Runtime.exceptionThrown") errors.push(msg.params.exceptionDetails?.exception?.description ?? "exception");
  if (msg.method === "Page.javascriptDialogOpening") send("Page.handleJavaScriptDialog", { accept: true }).catch(() => {});
};
function send(method, params = {}) {
  const id = nextId++;
  return new Promise((resolve, reject) => { pending.set(id, { resolve, reject }); ws.send(JSON.stringify({ id, method, params })); });
}
async function js(expression) {
  const r = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? "eval error");
  return r.result.value;
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const note = (m) => console.log("OK", m);
async function waitFor(expression, label, timeout = 25000) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    try { if (await js(expression)) return true; } catch {}
    await sleep(250);
  }
  throw new Error(`timeout: ${label}`);
}
const shot = async (name) => {
  const result = await send("Page.captureScreenshot", { format: "png" });
  writeFileSync(name, Buffer.from(result.data, "base64"));
};

try {
  await send("Page.enable");
  await send("Runtime.enable");
  await send("Page.navigate", { url: BASE });
  await waitFor(`document.body && document.body.innerText.toLowerCase().includes("suggested apps")`, "home page");

  const first = await js(`(() => {
    const section = [...document.querySelectorAll('section')].find((s) => s.innerText.toLowerCase().includes('suggested apps'));
    const links = [...section.querySelectorAll('a[href^="/tools/"]')].map((a) => ({ href: a.getAttribute('href'), name: a.innerText.split('\\n')[0] }));
    const az = document.querySelector('#all-tools');
    const azLinks = az ? [...az.querySelectorAll('a')].filter((a) => a.getAttribute('href') && !a.getAttribute('href').startsWith('#')) : [];
    const letters = az ? [...az.querySelectorAll('a[href^="#az-"]')].map((a) => a.textContent.trim()) : [];
    const text = az?.innerText || '';
    return {
      suggested: links,
      headings: [...document.querySelectorAll('h2')].map((h) => h.textContent.trim()).slice(0, 8),
      letters,
      letterCount: letters.length,
      azLinkCount: azLinks.length,
      azHasLast: text.slice(-400),
      hasClassics: document.body.innerText.includes('Start with the classics'),
      azTextStart: text.slice(0, 200),
    };
  })()`);
  note(`first load: ${JSON.stringify({ suggested: first.suggested.map((s) => s.name), headings: first.headings, letters: first.letters.length, azLinks: first.azLinkCount, hasClassics: first.hasClassics })}`);
  note(`A-Z starts: ${JSON.stringify(first.azTextStart)}`);

  await send("Page.reload");
  await waitFor(`document.body && document.body.innerText.toLowerCase().includes("suggested apps")`, "home reload");
  const second = await js(`(() => {
    const section = [...document.querySelectorAll('section')].find((s) => s.innerText.toLowerCase().includes('suggested apps'));
    return [...section.querySelectorAll('a[href^="/tools/"]')].map((a) => a.innerText.split('\\n')[0]);
  })()`);
  note(`second load suggested: ${JSON.stringify(second)}`);
  note(`first four differ: ${JSON.stringify(first.suggested.slice(0, 4).map((s) => s.name))}`);

  const az = await js(`(() => {
    const section = document.querySelector('#all-tools');
    const links = [...section.querySelectorAll('a')].filter((a) => a.getAttribute('href') && !a.getAttribute('href').startsWith('#'));
    const names = links.map((a) => a.innerText.split('\\n')[0].trim());
    return { count: links.length, unique: new Set(links.map((a) => a.getAttribute('href'))).size, first: names.slice(0, 5), last: names.slice(-5) };
  })()`);
  note(`A-Z links: ${JSON.stringify(az)}`);

  const samples = ["/tools/word-counter", "/tools/ritual-builder", "/tools/altar-inventory"];
  for (const url of samples) {
    const response = await fetch(`${BASE}${url}`, { redirect: "follow" });
    note(`${url} -> ${response.status}`);
  }

  await js(`document.querySelector('#all-tools').scrollIntoView()`);
  await sleep(500);
  await shot("tmp-home-az.png");
  await js(`window.scrollTo(0, 0)`);
  await sleep(300);
  await shot("tmp-home-top.png");
  note(`console errors: ${JSON.stringify(errors.slice(0, 5))}`);
} catch (error) {
  console.error("FAILED:", error.message);
  console.error("body:", await js(`document.body.innerText.slice(0, 400)`).catch(() => "?"));
  process.exitCode = 1;
} finally {
  ws.close();
  chrome.kill();
}
