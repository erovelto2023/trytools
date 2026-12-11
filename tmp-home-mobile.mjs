import { spawn } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const PORT = 9244;
const profile = mkdtempSync(path.join(tmpdir(), "home-mobile-"));
const chrome = spawn(CHROME, [
  "--headless=new", `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`,
  "--no-first-run", "--no-default-browser-check", "--disable-gpu", "about:blank",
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
try {
  await send("Page.enable");
  await send("Runtime.enable");
  await send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await send("Page.navigate", { url: "http://127.0.0.1:3038/" });
  await sleep(3000);
  const nav = await js(`(() => {
    const nav = document.querySelector('nav[aria-label="Jump to a letter"]');
    return { chips: nav.querySelectorAll('a, span').length, letters: nav.innerText.replace(/\\s+/g, '') };
  })()`);
  console.log("NAV", JSON.stringify(nav));
  const overflow = await js(`document.documentElement.scrollWidth - document.documentElement.clientWidth`);
  console.log("H-OVERFLOW", overflow);
  await js(`document.querySelector('#all-tools').scrollIntoView()`);
  await sleep(600);
  let shot = await send("Page.captureScreenshot", { format: "png" });
  writeFileSync("tmp-home-mobile.png", Buffer.from(shot.data, "base64"));
  await send("Emulation.clearDeviceMetricsOverride");
  await js(`window.scrollTo(0, 0)`);
  await sleep(300);
  await send("Emulation.setDeviceMetricsOverride", { width: 1240, height: 1200, deviceScaleFactor: 1, mobile: false });
  await send("Page.reload");
  await sleep(2500);
  const az = await js(`(() => {
    const section = document.querySelector('#all-tools');
    const links = [...section.querySelectorAll('a')].filter((a) => a.getAttribute('href') && !a.getAttribute('href').startsWith('#'));
    return { tools: links.length, first: links[0]?.innerText.split('\\n')[0], last: links.at(-1)?.innerText.split('\\n')[0] };
  })()`);
  console.log("AZ", JSON.stringify(az));
  console.log("ERRORS", JSON.stringify(errors.slice(0, 4)));
} finally {
  ws.close();
  chrome.kill();
}
