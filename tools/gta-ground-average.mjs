// Measures the average colour of each GTA ground texture in headless Edge (the textures are canvas drawings, so only a
// browser can sample them). Needs the dev server up. Usage: node tools/gta-ground-average.mjs http://localhost:7901
import puppeteer from 'puppeteer-core';
const base = process.argv[2] ?? 'http://localhost:7901';
const exe = process.env.EDGE ?? 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const browser = await puppeteer.launch({ executablePath: exe, headless: 'new', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
await page.goto(`${base}/?offline&no-intro`, { waitUntil: 'domcontentloaded' });
const out = await page.evaluate(async () => {
  const m = await import('/src/terrain/textures.ts');
  const res = {};
  for (const k of m.GROUND_LAYERS) {
    const cv = m.groundTexture(k).image;
    const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data;
    let r = 0, g = 0, b = 0;
    const n = d.length / 4;
    for (let i = 0; i < d.length; i += 4) { r += d[i]; g += d[i + 1]; b += d[i + 2]; }
    res[k] = [Math.round(r / n), Math.round(g / n), Math.round(b / n)];
  }
  return res;
});
console.log(JSON.stringify(out));
await browser.close();
