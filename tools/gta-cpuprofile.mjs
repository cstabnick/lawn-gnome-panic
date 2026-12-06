// Gnome Theft Auto CPU profile: circles a point on a mower at a phone viewport in headless Edge/Chrome, takes a
// sampling CPU profile and prints where the main thread's time goes (three.js, game code, packages, audio, GC, native),
// plus a census of the scene (nodes, meshes, who owns them). The dev server must be running.
//
//   npm run dev -w games/gnome-theft-auto          # http://localhost:5198/
//   node tools/gta-cpuprofile.mjs [url] [--at 60,-60] [--label turfton] [--cpu 4] [--seconds 10]
//        [--variant baseline|noshadow|nomatrix|nognomes|novehicles|norender|lowdpr] [--quality medium] [--query "&freeze=1"] [--out file.md] [--save]
//
// --variant is a what-if switch applied after the scene has settled, to measure a ceiling before building anything:
//   noshadow    the sun casts no shadow (no shadow pass)
//   nomatrix    three stops updating world matrices (things freeze where they are; the cost of the matrix walk)
//   nognomes    every pedestrian and seated NPC gnome is hidden
//   novehicles  every vehicle but the player's is hidden
//   norender    nothing is drawn (what is left is the simulation, the HUD and the browser: the floor for any renderer)
//   lowdpr      pixel ratio 0.5 (if the frame time drops, the GPU's fill rate is the limit, not the CPU)
// --quality pins the tier (default medium) so the adaptive governor does not change settings between runs.
// --save writes the raw profile next to --out (open it in DevTools > Performance).
//
// Shares are of busy main-thread time and hold up on a busy machine; milliseconds do not. Compare runs on the same
// machine, back to back. How the numbers are used: docs/design/gnome-theft-auto/engine-spike/research-plan.md.
import fs from 'node:fs';
import puppeteer from 'puppeteer-core';

const args = process.argv.slice(2);
const opt = (name, dflt) => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : dflt; };
const url = args.find((a) => a.startsWith('http')) ?? 'http://localhost:5198/';
const [cx, cz] = opt('at', '60,-60').split(',').map(Number);
const label = opt('label', 'run');
const rate = Number(opt('cpu', '4'));
const seconds = Number(opt('seconds', '10'));
const variant = opt('variant', 'baseline');
const quality = opt('quality', 'medium');
const outFile = opt('out', '');
const save = args.includes('--save');
const VARIANTS = ['baseline', 'noshadow', 'nomatrix', 'nognomes', 'novehicles', 'norender', 'lowdpr'];
if (!VARIANTS.includes(variant)) { console.error(`gta-cpuprofile: --variant must be one of ${VARIANTS.join(', ')}`); process.exit(2); }

const BROWSERS = [
  process.env.DEMO_BROWSER,
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
].filter(Boolean);
const exe = BROWSERS.find((p) => fs.existsSync(p));
if (!exe) { console.error('gta-cpuprofile: no Chrome or Edge found; set DEMO_BROWSER to its executable path'); process.exit(2); }

const browser = await puppeteer.launch({ executablePath: exe, headless: 'new', protocolTimeout: 900_000, args: ['--ignore-gpu-blocklist', '--use-angle=default'] });
const page = await browser.newPage();
await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const cdp = await page.createCDPSession();
if (rate > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));

const R = 70;
const extra = opt('query', '');   // extra URL parameters, e.g. --query "&freeze=1"
await page.goto(`${url}?offline&no-intro&debug&drive=arcade&mount=zero-turn&mountat=${cx + R},${cz},3.14&profile=50&quality=${quality}${extra}`, { waitUntil: 'load' });
await page.waitForFunction(() => window.__gta?.player?.vehicle, { timeout: 300_000 });

// Circle the centre at 25 m/s, recording frame gaps. The variant is re-applied each frame (the game shows things again).
await page.evaluate((cx, cz, R) => {
  const g = window.__gta;
  window.__spike = { frames: [], on: true, variant: 'baseline' };
  let a = 0, last = performance.now();
  const step = (t) => {
    const dt = Math.min(0.1, (t - last) / 1000);
    window.__spike.frames.push(t - last);
    last = t;
    a += (25 / R) * dt;
    const v = g.player.vehicle;
    if (v) { v.x = cx + Math.cos(a) * R; v.z = cz + Math.sin(a) * R; v.yaw = Math.atan2(-Math.sin(a), Math.cos(a)); v.speed = 25; v.sunk = false; }
    try {
      const mode = window.__spike.variant;
      if (mode === 'nognomes') {
        for (const n of g.npcs?.list ?? []) n.model.object.visible = false;
        for (const veh of g.vehicles ?? []) if (veh.rider && veh !== v) veh.rider.object.visible = false;
      } else if (mode === 'novehicles') {
        for (const veh of g.vehicles ?? []) if (veh !== v) veh.object.visible = false;
      }
    } catch { /* a measurement, not a test of the game */ }
    if (window.__spike.on) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}, cx, cz, R);
await new Promise((r) => setTimeout(r, 8000)); // settle: streaming, shader warm-up

await page.evaluate((variant) => {
  const g = window.__gta;
  window.__spike.variant = variant;
  if (variant === 'noshadow') g.scene.traverse((o) => { if (o.isLight) o.castShadow = false; });
  if (variant === 'nomatrix') g.scene.matrixWorldAutoUpdate = false;
  if (variant === 'norender') g.renderer.render = () => {};
  if (variant === 'lowdpr') g.renderer.setPixelRatio(0.5);
}, variant);
await new Promise((r) => setTimeout(r, 4000)); // materials recompile once when the lights change
await page.evaluate(() => { window.__spike.frames.length = 0; });

await cdp.send('Profiler.enable');
await cdp.send('Profiler.setSamplingInterval', { interval: 200 });
await cdp.send('Profiler.start');
await new Promise((r) => setTimeout(r, seconds * 1000));
const { profile } = await cdp.send('Profiler.stop');

const stats = await page.evaluate(() => {
  const g = window.__gta;
  window.__spike.on = false;
  const count = (root) => { let n = 0; root.traverse(() => { n++; }); return n; };
  let nodes = 0, meshes = 0, auto = 0, instancedMeshes = 0, instances = 0;
  const geos = new Set(), mats = new Set();
  g.scene.traverse((o) => {
    nodes++;
    if (o.matrixAutoUpdate) auto++;
    if (o.isMesh) { meshes++; geos.add(o.geometry); for (const m of Array.isArray(o.material) ? o.material : [o.material]) mats.add(m); }
    if (o.isInstancedMesh) { instancedMeshes++; instances += o.count; }
  });
  // Who owns the nodes: the scene's direct children, grouped by name (or type when unnamed).
  const owners = new Map();
  for (const c of g.scene.children) {
    const key = c.name || `(unnamed ${c.type})`;
    const e = owners.get(key) ?? { roots: 0, nodes: 0 };
    e.roots++; e.nodes += count(c);
    owners.set(key, e);
  }
  let gnomeNodes = 0, gnomes = 0, vehicleNodes = 0;
  for (const n of g.npcs?.list ?? []) { gnomes++; gnomeNodes += count(n.model.object); }
  for (const v of g.vehicles ?? []) { vehicleNodes += count(v.object); if (v.rider) { gnomes++; gnomeNodes += count(v.rider.object); } }
  const info = g.renderer?.info;
  const live = window.__lawnProfile?.live?.();
  const f = window.__spike.frames.slice().sort((a, b) => a - b);
  return {
    nodes, meshes, auto, instancedMeshes, instances, geometries: geos.size, materials: mats.size,
    owners: [...owners].sort((a, b) => b[1].nodes - a[1].nodes).slice(0, 25),
    gnomes, gnomeNodes, vehicles: g.vehicles?.length ?? 0, vehicleNodes,
    calls: info?.render.calls, tris: info?.render.triangles, gpuGeometries: info?.memory.geometries, textures: info?.memory.textures, programs: info?.programs?.length,
    pixelRatio: g.renderer?.getPixelRatio(),
    frames: f.length, avg: f.reduce((a, b) => a + b, 0) / Math.max(1, f.length), p50: f[Math.floor(f.length * 0.5)] ?? 0, p95: f[Math.floor(f.length * 0.95)] ?? 0,
    live: live ? { cpuMs: live.cpuMs, systems: live.systems } : null,
    frozen: g.frozenCount?.(), drift: g.frozenDrift?.(), driftSample: g.frozenDriftSample?.(20), engine: g.engineResult?.(),
  };
});
await browser.close();

// ---- Sum the profile.
const byId = new Map(profile.nodes.map((n) => [n.id, n]));
const self = new Map();
let total = 0;
for (let i = 0; i < profile.samples.length; i++) {
  const dt = profile.timeDeltas[i] ?? 0;
  total += dt;
  self.set(profile.samples[i], (self.get(profile.samples[i]) ?? 0) + dt);
}
const parent = new Map();
for (const n of profile.nodes) for (const c of n.children ?? []) parent.set(c, n.id);

const NATIVE = 'native builtins (no url)';
const isThree = (u) => /three/.test(u) && !/packages\//.test(u) && !/\/src\//.test(u);
const cat = (n) => {
  const u = n.callFrame.url || '';
  const f = n.callFrame.functionName;
  if (f === '(idle)') return 'idle';
  if (f === '(garbage collector)') return 'gc';
  if (f === '(program)') return 'native outside JS (GL driver, compositor, browser)';
  if (isThree(u)) return 'three.js';
  if (/tone|sam-js/i.test(u)) return 'audio libs';
  const p = u.match(/packages\/([\w-]+)\//);
  if (p) return `@lawn/${p[1]}`;
  if (/\/src\//.test(u)) return 'game src';
  if (!u) return NATIVE;
  return 'other';
};
// Self time by category. A native builtin (a GL call, Math, array methods) is charged to its nearest JS caller.
const cats = new Map(), files = new Map(), fns = new Map();
for (const [id, us] of self) {
  const n = byId.get(id);
  let c = cat(n);
  if (c === NATIVE) {
    let p = parent.get(id);
    while (p && cat(byId.get(p)) === NATIVE) p = parent.get(p);
    const pc = p ? cat(byId.get(p)) : NATIVE;
    if (pc !== 'idle' && !pc.startsWith('native outside')) c = pc;
  }
  cats.set(c, (cats.get(c) ?? 0) + us);
  const u = (n.callFrame.url || '').replace(/^https?:\/\/[^/]+/, '').replace(/\?.*$/, '').replace(/^\/@fs\/.*?\/packages\//, 'packages/');
  if (/\/src\//.test(u) && !isThree(u)) files.set(u, (files.get(u) ?? 0) + us);
  const key = `${n.callFrame.functionName || '(anon)'} @ ${u.split('/').slice(-2).join('/')}`;
  fns.set(key, (fns.get(key) ?? 0) + us);
}
// Inclusive time of named three.js functions (top-most occurrence), and of the game's frame.
const totalOf = new Map();
const sum = (id) => { let t = self.get(id) ?? 0; for (const c of byId.get(id).children ?? []) t += sum(c); totalOf.set(id, t); return t; };
sum(profile.nodes[0].id);
const WATCH = ['render', 'updateMatrixWorld', 'projectObject', 'renderObjects', 'renderBufferDirect', 'setProgram'];
const incl = new Map();
const add = (k, id) => incl.set(k, (incl.get(k) ?? 0) + totalOf.get(id));
const mark = (id, inside) => {
  const n = byId.get(id);
  // V8 names `this.render = function` after its owner: WebGLRenderer.render, WebGLShadowMap.render.
  const raw = n.callFrame.functionName;
  const name = raw.replace(/^\w+\./, '');
  let now = inside;
  let key = null;
  if (isThree(n.callFrame.url || '') && /ShadowMap\.render$/.test(raw)) key = 'three shadow pass (WebGLShadowMap.render)';
  else if (isThree(n.callFrame.url || '') && WATCH.includes(name)) key = `three ${name}`;
  else if (name === 'frameBody') key = 'game frameBody (whole frame, render included)';
  if (key && !inside.has(key)) { add(key, id); now = new Set(inside); now.add(key); }
  for (const c of n.children ?? []) mark(c, now);
};
mark(profile.nodes[0].id, new Set());

const busy = total - (cats.get('idle') ?? 0);
const pc = (us) => `${((us / busy) * 100).toFixed(1)}%`;
const top = (m, k) => [...m].sort((a, b) => b[1] - a[1]).slice(0, k);
const out = [];
out.push(`## ${label} (${variant}): cpu /${rate}, quality ${quality}, ${seconds} s, circle r=${R} at (${cx}, ${cz})`);
out.push('');
out.push(`- frames ${stats.frames}, avg ${stats.avg.toFixed(1)} ms, p50 ${stats.p50.toFixed(1)}, p95 ${stats.p95.toFixed(1)}`);
out.push(`- main thread busy ${((busy / total) * 100).toFixed(0)}% (${(busy / 1000).toFixed(0)} of ${(total / 1000).toFixed(0)} ms), ${(busy / 1000 / Math.max(1, stats.frames)).toFixed(1)} ms busy per frame`);
out.push(`- scene: ${stats.nodes} nodes (${stats.auto} with matrixAutoUpdate), ${stats.meshes} meshes, ${stats.instancedMeshes} InstancedMesh (${stats.instances} instances), ${stats.geometries} geometries and ${stats.materials} materials in use`);
if (stats.engine) { const e = stats.engine; out.push(`- engine (stage 1): ${e.compiled} of ${e.candidates} candidates compiled into ${e.batches} batches, ${e.kept} kept; nodes ${e.nodesBefore} -> ${e.nodesAfter}; triangles ${e.trianglesBefore} -> ${e.trianglesAfter}; skipped ${JSON.stringify(e.skipped)} (nodes ${JSON.stringify(e.skippedNodes)}); ${e.ms.toFixed(0)} ms`); }
if (stats.frozen !== undefined) out.push(`- frozen (stage 0): ${stats.frozen} nodes, ${stats.drift} moved after freezing${stats.driftSample?.length ? ': ' + stats.driftSample.join('; ') : ''}`);
out.push(`- of which: ${stats.gnomes} NPC gnomes = ${stats.gnomeNodes} nodes, ${stats.vehicles} vehicles = ${stats.vehicleNodes} nodes (riders included)`);
out.push(`- render: ${stats.calls} draw calls, ${stats.tris} triangles, ${stats.gpuGeometries} GPU geometries, ${stats.textures} textures, ${stats.programs} programs, pixel ratio ${stats.pixelRatio}`);
out.push('', 'Self time by category, share of busy time (native builtins charged to their JS caller):', '');
for (const [k, v] of top(cats, 20)) if (k !== 'idle' && v / busy >= 0.001) out.push(`    ${pc(v).padStart(6)}  ${k}`);
out.push('', 'Inclusive time (top-most frames), share of busy time:', '');
for (const [k, v] of top(incl, 20)) out.push(`    ${pc(v).padStart(6)}  ${k}`);
out.push('', 'Scene nodes by owner (direct children of the scene, grouped by name):', '');
for (const [k, e] of stats.owners) out.push(`    ${String(e.nodes).padStart(6)} nodes in ${String(e.roots).padStart(4)} roots  ${k}`);
out.push('', 'Top files (game and packages), self:', '');
for (const [k, v] of top(files, 20)) out.push(`    ${pc(v).padStart(6)}  ${k}`);
out.push('', 'Top functions, self:', '');
for (const [k, v] of top(fns, 30)) out.push(`    ${pc(v).padStart(6)}  ${k}`);
if (stats.live) out.push('', `Profiler sections, ms per frame (cpu ${Number(stats.live.cpuMs).toFixed(2)}): ${(stats.live.systems ?? []).slice().sort((a, b) => b[1] - a[1]).slice(0, 14).map(([k, ms]) => `${k} ${ms.toFixed(2)}`).join(', ')}`);
if (errors.length) out.push('', `Page errors (${errors.length}): ${errors.slice(0, 3).join(' | ')}`);
out.push('');
const text = out.join('\n');
console.log(text);
if (outFile) {
  fs.appendFileSync(outFile, `${text}\n`);
  if (save) fs.writeFileSync(outFile.replace(/\.md$/, '') + `.${label}.${variant}.cpuprofile`, JSON.stringify(profile));
}
