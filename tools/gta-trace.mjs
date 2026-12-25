// Gnome Theft Auto browser trace: the same circling run as gta-cpuprofile.mjs, but recorded as a Chrome trace, to
// see what the CPU profile cannot: how the renderer's main thread splits between script, style/layout/paint and the
// compositor commit, and how busy the GPU process is (if it is near 100%, the frame is waiting on draw-call decoding
// and the driver, not on JavaScript). The dev server must be running.
//
//   node tools/gta-trace.mjs [url] [--at 60,-60] [--label turfton] [--cpu 1] [--seconds 8] [--quality medium]
//        [--variant baseline|norender] [--out file.md]
import fs from 'node:fs';
import puppeteer from 'puppeteer-core';

const args = process.argv.slice(2);
const opt = (name, dflt) => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : dflt; };
const url = args.find((a) => a.startsWith('http')) ?? 'http://localhost:5198/';
const [cx, cz] = opt('at', '60,-60').split(',').map(Number);
const label = opt('label', 'run');
const rate = Number(opt('cpu', '1'));
const seconds = Number(opt('seconds', '8'));
const quality = opt('quality', 'medium');
const variant = opt('variant', 'baseline');
const outFile = opt('out', '');

const BROWSERS = [
  process.env.DEMO_BROWSER,
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
].filter(Boolean);
const exe = BROWSERS.find((p) => fs.existsSync(p));
if (!exe) { console.error('gta-trace: no Chrome or Edge found; set DEMO_BROWSER to its executable path'); process.exit(2); }

const browser = await puppeteer.launch({ executablePath: exe, headless: 'new', protocolTimeout: 900_000, args: ['--ignore-gpu-blocklist', '--use-angle=default'] });
const page = await browser.newPage();
await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const cdp = await page.createCDPSession();
if (rate > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate });

const R = 70;
await page.goto(`${url}?offline&no-intro&debug&drive=arcade&mount=zero-turn&mountat=${cx + R},${cz},3.14&quality=${quality}`, { waitUntil: 'load' });
await page.waitForFunction(() => window.__gta?.player?.vehicle, { timeout: 300_000 });
await page.evaluate((cx, cz, R) => {
  const g = window.__gta;
  window.__spike = { frames: [], on: true };
  let a = 0, last = performance.now();
  const step = (t) => {
    const dt = Math.min(0.1, (t - last) / 1000);
    window.__spike.frames.push(t - last);
    last = t;
    a += (25 / R) * dt;
    const v = g.player.vehicle;
    if (v) { v.x = cx + Math.cos(a) * R; v.z = cz + Math.sin(a) * R; v.yaw = Math.atan2(-Math.sin(a), Math.cos(a)); v.speed = 25; v.sunk = false; }
    if (window.__spike.on) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}, cx, cz, R);
await new Promise((r) => setTimeout(r, 10_000));
if (variant === 'norender') await page.evaluate(() => { window.__gta.renderer.render = () => {}; });
await new Promise((r) => setTimeout(r, 2000));
await page.evaluate(() => { window.__spike.frames.length = 0; });

await page.tracing.start({ categories: ['devtools.timeline', 'toplevel', 'gpu', 'viz', 'cc', 'blink', 'v8'] });
await new Promise((r) => setTimeout(r, seconds * 1000));
const buf = await page.tracing.stop();
const frames = await page.evaluate(() => { window.__spike.on = false; return window.__spike.frames.slice().sort((a, b) => a - b); });
await browser.close();

const events = JSON.parse(Buffer.from(buf).toString('utf8')).traceEvents;
const threadName = new Map(), procName = new Map();
for (const e of events) {
  if (e.ph !== 'M') continue;
  if (e.name === 'thread_name') threadName.set(`${e.pid}:${e.tid}`, e.args.name);
  if (e.name === 'process_name') procName.set(e.pid, e.args.name);
}
// Self time by event name per thread: sort complete events by start, keep a stack, charge each to itself less its children.
const byThread = new Map();
for (const e of events) {
  if (e.ph !== 'X' || !e.dur) continue;
  const k = `${e.pid}:${e.tid}`;
  if (!byThread.has(k)) byThread.set(k, []);
  byThread.get(k).push(e);
}
let t0 = Infinity, t1 = 0;
for (const e of events) if (e.ph === 'X' && e.ts) { t0 = Math.min(t0, e.ts); t1 = Math.max(t1, e.ts + (e.dur ?? 0)); }
const wall = t1 - t0;
const summary = [];
for (const [k, list] of byThread) {
  list.sort((a, b) => a.ts - b.ts || b.dur - a.dur);
  const self = new Map();
  const stack = [];
  let busy = 0;
  for (const e of list) {
    while (stack.length && stack[stack.length - 1].ts + stack[stack.length - 1].dur <= e.ts) stack.pop();
    if (stack.length) { const p = stack[stack.length - 1]; self.set(p.name, (self.get(p.name) ?? 0) - e.dur); } else busy += e.dur;
    self.set(e.name, (self.get(e.name) ?? 0) + e.dur);
    stack.push(e);
  }
  const pid = Number(k.split(':')[0]);
  summary.push({ name: `${procName.get(pid) ?? pid} / ${threadName.get(k) ?? k}`, busy, self });
}
summary.sort((a, b) => b.busy - a.busy);

const out = [];
const f = frames;
out.push(`## trace ${label} (${variant}): cpu /${rate}, quality ${quality}, ${seconds} s at (${cx}, ${cz})`, '');
out.push(`- frames ${f.length}, avg ${(f.reduce((a, b) => a + b, 0) / Math.max(1, f.length)).toFixed(1)} ms, p50 ${(f[Math.floor(f.length * 0.5)] ?? 0).toFixed(1)}, p95 ${(f[Math.floor(f.length * 0.95)] ?? 0).toFixed(1)}`);
out.push(`- traced wall time ${(wall / 1000).toFixed(0)} ms`, '', 'Threads by busy time (share of wall time), with their top events by self time:', '');
for (const s of summary.slice(0, 6)) {
  out.push(`    ${((s.busy / wall) * 100).toFixed(0).padStart(3)}% busy, ${(s.busy / 1000 / Math.max(1, f.length)).toFixed(1)} ms per frame  ${s.name}`);
  for (const [n, us] of [...s.self].sort((a, b) => b[1] - a[1]).slice(0, 9)) if (us / wall >= 0.005) out.push(`          ${((us / wall) * 100).toFixed(1).padStart(5)}%  ${n}`);
}
out.push('');
const text = out.join('\n');
console.log(text);
if (outFile) fs.appendFileSync(outFile, `${text}\n`);
