// Gnome Theft Auto matrix-walk check: drives a mower along the gta-perf route in headless Edge/Chrome and, every few
// frames, right after the scene's matrix update, recomputes every node's world matrix from its parent and its own
// position, rotation and scale, and compares it with what the scene holds. Any difference means the incremental walk
// (src/engine/matrixWalk.ts) missed a change. Subtrees the culler has hidden are skipped (they are stale on purpose).
// Also prints how many nodes the walk touched per frame. The dev server must be running.
//
//   node tools/gta-matrix-walk.mjs [url] [--speed 60] [--every 5] [--query '&matrixwalk=0']
//
// Exit code 1 when a node differs. With --query '&matrixwalk=0' it checks three's own walk (expect 0 as well).
import fs from 'node:fs';
import puppeteer from 'puppeteer-core';

const args = process.argv.slice(2);
const opt = (name, dflt) => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : dflt; };
const url = args.find((a) => a.startsWith('http')) ?? 'http://localhost:5198/';
const speed = Number(opt('speed', '60'));
const every = Number(opt('every', '5'));
const query = opt('query', '');
const ROUTE = [[0, -115], [0, -400], [-30, -700], [-400, -520], [-720, -480], [-520, 60], [-700, 650], [300, 600], [560, 30], [200, 0], [60, -60]];

const exe = [process.env.DEMO_BROWSER, 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe', 'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe', 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].filter(Boolean).find((p) => fs.existsSync(p));
if (!exe) { console.error('gta-matrix-walk: no Chrome or Edge found; set DEMO_BROWSER'); process.exit(2); }
const browser = await puppeteer.launch({ executablePath: exe, headless: 'new', protocolTimeout: 900_000, args: ['--ignore-gpu-blocklist', '--use-angle=default'] });
const page = await browser.newPage();
await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
await page.goto(`${url}?offline&no-intro&debug&drive=arcade&mount=zero-turn&mountat=${ROUTE[0][0]},${ROUTE[0][1]},3.14&quality=medium${query}`, { waitUntil: 'load' });
await page.waitForFunction(() => window.__gta?.player?.vehicle, { timeout: 300_000 });
await new Promise((r) => setTimeout(r, 3000));

const out = await page.evaluate((route, speed, every) => new Promise((done) => {
  const g = window.__gta;
  const scene = g.scene;
  const M4 = scene.matrixWorld.constructor;
  const local = new M4(), want = new M4();
  const res = { checks: 0, nodesChecked: 0, bad: 0, samples: [], walk: [], frames: 0 };
  const culledSym = (o) => Object.getOwnPropertySymbols(o).find((s) => s.description === 'culled');
  const pathOf = (o) => { const p = []; for (let q = o; q && q !== scene; q = q.parent) p.unshift(q.name || q.type); return p.join(' > '); };
  const check = (o) => {
    const sym = culledSym(o);
    if (sym && o[sym] === true) return;               // hidden by the culler: stale on purpose
    res.nodesChecked++;
    const m = o.matrixAutoUpdate ? local.compose(o.position, o.quaternion, o.scale) : o.matrix;
    if (o.matrixWorldAutoUpdate) {
      want.multiplyMatrices(o.parent.matrixWorld, m);
      const a = want.elements, b = o.matrixWorld.elements;
      for (let i = 0; i < 16; i++) {
        if (Math.abs(a[i] - b[i]) > 1e-6 * Math.max(1, Math.abs(a[i]))) {
          res.bad++;
          if (res.samples.length < 12) res.samples.push(`${pathOf(o)} [${i}] want ${a[i]} got ${b[i]}`);
          break;
        }
      }
    }
    for (const c of o.children) check(c);
  };
  const inner = scene.updateMatrixWorld;
  let n = 0;
  scene.updateMatrixWorld = function (force) {
    inner.call(this, force);
    if (force) return;
    res.frames++;
    const s = window.__gtaMatrixWalk?.stats?.();
    if (s) res.walk.push([s.nodes, s.scanned, s.updated, s.rebuilt, s.skipped]);
    if (++n % every === 0) { res.checks++; for (const c of scene.children) check(c); }
  };
  let pi = 0, last = performance.now(), [px, pz] = route[0];
  const step = (t) => {
    const dt = Math.min(0.1, (t - last) / 1000); last = t;
    const [tx, tz] = route[pi + 1];
    const dx = tx - px, dz = tz - pz, d = Math.hypot(dx, dz), move = speed * dt;
    if (d <= move) { px = tx; pz = tz; pi++; } else { px += (dx / d) * move; pz += (dz / d) * move; }
    try {
      const v = g.player.vehicle;
      if (v) { v.x = px; v.z = pz; v.yaw = Math.atan2(dx, dz); v.speed = speed; v.sunk = false; } else g.player.respawn(px, pz, 0);
    } catch { /* a measurement */ }
    if (pi + 1 >= route.length) { done(res); return; }
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}), ROUTE, speed, every);
await browser.close();

const avg = (k) => out.walk.length ? Math.round(out.walk.reduce((a, w) => a + w[k], 0) / out.walk.length) : 0;
console.log(`gta-matrix-walk: ${out.frames} frames, ${out.checks} full checks, ${out.nodesChecked} node comparisons, ${out.bad} differ`);
if (out.walk.length) console.log(`walk per frame (avg): ${avg(0)} nodes held, ${avg(1)} scanned, ${avg(2)} subtrees updated, ${avg(3)} units rebuilt, ${avg(4)} culled roots skipped`);
else console.log("walk: three's own (no incremental walk installed)");
for (const s of out.samples) console.log('  ' + s);
if (errors.length) { console.log(`page errors (${errors.length}):`); for (const e of errors.slice(0, 5)) console.log('  ' + e); }
if (out.bad > 0 || errors.length) process.exitCode = 1;
