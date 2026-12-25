// Records GTA's "Casual" driving numbers into src/game/drive.parity.json (E8.6).
// Run from games/gnomez-3: node scripts/drive-parity.mjs
// The GnomeZ 3 test (src/game/drive.parity.test.ts) drives the SAME maneuvers through its own chassis and compares.
// Keep the MANEUVERS section textually identical (apart from types) in both files.
import { createServer } from 'vite';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../../..');
const gtaSrc = path.join(root, 'games/gnome-theft-auto/src');
const outFile = path.join(here, '../src/game/drive.parity.json');

const KINDS = ['push-bike', 'ride-on', 'zero-turn', 'golf-cart', 'pot-rod', 'ranger-buggy', 'euro-hatch', 'hoa-van'];
const DT = 1 / 60;

// ---- GTA's specs, parsed from config.ts (it imports too much to load in node) ----
const cfgText = readFileSync(path.join(gtaSrc, 'config.ts'), 'utf8');
function specOf(kind) {
  const start = cfgText.indexOf(`'${kind}': {`);
  if (start < 0) throw new Error(`config.ts: no VEHICLES entry for ${kind}`);
  const m = /\n  [A-Za-z'-]+: \{|\n\};/g; m.lastIndex = start + 5;
  const end = (m.exec(cfgText) ?? { index: cfgText.length }).index;
  const block = cfgText.slice(start, end);
  const num = (k) => {
    const r = new RegExp(`\\b${k}: (-?[0-9.]+)`).exec(block);
    if (!r) throw new Error(`config.ts: ${kind} has no ${k}`);
    return Number(r[1]);
  };
  return { kind, maxSpeed: num('maxSpeed'), accel: num('accel'), radius: num('radius'), halfWidth: num('halfWidth'), scale: num('scale') };
}

// ---- SUSPENSION_GAME, parsed from simdrive.ts ----
const simText = readFileSync(path.join(gtaSrc, 'simdrive.ts'), 'utf8');
const sg = /SUSPENSION_GAME = \{ bumpDamper: ([0-9.]+), reboundDamper: ([0-9.]+) \}/.exec(simText);
if (!sg) throw new Error('simdrive.ts: SUSPENSION_GAME not found (regex needs updating)');
const SUSPENSION_GAME = { bumpDamper: Number(sg[1]), reboundDamper: Number(sg[2]) };

const server = await createServer({ root, server: { middlewareMode: true }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] } });
let json;
try {
  const handling = await server.ssrLoadModule('/games/gnome-theft-auto/src/handling.ts');
  const vehicle = await server.ssrLoadModule('@lawn/vehicle');
  const { VehicleController, flatGround, v3 } = vehicle;
  const casual = handling.TUNES.find((t) => t.id === handling.DEFAULT_MODE_ID);
  if (!casual || casual.id !== 'casual') throw new Error('GTA default mode is not casual');

  // ===== MANEUVERS (mirror in drive.parity.test.ts) ==================================================================
  // A sim is { step(input), fwd(), pos(), tel() }. All maneuvers: flat ground, dt 1/60, source 'keyboard', start at the origin facing +z.
  const inp = (throttle, steer, brake, handbrake) => ({ throttle, steer, brake, handbrake, source: 'keyboard' });
  const dist = (a, b) => Math.hypot(b.x - a.x, b.z - a.z);
  function accel(mk, max) {
    const s = mk(0); let t = 0, t90 = null, top = 0;
    for (let i = 1; i <= 20 * 60; i++) {
      s.step(inp(1, 0, 0, 0)); t = i * DT;
      if (t90 === null && s.fwd() >= 0.9 * max) t90 = t;
      if (i === 15 * 60) top = s.fwd();
    }
    return { accel90: t90, topSpeed: top };
  }
  function brake(mk, max) {
    const s = mk(0.8 * max); const p0 = s.pos(); let t = 0;
    for (let i = 1; i <= 30 * 60; i++) { s.step(inp(0, 0, 1, 0)); t = i * DT; if (Math.abs(s.fwd()) < 0.05) break; }
    return { stopDist: dist(p0, s.pos()), stopTime: t };
  }
  function turn(mk, max) {
    const s = mk(0.6 * max); let yawSum = 0, spdSum = 0, n = 0, maxLat = 0;
    for (let i = 1; i <= 6 * 60; i++) {
      s.step(inp(0.5, 1, 0, 0)); const tl = s.tel();
      maxLat = Math.max(maxLat, Math.abs(tl.latAccelRight));
      if (i > 4 * 60) { yawSum += tl.yawRateRight; spdSum += s.fwd(); n++; }
    }
    const yawRate = yawSum / n, speed = spdSum / n;
    return { yawRate, radius: speed / yawRate, maxLatAccel: maxLat };
  }
  function handbrake(mk, max) {
    const s = mk(0.8 * max); let maxSlip = 0;
    for (let i = 1; i <= 3.5 * 60; i++) {
      s.step(i <= 1.5 * 60 ? inp(1, 0.6, 0, 1) : inp(1, 0.6, 0, 0));
      maxSlip = Math.max(maxSlip, Math.abs(s.tel().rearSlipAngle));
    }
    return { maxRearSlip: maxSlip, speedLost: 0.8 * max - s.fwd() };
  }
  function reverse(mk) {
    const s = mk(0); const p0 = s.pos();
    for (let i = 1; i <= 4 * 60; i++) s.step(inp(0, 0, 1, 0));
    return { speed: s.fwd(), distance: dist(p0, s.pos()) };
  }
  function coast(mk, max) {
    const s = mk(0.6 * max);
    for (let i = 1; i <= 5 * 60; i++) s.step(inp(0, 0, 0, 0));
    return { speedLeft: s.fwd() };
  }
  // ===== end MANEUVERS ===============================================================================================

  const round = (x) => (typeof x === 'number' ? Math.round(x * 1e4) / 1e4 : Array.isArray(x) ? x.map(round) : x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).map(([k, v]) => [k, round(v)])) : x);
  const out = {
    generatedFrom: ['games/gnome-theft-auto/src/handling.ts (TUNES casual, vehicleConfig, stockSetup)', 'games/gnome-theft-auto/src/simdrive.ts (SUSPENSION_GAME)', 'games/gnome-theft-auto/src/config.ts (VEHICLES)', 'packages/vehicle (VehicleController, flatGround)'],
    dt: DT, mode: 'casual', suspensionGame: SUSPENSION_GAME, kinds: {},
  };
  for (const kind of KINDS) {
    const spec = specOf(kind);
    const cfg = handling.vehicleConfig(spec, casual, handling.stockSetup(kind), 0);
    cfg.suspension.bumpDamperNsPerM *= SUSPENSION_GAME.bumpDamper;
    cfg.suspension.reboundDamperNsPerM *= SUSPENSION_GAME.reboundDamper;
    const json_cfg = JSON.parse(JSON.stringify(cfg));
    // A fresh controller per maneuver, placed at the origin facing +z at the given forward speed.
    const mk = (speed) => {
      const ctrl = new VehicleController(JSON.parse(JSON.stringify(cfg)), { ground: flatGround(0) });
      ctrl.place(v3(0, 0, 0), 0, speed);
      return {
        step: (input) => { ctrl.update(DT, input); },
        fwd: () => ctrl.telemetry.forwardSpeed,
        pos: () => ({ x: ctrl.body.pos.x, z: ctrl.body.pos.z }),
        tel: () => ctrl.telemetry,
      };
    };
    const m = spec.maxSpeed;
    out.kinds[kind] = {
      spec: { maxSpeed: spec.maxSpeed, accel: spec.accel, radius: spec.radius, halfWidth: spec.halfWidth, scale: spec.scale },
      accel: accel(mk, m), brake: brake(mk, m), turn: turn(mk, m), handbrake: handbrake(mk, m), reverse: reverse(mk), coast: coast(mk, m),
      cfg: json_cfg,
    };
  }
  // Numbers are rounded to 4 decimals, except cfg: it is compared field for field, so it keeps full precision.
  const rounded = round(out);
  for (const k of KINDS) rounded.kinds[k].cfg = out.kinds[k].cfg;
  json = JSON.stringify(rounded, null, 2) + '\n';
} finally {
  await server.close();
}
writeFileSync(outFile, json);
console.log(`wrote ${path.relative(process.cwd(), outFile)}`);
