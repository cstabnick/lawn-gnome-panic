// Round-3 UI shots: the Taxi in first person and the big map at default zoom.
//   node tools/gta-r3-ui-shots.mjs <url> <out-dir> <tag>   (tag: before | after)
import fs from 'node:fs';
import puppeteer from 'puppeteer-core';
const [url, outDir, tag = 'after'] = process.argv.slice(2);
const exe = [process.env.DEMO_BROWSER, 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe', 'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe'].filter(Boolean).find((p) => fs.existsSync(p));
fs.mkdirSync(outDir, { recursive: true });
const browser = await puppeteer.launch({ executablePath: exe, headless: 'new', protocolTimeout: 300_000, args: ['--ignore-gpu-blocklist', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
for (const [w, h, touch] of [[390, 844, true], [960, 600, false]]) {
  for (const mode of ['taxi', 'map']) {
    const page = await browser.newPage();
    await page.setViewport({ width: w, height: h, deviceScaleFactor: 1, hasTouch: touch, isMobile: touch });
    await page.evaluateOnNewDocument(() => { try { localStorage.setItem('gta.firstPerson', 'on'); } catch {} });
    await page.goto(`${url}/?offline&no-intro&debug`, { waitUntil: 'load' });
    await page.waitForFunction(() => window.__gta?.player, { timeout: 180_000 });
    await sleep(3000);
    if (mode === 'taxi') {
      await page.evaluate(() => {
        const g = window.__gta; const p = g.player;
        const v = g.spawn('taxi', p.x + 3, p.z + 3, 0);
        g.getIn(v);
      });
      await page.waitForFunction(() => !!window.__gta.player.vehicle, { timeout: 90_000 }).catch(() => console.error('not seated'));
      await sleep(2500);
    } else {
      await page.keyboard.press('KeyM');
      await sleep(3000);
    }
    await page.screenshot({ path: `${outDir}/${tag}-${mode}-${w}x${h}.png` });
    await page.close();
  }
}
await browser.close();
