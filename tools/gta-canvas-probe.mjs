// Canvas memory probe for Gnome Theft Auto (W4-25): loads the game in headless Chromium/Edge and counts every canvas
// created (document.createElement('canvas'), OffscreenCanvas) and the pixels they hold once the game is loaded.
//
//   node tools/gta-canvas-probe.mjs [WxH] [touch 0|1] [wait s]      (URL=http://localhost:9801/ by default; dev server up)
//   e.g. node tools/gta-canvas-probe.mjs 390x844 1 25
// Prints JSON: coarse (does the page see a coarse pointer), count, pixels (sum of width*height now), largest canvases.
// Canvases a game released after upload (resized to 1 x 1) count as 1 pixel.
import fs from 'node:fs';
import puppeteer from 'puppeteer-core';
const base = process.env.URL ?? 'http://localhost:9801/';
const [size = '390x844', touch = '1', waitS = '25'] = process.argv.slice(2);
const [w, h] = size.split('x').map(Number);
const exe = [process.env.DEMO_BROWSER, 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe', 'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe', 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].filter(Boolean).find((p) => fs.existsSync(p));
if (!exe) { console.error('no Chrome or Edge found; set DEMO_BROWSER'); process.exit(2); }
const browser = await puppeteer.launch({ executablePath: exe, headless: 'new', protocolTimeout: 300_000, args: ['--ignore-gpu-blocklist', '--use-angle=default'] });
try {
  const page = await browser.newPage();
  const isTouch = touch === '1';
  await page.setViewport({ width: w, height: h, deviceScaleFactor: 1, hasTouch: isTouch, isMobile: isTouch });
  await page.evaluateOnNewDocument(() => {
    const all = [];
    window.__canvases = all;
    const orig = document.createElement.bind(document);
    document.createElement = function (tag, o) {
      const el = orig(tag, o);
      if (String(tag).toLowerCase() === 'canvas') { all.push(el); const m = /\/src\/([\w/.-]+?)\.ts/.exec(String(new Error().stack).split('\n').slice(2).join(' ')); el.__src = m ? m[1] : '?'; }
      return el;
    };
    const OC = window.OffscreenCanvas;
    if (OC) window.OffscreenCanvas = class extends OC { constructor(a, b) { super(a, b); all.push(this); this.__src = 'OffscreenCanvas'; } };
  });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(`${base}?offline&no-intro&debug`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__gta?.player, { timeout: 180_000 }).catch(() => errors.push('no start'));
  await new Promise((r) => setTimeout(r, Number(waitS) * 1000));
  const res = await page.evaluate(() => {
    const all = window.__canvases;
    const px = all.map((c) => c.width * c.height);
    const total = px.reduce((a, b) => a + b, 0);
    const largest = all.map((c) => [c.width * c.height, `${c.width}x${c.height}`]).sort((a, b) => b[0] - a[0]).slice(0, 12).map((e) => e[1]);
    const by = {};
    for (const c of all) { const k = c.__src || '?'; const e = (by[k] ??= { n: 0, px: 0 }); e.n++; e.px += c.width * c.height; }
    const bySource = Object.entries(by).sort((a, b) => b[1].px - a[1].px).slice(0, 25).map(([k, v]) => `${k}: ${v.n} canvases, ${v.px} px`);
    return {
      bySource,
      coarse: matchMedia('(pointer: coarse)').matches,
      count: all.length,
      over256: px.filter((p) => p > 256 * 256).length,
      pixels: total,
      megapixels: +(total / 1e6).toFixed(2),
      largest,
    };
  });
  console.log(JSON.stringify({ viewport: size, touch: isTouch, errors: errors.slice(0, 5), ...res }, null, 2));
} finally { await browser.close(); }
