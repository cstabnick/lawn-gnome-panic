// Gnome Theft Auto: screenshots of a scripted entry into a vehicle (W5-5 crawl and sit-up). Loads the game on foot, spawns the
// vehicle a few metres off with __gta.spawn, starts the climb with __gta.getIn and saves a PNG at each time (seconds after getIn).
// The dev server must be running.
//
//   node tools/gta-mount-shots.mjs <url> <out-dir> [--kind golf-cart] [--times 1.4,2.2,3.0,3.8] [--size 390x844] [--at 0,0,0]
//     [--prefix crawl] [--side right|ahead] [--cam 1.57]
//   --at: the player's start (x,z,yaw), as the shots tool's `at`. --side: where the vehicle is parked (the gnome's right, or straight ahead).
//   --cam: the chase camera's yaw relative to the gnome's (radians, 1.57 = from its right), held through the climb; omit to leave the camera alone.
import fs from 'node:fs';
import path from 'node:path';
import puppeteer from 'puppeteer-core';

const args = process.argv.slice(2);
const url = args[0];
const outDir = args[1];
if (!url || !outDir) {
  console.error('usage: node tools/gta-mount-shots.mjs <url> <out-dir> [--kind golf-cart] [--times 1.4,2.2,3.0,3.8] [--size 390x844]');
  process.exit(2);
}
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const kind = opt('--kind', 'golf-cart');
const times = opt('--times', '1.4,2.2,3.0,3.8').split(',').map(Number);
const [w, h] = opt('--size', '390x844').split('x').map(Number);
const [ax, az, ayaw] = opt('--at', '0,0,0').split(',').map(Number);
const prefix = opt('--prefix', 'mount');
const side = opt('--side', 'ahead');
const camYaw = Number(opt('--cam', 'NaN'));

const exe = [
  process.env.DEMO_BROWSER,
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
].filter(Boolean).find((p) => fs.existsSync(p));
if (!exe) {
  console.error('gta-mount-shots: no Chrome or Edge found; set DEMO_BROWSER');
  process.exit(2);
}
fs.mkdirSync(outDir, { recursive: true });
const browser = await puppeteer.launch({ executablePath: exe, headless: 'new', protocolTimeout: 300_000, args: ['--ignore-gpu-blocklist', '--use-angle=default'] });
let failed = 0;
try {
  const page = await browser.newPage();
  await page.setViewport({ width: w, height: h, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  const sep = url.includes('?') ? '&' : '?';
  await page.goto(`${url}${sep}offline&no-intro&debug&at=${ax},${az},${ayaw}`, { waitUntil: 'load' });
  const ok = await page.waitForFunction(() => window.__gta?.player, { timeout: 120_000 }).then(() => true).catch(() => false);
  if (!ok) throw new Error(`game did not start ${errors.slice(0, 3).join(' | ')}`);
  await new Promise((r) => setTimeout(r, 4000));
  // A vehicle 3.5 m to the player's right-hand side, parked facing the same way; the climb starts from where the gnome stands.
  const info = await page.evaluate((k, sd) => {
    const g = window.__gta;
    const p = g.player;
    // The gnome faces (sin yaw, cos yaw); its right is (-cos yaw, sin yaw) mirrored: park the vehicle 3.5 m that way, nose the way the gnome faces.
    const fx = Math.sin(p.yaw), fz = Math.cos(p.yaw);
    const rx = fz, rz = -fx;
    const dx = sd === 'right' ? rx : fx, dz = sd === 'right' ? rz : fz;
    const v = g.spawn(k, p.x + dx * 3.5, p.z + dz * 3.5, p.yaw);
    window.__mountShotVehicle = v;
    return { px: p.x, pz: p.z, vx: v.x, vz: v.z };
  }, kind, side);
  console.log(`player (${info.px.toFixed(1)}, ${info.pz.toFixed(1)}), ${kind} at (${info.vx.toFixed(1)}, ${info.vz.toFixed(1)})`);
  if (Number.isFinite(camYaw)) {
    // The chase camera's yaw is held at the gnome's yaw plus camYaw (radians) so the shots look at the climb from its side.
    await page.evaluate((off) => { window.__camLock = setInterval(() => { window.__gta.chase.yaw = window.__gta.player.yaw + off; }, 4); }, camYaw);
  }
  await new Promise((r) => setTimeout(r, 1500));
  const t0 = Date.now();
  await page.evaluate(() => window.__gta.getIn(window.__mountShotVehicle));
  for (const t of times) {
    const wait = t * 1000 - (Date.now() - t0);
    if (wait > 0) await new Promise((r) => setTimeout(r, wait));
    const file = path.join(outDir, `${prefix}-${kind}-${t.toFixed(1)}s.png`);
    await page.screenshot({ path: file });
    console.log(file);
  }
  if (errors.length) { console.error(`page errors: ${errors.slice(0, 3).join(' | ')}`); failed++; }
} finally {
  await browser.close();
}
process.exit(failed ? 1 : 0);
