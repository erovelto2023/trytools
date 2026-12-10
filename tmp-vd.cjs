// Temporary: check the vendors page and API.
const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { MongoClient } = require('mongodb');

const BASE = 'http://127.0.0.1:3001';
const CHROME = 'C:/Users/erove/AppData/Local/ms-playwright/chromium-1223/chrome-win64/chrome.exe';
const OUT = path.join(os.tmpdir(), 'aura-vd');
const PROFILE = path.join(os.tmpdir(), 'aura-vd-profile');
const email = `vd-${Date.now()}@example.com`;
const iso = (d) => new Date(Date.now() + d * 86400000).toISOString().slice(0, 10);

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  const reg = await fetch(`${BASE}/api/auth/register`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'VD Check', email, password: 'VdPass123!' })
  });
  const cookie = (reg.headers.get('set-cookie') || '').split(';')[0];
  const api = (p, method = 'GET', body) => fetch(BASE + p, {
    method, headers: { 'Content-Type': 'application/json', cookie },
    body: body === undefined ? undefined : JSON.stringify(body)
  });

  const add = async (body) => {
    const res = await api('/api/vendors', 'POST', body);
    return { status: res.status, body: res.status === 200 ? await res.json() : await res.text() };
  };

  const venue = await add({
    name: 'Garden Estate', category: 'Venue', status: 'Booked', quote: 12000,
    contact: 'Sam Reed', phone: '555-0142', email: 'sam@gardenestate.com',
    city: 'Hudson', state: 'NY', address: '12 River Road', notes: 'Ceremony on the lawn.'
  });
  console.log('add venue:', venue.status, venue.body.status, venue.body.quote);
  const photo = await add({ name: 'Lens & Light', category: 'Photography', status: 'Contacted', quote: 4500, email: 'hi@lenslight.com', contact: 'Ava Lin' });
  await add({ name: 'Bloom Floral', category: 'Florist', status: 'Considering', quote: 1800, phone: '555-0199' });
  const odd = await add({ name: 'Odd Co', category: 'Cake', status: 'Unknown', quote: -50 });
  console.log('odd cleaned:', odd.body.status, odd.body.quote);
  console.log('no name rejected:', (await add({ category: 'Venue' })).status);
  console.log('bad put rejected:', (await api('/api/vendors', 'PUT', { _id: 'nope', name: 'X' })).status);

  const edited = await (await api('/api/vendors', 'PUT', { ...photo.body, quote: 5000, notes: 'Includes album.' })).json();
  console.log('edited:', edited.quote, edited.notes);

  await api('/api/payments', 'POST', { label: 'Venue deposit', vendor: 'Garden Estate', amount: 6000, dueDate: iso(10) });
  await api('/api/payments', 'POST', { label: 'Venue balance', vendor: 'Garden Estate', amount: 4000, dueDate: iso(90), paid: true });

  const list = await (await api('/api/vendors')).json();
  console.log('vendors:', list.length, '| first name:', list[0]?.name, '| ids are strings:', list.every((v) => typeof v._id === 'string'));

  const chrome = spawn(CHROME, ['--headless=new', '--remote-debugging-port=9339', `--user-data-dir=${PROFILE}`, '--no-first-run', 'about:blank'], { stdio: 'ignore' });
  let wsUrl;
  for (let i = 0; i < 40 && !wsUrl; i++) {
    await new Promise(r => setTimeout(r, 500));
    try { wsUrl = (await (await fetch('http://127.0.0.1:9339/json/version')).json()).webSocketDebuggerUrl; } catch {}
  }
  const ws = new WebSocket(wsUrl);
  await new Promise(r => ws.addEventListener('open', r));
  let id = 0;
  const pending = new Map();
  ws.addEventListener('message', ev => {
    const m = JSON.parse(ev.data);
    if (m.id && pending.has(m.id)) { pending.get(m.id)(m.result); pending.delete(m.id); }
  });
  const call = (method, params = {}, sessionId) => new Promise(res => {
    const msgId = ++id;
    pending.set(msgId, res);
    ws.send(JSON.stringify({ id: msgId, method, params, sessionId }));
  });
  const { targetId } = await call('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await call('Target.attachToTarget', { targetId, flatten: true });
  await call('Page.enable', {}, sessionId);
  await call('Runtime.enable', {}, sessionId);
  await call('Network.enable', {}, sessionId);
  await call('Network.setCookie', { name: 'trytools_session', value: cookie.split('=')[1], domain: '127.0.0.1', path: '/' }, sessionId);
  const evaluate = async (expression) => {
    const res = await call('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }, sessionId);
    return res.result?.value;
  };
  const screenshot = async (name) => {
    const res = await call('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true }, sessionId);
    fs.writeFileSync(path.join(OUT, `${name}.png`), Buffer.from(res.data, 'base64'));
  };

  await call('Emulation.setDeviceMetricsOverride', { width: 1400, height: 1150, deviceScaleFactor: 1, mobile: false }, sessionId);
  await call('Page.navigate', { url: `${BASE}/planner/vendors` }, sessionId);
  await new Promise(r => setTimeout(r, 3200));
  await screenshot('desktop');
  console.log('stats text:', await evaluate(`document.body.innerText.includes('$18,800')`), '| unpaid:', await evaluate(`document.body.innerText.includes('$6,000 unpaid')`));

  await evaluate(`(() => { const input = document.querySelector('input[aria-label="Search vendors"]'); const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set; setter.call(input, 'garden'); input.dispatchEvent(new Event('input', { bubbles: true })); })()`);
  await new Promise(r => setTimeout(r, 500));
  console.log('search cards:', await evaluate(`document.querySelectorAll('.vendor-card').length`));
  await evaluate(`(() => { const input = document.querySelector('input[aria-label="Search vendors"]'); const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set; setter.call(input, ''); input.dispatchEvent(new Event('input', { bubbles: true })); })()`);
  await new Promise(r => setTimeout(r, 500));

  await evaluate(`(() => { const b = [...document.querySelectorAll('button')].find(x => x.textContent.trim() === 'Open'); if (b) { b.click(); return true; } return false; })()`);
  await new Promise(r => setTimeout(r, 600));
  await screenshot('modal');
  console.log('modal payments:', await evaluate(`document.querySelector('[aria-label="Vendor details"]')?.innerText.replace(/\\s+/g, ' ').match(/Payments for this vendor.{0,80}/)?.[0]`));
  await evaluate(`document.querySelector('[aria-label="Close"]')?.click()`);
  await new Promise(r => setTimeout(r, 400));

  await call('Emulation.setDeviceMetricsOverride', { width: 390, height: 900, deviceScaleFactor: 1, mobile: true }, sessionId);
  await call('Page.navigate', { url: `${BASE}/planner/vendors` }, sessionId);
  await new Promise(r => setTimeout(r, 3000));
  await screenshot('phone');

  await call('Emulation.setDeviceMetricsOverride', { width: 1200, height: 900, deviceScaleFactor: 1, mobile: false }, sessionId);
  await call('Page.navigate', { url: `${BASE}/planner/vendors` }, sessionId);
  await new Promise(r => setTimeout(r, 2500));
  await call('Emulation.setEmulatedMedia', { media: 'print' }, sessionId);
  await new Promise(r => setTimeout(r, 500));
  await screenshot('print');
  await call('Emulation.setEmulatedMedia', { media: 'screen' }, sessionId);

  ws.close();
  chrome.kill();

  const client = await MongoClient.connect(process.env.MONGODB_URI);
  const user = await client.db('trytools').collection('users').findOne({ email });
  if (user) {
    const planner = client.db('wedding-planner');
    for (const c of await planner.listCollections().toArray()) {
      await planner.collection(c.name).deleteMany({ userId: String(user._id) });
    }
    await client.db('trytools').collection('users').deleteOne({ _id: user._id });
    console.log('temp user removed');
  }
  await client.close();
}
main().catch(e => { console.error(e); process.exit(1); });
