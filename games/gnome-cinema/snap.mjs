#!/usr/bin/env node
// Screenshots of the cinema for checking shots by eye, and the console errors on the way.
// Usage (with a dev server up): node games/gnome-cinema/snap.mjs "<url>" <out-prefix> [seconds...]
// Example: node games/gnome-cinema/snap.mjs "http://localhost:5221/?shot=sky-chute" /tmp/x/chute 0.5 2 3.5
// writes /tmp/x/chute-0.5.png, chute-2.png, chute-3.5.png (seconds after load; a preview shot loops every 4 s).
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright');

const [url, prefix, ...times] = process.argv.slice(2);
if (!url || !prefix) {
  console.error('usage: node snap.mjs <url> <out-prefix> [seconds...]');
  process.exit(1);
}
const at = (times.length ? times : ['1', '2.5']).map(Number).sort((a, b) => a - b);
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
const errors = [];
page.on('console', (m) => { if (!m.text().includes('GL Driver Message') && (m.type() === 'error' || m.type() === 'warning')) errors.push(`${m.type()}: ${m.text()}`); });
page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
await page.goto(url, { waitUntil: 'load' });
const t0 = Date.now();
for (const s of at) {
  const wait = s * 1000 - (Date.now() - t0);
  if (wait > 0) await page.waitForTimeout(wait);
  const out = `${prefix}-${s}.png`;
  await page.screenshot({ path: out });
  console.log('wrote', out);
}
await browser.close();
if (errors.length) {
  console.log('console:');
  for (const e of errors) console.log('  ' + e);
} else {
  console.log('no console errors or warnings');
}
