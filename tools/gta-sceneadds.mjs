// Gnome Theft Auto: who adds scene nodes after the game has loaded. Patches Object3D.prototype.add in a headless
// browser, circles a point at a phone viewport (as gta-cpuprofile.mjs does), and after a settle period counts the
// nodes each call site adds, by the first src/ frame of its stack. Also reports the scene's node count at the start
// and end of the window. The dev server must be running.
//
//   node tools/gta-sceneadds.mjs [url] [--at 60,-60] [--seconds 30] [--query "&engine=1"] [--out file.md]
import fs from 'node:fs';
import puppeteer from 'puppeteer-core';

const args = process.argv.slice(2);
const opt = (name, dflt) => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : dflt; };
const url = args.find((a) => a.startsWith('http')) ?? 'http://localhost:5198/';
const [cx, cz] = opt('at', '60,-60').split(',').map(Number);
const seconds = Number(opt('seconds', '30'));
const extra = opt('query', '');
const settle = Number(opt('settle', '8'));   // seconds before counting starts; 0 with --from-start counts from the first frame
const fromStart = args.includes('--from-start');
const outFile = opt('out', '');
const R = 70;

const BROWSERS = [
  process.env.DEMO_BROWSER,
  'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe',
  'C:\Program Files\Microsoft\Edge\Application\msedge.exe',
  'C:\Program Files\Google\Chrome\Application\chrome.exe',
].filter(Boolean);
const exe = BROWSERS.find((p) => fs.existsSync(p));
if (!exe) { console.error('gta-sceneadds: no Chrome or Edge found; set DEMO_BROWSER'); process.exit(2); }

const browser = await puppeteer.launch({ executablePath: exe, headless: 'new', protocolTimeout: 900_000, args: ['--ignore-gpu-blocklist', '--use-angle=default'] });
const page = await browser.newPage();
await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
await page.goto(`${url}?offline&no-intro&debug&drive=arcade&mount=zero-turn&mountat=${cx + R},${cz},3.14&profile=50&quality=medium${extra}`, { waitUntil: 'load' });
await page.waitForFunction(() => window.__gta?.player?.vehicle, { timeout: 300_000 });

// Circle, then settle, then start counting additions.
await page.evaluate((cx, cz, R, fromStart) => {
  const g = window.__gta;
  let a = 0, last = performance.now();
  const step = (t) => {
    const dt = Math.min(0.1, (t - last) / 1000);
    last = t;
    a += (25 / R) * dt;
    const v = g.player.vehicle;
    if (v) { v.x = cx + Math.cos(a) * R; v.z = cz + Math.sin(a) * R; v.yaw = Math.atan2(-Math.sin(a), Math.cos(a)); v.speed = 25; v.sunk = false; }
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
  // Patch Object3D.prototype.add once (scene's prototype chain reaches it).
  const O3D = Object.getPrototypeOf(Object.getPrototypeOf(g.scene));
  const origAdd = O3D.add;
  window.__adds = { on: fromStart, sites: {}, total: 0 };
  O3D.add = function (...objs) {
    if (window.__adds.on) {
      const stack = (new Error().stack || '').split('\n').find((l) => /\/src\//.test(l) && !/engine\/compileStatic|cull\.ts/.test(l)) || '(no src frame)';
      const site = stack.replace(/^\s*at\s+/, '').replace(/\?.*$/, '').replace(/^.*\/src\//, 'src/').replace(/\)$/, '');
      let n = 0;
      for (const o of objs) if (o && o.isObject3D) o.traverse(() => { n++; });
      if (n) { window.__adds.sites[site] = (window.__adds.sites[site] ?? 0) + n; window.__adds.total += n; }
    }
    return origAdd.apply(this, objs);
  };
}, cx, cz, R, fromStart);
await new Promise((r) => setTimeout(r, settle * 1000));

const countAll = () => page.evaluate(() => { let n = 0; window.__gta.scene.traverse(() => { n++; }); return n; });
const before = await countAll();
if (!fromStart) await page.evaluate(() => { window.__adds.on = true; });
await new Promise((r) => setTimeout(r, seconds * 1000));
await page.evaluate(() => { window.__adds.on = false; });
const after = await countAll();
const sites = await page.evaluate(() => Object.entries(window.__adds.sites).sort((a, b) => b[1] - a[1]).slice(0, 25));

const census = await page.evaluate(() => {
  const hist = {}; let groups = 0, vis = 0, nodes = 0; const samples = [];
  for (const c of window.__gta.scene.children) {
    if (c.name || c.type !== 'Group') continue;
    groups++; if (c.visible) vis++;
    let n = 0; const kids = {}; c.traverse((o) => { n++; const k = o.name || o.type; kids[k] = (kids[k] ?? 0) + 1; });
    nodes += n;
    if (samples.length < 6) samples.push({ n, children: Object.entries(kids).sort((a, b) => b[1] - a[1]).slice(0, 4), pos: c.position.toArray().map((x) => Math.round(x)), userData: Object.keys(c.userData) });
  }
  return { groups, vis, nodes, samples };
});
const out = [];
out.push(`- unnamed top-level Groups: ${census.groups} (${census.vis} visible), ${census.nodes} nodes under them`);
for (const sm of census.samples) out.push(`    sample: ${sm.n} nodes at ${sm.pos} userData ${JSON.stringify(sm.userData)}; ${sm.children.map(([k, v]) => k + ' x' + v).join(', ')}`);
out.push(`## Scene additions ${fromStart ? 'from the first frame' : 'after load'} (${seconds} s circling at Turfton, settle ${settle} s, ${extra || 'default query'})`, '');
out.push(`- scene nodes: ${before} at the start of the window, ${after} at the end`);
out.push(`- nodes added through Object3D.add during the window (counted at add time): ${Object.values(sites).reduce((a, b) => a + b, 0)}`, '');
out.push('Top call sites (nodes added, first src/ frame of the stack):', '');
for (const [k, v] of sites) out.push(`    ${String(v).padStart(6)}  ${k}`);
out.push('');
const text = out.join('\n');
console.log(text);
if (outFile) fs.appendFileSync(outFile, `${text}\n`);
await browser.close();
