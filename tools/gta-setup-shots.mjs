// Captures the returning-player setup of each scene id: node tools/gta-setup-shots.mjs <base-url> <out-dir> <id>... [--wait 3]
// e.g. base-url http://localhost:9101/. Phone viewport 390x844. The dev server must be running.
import fs from 'node:fs';
import path from 'node:path';
import puppeteer from 'puppeteer-core';

const args = process.argv.slice(2);
const wi = args.indexOf('--wait');
const wait = (wi >= 0 ? Number(args[wi + 1]) : 3) * 1000;
const [base, outDir, ...rest] = args.filter((a, i) => !(a === '--wait' || (wi >= 0 && i === wi + 1)));
const exe = [process.env.DEMO_BROWSER, 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe', 'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe', 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'].filter(Boolean).find((p) => fs.existsSync(p));
fs.mkdirSync(outDir, { recursive: true });
const browser = await puppeteer.launch({ executablePath: exe, headless: 'new', protocolTimeout: 300_000, args: ['--ignore-gpu-blocklist', '--use-angle=default'] });
try {
  for (const id of rest) {
    const page = await browser.newPage();
    await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.goto(`${base}?offline&no-intro&debug&cutscene=${id}&setup=100`, { waitUntil: 'load' });
    await page.waitForFunction(() => window.__gta?.player, { timeout: 120_000 }).catch(() => {});
    await new Promise((r) => setTimeout(r, wait));
    const file = path.join(outDir, `${id}.png`);
    await page.screenshot({ path: file });
    console.log(`${id}: ${file}${errors.length ? `  (errors: ${errors.slice(0, 2).join(' | ')})` : ''}`);
    await page.close();
  }
} finally { await browser.close(); }
