// World changes W03, W04 (E18): Founders' Green opens; Granny's barn is open again. Props only, no colliders.
// W03: Founders' Green is three condemned blocks: Gnorwin Clayfoot Park (-30,30), block x -55..-5, z 5..55; the court block
// (-90,30), x ~-115..-65, z 5..55 (Drainpipe Court is x -110..-70, 16..44); the skate block (-30,90), x ~-55..-5, z 65..115.
// Before W03 ('W03-before' world state): Thorne Lawn & Order condemned notices, chalk crosses, the court gate board.
// W03 on: opening day (ribbon, crowd, brass trio, bunting, OPEN board) until the first dawn or 20 shown minutes, then the
// everyday Green (council board, nest stake; the trio plays on every 7th day). The repaved x = -60 strip shows in both.
// W04: Granny's yard (stage 'granny-barn', centre (-45,335)) and the Route South welcome arch (0,225).
import * as THREE from 'three';
import { buildPrefab } from '@lawn/prefabs';
import { createGnomeModel, GNORMAN_LOOK } from '@lawn/gnome';
import { flatLayer, LAYER } from '@lawn/depth';
import { coastSign } from '../../coast/sign';
import { textPlate } from '../../homes/pieces';
import { registerWorldChange, registerWorldState, type WorldChangeCtx } from '../registry';
import { flag } from '../../core/flags';

type Put = (o: THREE.Object3D, x: number, z: number, yaw?: number, y?: number) => THREE.Object3D;

function placer(root: THREE.Group, ctx: WorldChangeCtx): Put {
  return (o, x, z, yaw = 0, y = 0) => {
    o.position.set(x, ctx.groundY(x, z) + y, z);
    o.rotation.y = yaw;
    root.add(o);
    return o;
  };
}

function gnome(hat: number, shirt: number): THREE.Object3D {
  return createGnomeModel({ ...GNORMAN_LOOK, hat, shirt }).object;
}

// ---- Persistence (try/catch: storage can be missing or blocked) -------------------------------------------------------

const OPENING_KEY = 'gta-w03-opening-v1'; // JSON { secs: number, done: boolean }
const DAYS_KEY = 'gta-w03-days-v1';       // the in-game day count, a number
/** Opening day lasts 20 minutes of shown time at most. */
export const OPENING_SECONDS = 20 * 60;
/** The brass trio plays on the "Saturday": the day count where `day % 7 === 5` (worldEvents has no weekend slot). */
export const SATURDAY = 5;

function readStore(key: string): string | null {
  try { return localStorage.getItem(key); } catch { return null; }
}
function writeStore(key: string, value: string): void {
  try { localStorage.setItem(key, value); } catch { /* storage blocked: the state lives for this session only */ }
}
function readOpening(): { secs: number; done: boolean } {
  try {
    const o = JSON.parse(readStore(OPENING_KEY) ?? 'null');
    if (o && typeof o.secs === 'number') return { secs: Math.max(0, o.secs), done: o.done === true };
  } catch { /* unreadable: start fresh */ }
  return { secs: 0, done: false };
}
function readDays(): number {
  const n = Number(readStore(DAYS_KEY));
  return Number.isFinite(n) && n >= 0 ? Math.floor(n) : 0;
}
/** `?w03=open|opening`: show one phase regardless of the saved state (screenshots; nothing is saved from it). */
function phaseOverride(): 'open' | 'opening' | null {
  try {
    const v = flag('w03', { doc: 'shows one W03 phase (open or opening) regardless of save, for screenshots', kind: 'dev' });
    return v === 'open' || v === 'opening' ? v : null;
  } catch {
    return null;
  }
}

// ---- Before: the condemned blocks (W03 off) ---------------------------------------------------------------------------

const NOTICE_SCALE = 1.4;
const BEIGE = 0xd9c9a0;
const NOTICE_RED = 0x8a1c1c;
/** x, z, yaw (0 faces +z south, PI north, PI/2 east, -PI/2 west). The first skate-block one is the nest. */
const COURT_NOTICES: readonly (readonly [number, number, number])[] = [
  [-67.5, 10, Math.PI / 2], [-67.5, 50, Math.PI / 2], [-100, 53.5, 0], [-80, 6.5, Math.PI],
];
const SKATE_NOTICES: readonly (readonly [number, number, number])[] = [
  [-12, 66.5, Math.PI], [-52, 66.5, Math.PI], [-53, 105, -Math.PI / 2],
];
const NEST_SPOT = SKATE_NOTICES[0];

/** A condemned notice on its stake: the prefab, with a front plate and a joke on the back. Origin on the ground. */
function condemnedNotice(nest: boolean): THREE.Group {
  const g = new THREE.Group();
  g.name = nest ? 'condemned-notice-nest' : 'condemned-notice';
  g.add(buildPrefab(nest ? 'condemned-notice-nest' : 'condemned-notice', { scale: NOTICE_SCALE }));
  const o = { w: 1.15, h: 0.68, bg: BEIGE, fg: NOTICE_RED };
  g.add(textPlate('CONDEMNED\nBY ORDER OF\nTHORNE LAWN & ORDER', 0, 1.54, 0.058, 0, o));
  g.add(textPlate('NO BALL GAMES.\nNO GAMES.\nNO BALL.', 0, 1.54, -0.08, Math.PI, o));
  return g;
}

/** A chalk cross flat on the paving: two white strips, the second on the next draw layer so they never fight. */
function chalkCross(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'chalk-cross';
  [[Math.PI / 4, LAYER.decal], [-Math.PI / 4, LAYER.marker]].forEach(([a, layer]) => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(0.16, 1.5),
      flatLayer(new THREE.MeshBasicMaterial({ color: 0xf2f2ee, transparent: true, opacity: 0.85 }), layer),
    );
    m.rotation.x = -Math.PI / 2;
    m.rotation.z = a;
    g.add(m);
  });
  return g;
}

registerWorldState('W03-before', (isOn) => !isOn('W03'), (ctx) => {
  const root = new THREE.Group();
  root.name = 'world-state-W03-before';
  const put = placer(root, ctx);

  for (const [x, z, yaw] of COURT_NOTICES) put(condemnedNotice(false), x, z, yaw);
  SKATE_NOTICES.forEach(([x, z, yaw], i) => put(condemnedNotice(i === 0), x, z, yaw));

  // Chalk crosses on the paving at the court entrance (east pavement) and the bowls entrance (north pavement).
  put(chalkCross(), -66.5, 24, 0.3, 0.02);
  put(chalkCross(), -38, 66.4, 0, 0.02);

  // The court gate: the court stays open, the board is a statement.
  put(coastSign('COURT CLOSED\n(WE ARE PLAYING ANYWAY)', { w: 2.4, h: 0.9, bg: BEIGE, fg: NOTICE_RED, post: 1.1, back: 'THE COURT IS OPEN.\nTHE BOARD IS WRONG.' }), -67.5, 34, Math.PI / 2);

  return { root };
});

// ---- W03: opening day, then the everyday Green ----------------------------------------------------------------------

/** The repaved x = -60 strip between the court block and Gnorwin Park (z 5..55, 10 m wide). */
function repavedStrip(): THREE.Mesh {
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(10, 50),
    flatLayer(new THREE.MeshStandardMaterial({ color: 0x25262b, roughness: 0.95 }), LAYER.decal),
  );
  m.rotation.x = -Math.PI / 2;
  m.name = 'w03-fresh-asphalt';
  return m;
}

registerWorldChange('W03', (ctx) => {
  const root = new THREE.Group();
  root.name = 'world-change-W03';
  const put = placer(root, ctx);
  const group = (name: string): THREE.Group => { const g = new THREE.Group(); g.name = name; root.add(g); return g; };
  const forced = phaseOverride();

  // Always (both phases): the bandstand and the fresh asphalt strip.
  const stripY = ctx.groundY(-60, 30) + 0.02;
  const strip = repavedStrip();
  strip.position.set(-60, stripY, 30);
  root.add(strip);
  put(buildPrefab('bandstand'), -13, 20, Math.PI);

  // Opening day only: the ribbon, the crowd, the bunting and the OPEN board.
  const openingG = group('w03-opening');
  const putIn = (g: THREE.Group): Put => placer(g, ctx);
  const putO = putIn(openingG);
  putO(buildPrefab('dayg-story-quarantine-tape', { scale: 1.3 }), -34, 53, 0);
  putO(buildPrefab('dayg-story-quarantine-tape', { scale: 1.3 }), -26, 53, Math.PI);
  const crowd: THREE.Object3D[] = [];
  const hats = [0xd93636, 0x2f64c9, 0x2f8f4e, 0xe0b030];
  for (let i = 0; i < 8; i++) {
    const x = -43 + (i % 4) * 5.2 + (i >= 4 ? 2.4 : 0);
    const z = i < 4 ? 49 : 46;
    const g = putO(gnome(hats[i % 4], hats[(i + 1) % 4]), x, z, Math.PI);
    const flag = buildPrefab('pl-tour-flag', { scale: 0.45 });
    flag.position.set(0.35, 0, 0.15);
    g.add(flag);
    crowd.push(g);
  }
  // Green banner over the two repaved streets: x=-60 at z=52, and z=0 at x=-30 (poles stay off the 10 m roads).
  putO(buildPrefab('bunting-span', { tint: 0x2f8f4e, trim: 0xf2ead8 }), -60, 52, 0);
  putO(buildPrefab('bunting-span', { tint: 0x2f8f4e, trim: 0xf2ead8 }), -30, 0, Math.PI / 2);
  putO(coastSign("FOUNDERS' GREEN: OPEN", { w: 6, h: 1.1, bg: 0x2f8f4e, fg: 0xf2ead8 }), -60, 52, 0, 3.2);

  // The brass trio on the bandstand: opening day, then only on "Saturdays" (day % 7 === 5).
  const trioG = group('w03-trio');
  const putT = putIn(trioG);
  const trio: THREE.Object3D[] = [];
  for (const dx of [-1.2, 0, 1.2]) trio.push(putT(gnome(0xe0b030, 0x8a1c1c), -13 + dx, 20, 0, 0.8));

  // Everyday only: the council board (opening hours, booking sheet, lost-and-found card) and the old stake with the nest.
  const openG = group('w03-open');
  const putE = putIn(openG);
  const board = putE(buildPrefab('council-notice-board', { scale: 1.5 }), -20, 27, -Math.PI / 2);
  const bp = (text: string, x: number, y: number, w: number, h: number, fg: number): void => {
    board.add(textPlate(text, x, y, 0.09, 0, { w, h, bg: 0xf2ead8, fg }));
  };
  bp("FOUNDERS' GREEN\nDAWN TO DUSK, HATS ON", 0, 1.725 + 0.4, 2.0, 0.55, 0x1f4a2e);
  bp('BANDSTAND BOOKINGS:\nALWAYS BOOKED,\nNEVER USED', -0.55, 1.725 - 0.2, 1.0, 0.62, 0x5a2a12);
  bp('FOUND: ONE BOOT,\nLEFT, SIZE\n"FOUNDER"', 0.55, 1.725 - 0.2, 1.0, 0.62, 0x5a2a12);
  putE(condemnedNotice(true), NEST_SPOT[0], NEST_SPOT[1], NEST_SPOT[2]);

  // State: the phase, the persisted opening clock and the day counter.
  const opening = readOpening();
  let days = readDays();
  let armed = false;      // saw night go above 0.6 since the last day was counted
  let saveAcc = 0;
  const saveOpening = (): void => writeStore(OPENING_KEY, JSON.stringify(opening));
  const isOpeningPhase = (): boolean => (forced ? forced === 'opening' : !opening.done);
  const showPhase = (): void => {
    const o = isOpeningPhase();
    openingG.visible = o;
    openG.visible = !o;
    trioG.visible = o || days % 7 === SATURDAY;
  };
  showPhase();

  return {
    root,
    update(dt, t) {
      // A day passes each time night() rises above 0.6 and falls back below 0.2 (a dawn).
      const n = ctx.night();
      if (n > 0.6) armed = true;
      else if (armed && n < 0.2) {
        armed = false;
        days += 1;
        writeStore(DAYS_KEY, String(days));
        if (!forced && !opening.done) { opening.done = true; saveOpening(); } // the first dawn ends opening day
      }
      if (!forced && !opening.done) {
        opening.secs += dt;
        saveAcc += dt;
        if (opening.secs >= OPENING_SECONDS) { opening.done = true; saveOpening(); }
        else if (saveAcc >= 5) { saveAcc = 0; saveOpening(); }
      }
      showPhase();
      // Idle bob so the crowd is not a waxwork; the trio sways slowly.
      if (openingG.visible) crowd.forEach((c, i) => { c.position.y = ctx.groundY(c.position.x, c.position.z) + Math.max(0, Math.sin(t * 2 + i)) * 0.04; });
      if (trioG.visible) trio.forEach((c, i) => { c.position.y = ctx.groundY(c.position.x, c.position.z) + 0.8 + Math.sin(t * 1.1 + i * 1.3) * 0.03; });
    },
  };
});

registerWorldChange('W04', (ctx) => {
  const root = new THREE.Group();
  root.name = 'world-change-W04';
  const put = placer(root, ctx);

  // Torn foreclosure notices: bare stakes along the lane, a paper scrap on each.
  for (const [x, z, yaw] of [[-18, 318, 0.4], [-14, 346, -0.3], [-30, 356, 0.1], [-6, 330, 0.8]] as const) {
    put(buildPrefab('dayg-story-quarantine-tape', { scale: 0.8, tint: 0x6b4a2f }), x, z, yaw);
    put(buildPrefab('wanted-poster', { scale: 0.35 }), x + 0.15, z, yaw, 0.55);
  }

  // Fresh red tin roof: two corrugated panels leaned into an A over the north end of the yard.
  const red = new THREE.MeshStandardMaterial({ color: 0xb3261e, roughness: 0.6, metalness: 0.3 });
  for (const s of [-1, 1]) {
    const panel = buildPrefab('corrugated-fence', { scale: 1.5 });
    panel.traverse((o) => { if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).material = red; });
    const holder = new THREE.Group();
    panel.rotation.x = s * 0.9;
    panel.position.set(0, 2.2, s * 1.2);
    holder.add(panel);
    put(holder, -50, 306, 0);
  }

  // Hand-painted board on the gate.
  put(coastSign("GNERTRUDE'S: OPEN", { w: 2.4, h: 0.9, bg: 0xf2ead8, fg: 0x8a1c1c, post: 1.1 }), -22, 322, Math.PI / 2);

  // Fence-Post Frank's new sign, beside the Route South welcome arch (0,225).
  put(coastSign('PIE, 3 MILES', { w: 2.2, h: 0.8, bg: 0xe0b030, fg: 0x5a2a12, post: 1.2 }), 13, 222, Math.PI);

  return { root };
});
