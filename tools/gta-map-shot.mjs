// Opens the Gnome Theft Auto big map (M) in headless Edge at a phone size and saves a screenshot.
// Usage: node tools/gta-map-shot.mjs <dev-server-url> <out.png> [390x844]
import puppeteer from 'puppeteer-core';
const [base = 'http://localhost:7901', out = 'map.png', size = '390x844'] = process.argv.slice(2);
const [w, h] = size.split('x').map(Number);
const exe = process.env.EDGE ?? 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const browser = await puppeteer.launch({ executablePath: exe, headless: 'new', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
await page.setViewport({ width: w, height: h, deviceScaleFactor: 2 });
await page.goto(`${base}/?offline&no-intro&debug`, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('#gta-hud', { timeout: 60000 });
await page.waitForFunction(() => !document.body.innerText.includes('Planting the gnomes') && !!window.__gta, { timeout: 180000 });
await new Promise((r) => setTimeout(r, 4000));
await page.keyboard.press('KeyM');
await new Promise((r) => setTimeout(r, 3000));
await page.screenshot({ path: out });
await browser.close();
