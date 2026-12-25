// The Post map: the three locations, the carrier, pieces, settlements, loose cargo, the active job and a route marker.
// Owned by U6 (docs/roadmaps/homeward-gnome/E1-areas.md). Opened through panels.open('map').
import { JOBS, MAP, WAYPOST_MSGS } from '../config';
import { PLACES, SETTLEMENTS } from '../world/locations';
import type { SettlementId, Vec2 } from '../types';
import type { UiCtx, UiSystem } from './types';

// Local constants (not in config.ts).
const CELL = 2;                      // metres per background cell
const COLS = MAP.w / CELL;           // 150
const ROWS = MAP.d / CELL;           // 110
const LIGHT = [-0.45, 0.8, -0.4];    // light direction (north-west, high), normalised below
const WATER_DEPTH = 0.05;            // water deeper than this is drawn blue
const PIN_H = 22;                    // route pin height in px
const ZONES: { name: string; x: number }[] = [
  { name: 'Soaks', x: MAP.minX }, { name: 'Spillford', x: -20 }, { name: 'Cobblestair', x: 60 },
];
const GROUND_RGB: [number, number, number][] = [
  [111, 154, 74],   // grass
  [93, 138, 60],    // longgrass
  [138, 106, 68],   // soil
  [94, 74, 51],     // mud
  [165, 157, 143],  // gravel
  [125, 122, 116],  // rock
  [79, 122, 74],    // moss
  [70, 130, 170],   // shallow
  [50, 110, 160],   // wade
  [30, 80, 130],    // deep
  [154, 139, 120],  // built
];
const WATER_RGB: [number, number, number] = [47, 111, 158];
const C_MINE = '#e8792b';
const C_SHARED = '#3d8fd6';
const C_GOLD = '#e0b040';
const C_GREY = '#9a9a9a';
const C_CARGO = '#f2e6c2';
const C_ROUTE = '#d6463a';
const C_PLAYER = '#ffffff';

const lightLen = Math.hypot(LIGHT[0], LIGHT[1], LIGHT[2]);
LIGHT[0] /= lightLen; LIGHT[1] /= lightLen; LIGHT[2] /= lightLen;

// The route marker lives here (kept across open and close, cleared by the button).
let route: Vec2 | null = null;

/** The background image, built once: ground colour by groundAt, shaded by heightAt, blue where there is water. */
function buildBackground(u: UiCtx): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = COLS;
  c.height = ROWS;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const img = ctx.createImageData(COLS, ROWS);
  const d = img.data;
  const T = u.terrain;
  for (let j = 0; j < ROWS; j++) {
    for (let i = 0; i < COLS; i++) {
      const x = MAP.minX + (i + 0.5) * CELL;
      const z = MAP.minZ + (j + 0.5) * CELL;
      const dhx = (T.heightAt(x + CELL, z) - T.heightAt(x - CELL, z)) / (2 * CELL);
      const dhz = (T.heightAt(x, z + CELL) - T.heightAt(x, z - CELL)) / (2 * CELL);
      const nl = Math.hypot(dhx, 1, dhz);
      const ndl = Math.max(0, (-dhx * LIGHT[0] + LIGHT[1] - dhz * LIGHT[2]) / nl);
      const shade = 0.62 + 0.5 * ndl;
      const rgb = T.waterAt(x, z, 0).depth > WATER_DEPTH
        ? WATER_RGB
        : (GROUND_RGB[T.groundAt(x, z)] ?? GROUND_RGB[0]);
      const k = (j * COLS + i) * 4;
      d[k] = Math.min(255, rgb[0] * shade);
      d[k + 1] = Math.min(255, rgb[1] * shade);
      d[k + 2] = Math.min(255, rgb[2] * shade);
      d[k + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

const STYLE = `
#hg-map { position: fixed; inset: 0; z-index: 30; display: none; flex-direction: column; background: #12160f;
  color: #f3ecd8; font: 14px/1.3 system-ui, sans-serif; padding: calc(env(safe-area-inset-top) + 8px) calc(env(safe-area-inset-right) + 8px) calc(env(safe-area-inset-bottom) + 8px) calc(env(safe-area-inset-left) + 8px); box-sizing: border-box; pointer-events: auto; }
@media (orientation: landscape) { #hg-map { inset: 10%; border-radius: 12px; } }
#hg-map .hg-map-bar { display: flex; align-items: center; gap: 8px; min-height: 44px; }
#hg-map .hg-map-title { font-weight: 700; flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
#hg-map .hg-map-btn { min-height: 44px; min-width: 44px; padding: 0 12px; border-radius: 8px; border: 1px solid #6b7a5a; background: #2b3526; color: #f3ecd8; font: inherit; cursor: pointer; }
#hg-map .hg-map-legend { font-size: 12px; color: #c9c2a8; padding: 2px 0 6px; }
#hg-map .hg-map-wrap { flex: 1; min-height: 0; position: relative; }
#hg-map canvas { position: absolute; inset: 0; width: 100%; height: 100%; touch-action: none; }
`;

export function createMap(u: UiCtx): UiSystem {
  const box = document.createElement('div');
  box.id = 'hg-map';
  box.innerHTML = `<style>${STYLE}</style>
    <div class="hg-map-bar">
      <div class="hg-map-title">Post map</div>
      <div class="hg-map-title" id="hg-map-route" style="flex:0 1 auto;font-size:12px;font-weight:400"></div>
      <button type="button" class="hg-map-btn" id="hg-map-clear">Clear route</button>
      <button type="button" class="hg-map-btn" id="hg-map-close" aria-label="Close map">Close</button>
    </div>
    <div class="hg-map-legend">Orange: your pieces. Blue: shared pieces. Gold: settlement lit by trust. Tap the map to set a route.</div>
    <div class="hg-map-wrap"><canvas id="hg-map-cv"></canvas></div>`;
  u.root.appendChild(box);

  const routeText = box.querySelector<HTMLElement>('#hg-map-route')!;
  const cv = box.querySelector<HTMLCanvasElement>('#hg-map-cv')!;
  const ctx = cv.getContext('2d');
  const bg = buildBackground(u);
  const wrap = box.querySelector<HTMLElement>('.hg-map-wrap')!;

  box.querySelector<HTMLButtonElement>('#hg-map-close')!.addEventListener('click', () => u.panels.close());
  box.querySelector<HTMLButtonElement>('#hg-map-clear')!.addEventListener('click', () => { route = null; });

  // Layout: the map fits the wrap with its aspect ratio; mx/my/s map world metres to CSS pixels.
  let W = 0; let H = 0; let dpr = 1;
  let ox = 0; let oy = 0; let s = 1;
  const fit = (): void => {
    const w = wrap.clientWidth;
    const h = wrap.clientHeight;
    dpr = window.devicePixelRatio || 1;
    if (w === W && h === H) return;
    W = w; H = h;
    s = Math.min(W / MAP.w, H / MAP.d);
    ox = (W - MAP.w * s) / 2;
    oy = (H - MAP.d * s) / 2;
    cv.width = Math.max(1, Math.round(W * dpr));
    cv.height = Math.max(1, Math.round(H * dpr));
  };
  const toPx = (x: number, z: number): [number, number] => [ox + (x - MAP.minX) * s, oy + (z - MAP.minZ) * s];
  const toWorld = (px: number, py: number): Vec2 => [MAP.minX + (px - ox) / s, MAP.minZ + (py - oy) / s];

  cv.addEventListener('pointerdown', (e) => {
    const r = cv.getBoundingClientRect();
    const [x, z] = toWorld(e.clientX - r.left, e.clientY - r.top);
    if (x < MAP.minX || x > MAP.maxX || z < MAP.minZ || z > MAP.maxZ) return;
    route = [x, z];
  });

  let shown = false;
  let time = 0;

  const drawPin = (c: CanvasRenderingContext2D, x: number, y: number, col: string): void => {
    c.fillStyle = col;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x - 6, y - PIN_H + 8);
    c.arc(x, y - PIN_H + 8, 7, Math.PI, 0);
    c.lineTo(x, y);
    c.closePath();
    c.fill();
    c.strokeStyle = '#11140f';
    c.lineWidth = 1.5;
    c.stroke();
  };

  const draw = (): void => {
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const sim = u.sim;

    // Background and zone bounds.
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(bg, ox, oy, MAP.w * s, MAP.d * s);
    ctx.font = `bold ${Math.round(Math.max(11, Math.min(15, s * 4)))}px system-ui, sans-serif`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = 'rgba(243, 236, 216, 0.5)';
    ctx.lineWidth = 1;
    for (const zn of ZONES) {
      const [px] = toPx(zn.x, 0);
      if (zn.x !== MAP.minX) {
        ctx.beginPath();
        ctx.moveTo(px, oy);
        ctx.lineTo(px, oy + MAP.d * s);
        ctx.stroke();
      }
      ctx.fillStyle = '#f3ecd8';
      ctx.fillText(zn.name, px + 4, oy + 4);
    }
    ctx.setLineDash([]);
    ctx.strokeStyle = 'rgba(243, 236, 216, 0.6)';
    ctx.strokeRect(ox, oy, MAP.w * s, MAP.d * s);

    // Settlements, lit by trust.
    for (const id of Object.keys(SETTLEMENTS) as SettlementId[]) {
      const st = SETTLEMENTS[id];
      const [px, py] = toPx(st.at[0], st.at[1]);
      const lit = (sim.world.trust[id] ?? 0) >= 1;
      const col = lit ? C_GOLD : C_GREY;
      ctx.beginPath();
      ctx.arc(px, py, Math.max(4, st.r * s), 0, Math.PI * 2);
      ctx.fillStyle = lit ? 'rgba(224, 176, 64, 0.25)' : 'rgba(154, 154, 154, 0.2)';
      ctx.fill();
      ctx.strokeStyle = col;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(px, py, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f3ecd8';
      ctx.fillText(st.name, px + 6, py + 6);
    }

    // Pieces: mine orange, shared blue; broken ones faded; wayposts labelled with their message.
    for (const p of sim.world.pieces) {
      const col = p.origin === 'mine' ? C_MINE : C_SHARED;
      ctx.globalAlpha = p.wear <= 0 ? 0.4 : 1;
      const [ax, ay] = toPx(p.a[0], p.a[2]);
      if (p.b) {
        const [bx, by] = toPx(p.b[0], p.b[2]);
        ctx.strokeStyle = col;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(ax, ay);
        ctx.lineTo(bx, by);
        ctx.stroke();
      }
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(ax, ay, p.kind === 'waypost' ? 5 : 3.5, 0, Math.PI * 2);
      ctx.fill();
      if (p.kind === 'waypost') {
        ctx.fillStyle = '#f3ecd8';
        ctx.fillText(WAYPOST_MSGS[p.msg ?? 0] ?? '', ax + 7, ay - 6);
      }
      ctx.globalAlpha = 1;
    }

    // Loose cargo (lost items are washed away and not shown).
    for (const li of sim.world.loose) {
      if (li.lost) continue;
      const [px, py] = toPx(li.pos[0], li.pos[2]);
      ctx.fillStyle = C_CARGO;
      ctx.strokeStyle = '#11140f';
      ctx.lineWidth = 1;
      ctx.fillRect(px - 3, py - 3, 6, 6);
      ctx.strokeRect(px - 3, py - 3, 6, 6);
    }

    // Active job destination: a pulsing ring.
    const active = sim.world.jobs.active;
    if (active !== null) {
      const [dx, dz] = PLACES[JOBS[active].receiverAt];
      const [px, py] = toPx(dx, dz);
      const pulse = 0.5 + 0.5 * Math.sin(time * 4);
      ctx.strokeStyle = C_GOLD;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(px, py, 9 + 4 * pulse, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Route marker: a pin at the tapped point.
    if (route) {
      const [rx, rz] = route;
      const [px, py] = toPx(rx, rz);
      drawPin(ctx, px, py, C_ROUTE);
    }

    // The carrier: an arrow pointing where the gnome faces (map north is up, +z is down the map).
    const [cx, cz] = sim.carrier.pos;
    const [px, py] = toPx(cx, cz);
    const f = sim.carrier.facing;
    const dxp = Math.sin(f);
    const dyp = Math.cos(f);
    ctx.fillStyle = C_PLAYER;
    ctx.strokeStyle = '#11140f';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(px + dxp * 11, py + dyp * 11);
    ctx.lineTo(px - dxp * 6 - dyp * 6, py - dyp * 6 + dxp * 6);
    ctx.lineTo(px - dxp * 6 + dyp * 6, py - dyp * 6 - dxp * 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  };

  return {
    update(dt: number) {
      const open = u.panels.current() === 'map';
      if (open !== shown) {
        shown = open;
        box.style.display = open ? 'flex' : 'none';
      }
      if (!open) return;
      time += dt;
      fit();
      if (route) {
        const dist = Math.round(Math.hypot(route[0] - u.sim.carrier.pos[0], route[1] - u.sim.carrier.pos[2]));
        routeText.textContent = `Route: ${dist} m`;
      } else {
        routeText.textContent = '';
      }
      draw();
    },
  };
}
