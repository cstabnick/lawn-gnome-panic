// The hand-drawn paper map (E9.9): land and sea, the Fence, inked chunks, landmarks, fuzzy site circles, the player's arrow.
import type { MapKnowledge } from '../sim/rumours';
import { SITE_PACKS } from '../sites/packs';
import { landmarkLots } from '../world/landmarks';
import { nodeName } from '../world/names';
import { shapeInfo, shapedField } from '../world/shape';
import type { MacroWorld } from '../world/types';
import {
  arrowDir, hash01, inkChecksum, mapArea, paperRect, radiusToPx, siteDetail, strSeed, wobble, wobblyRing, worldToCanvas,
  type PaperRect,
} from './crudeMapDraw';

export interface CrudeMap {
  /** Opens the map full screen; `me` = the player's world tile and heading (yaw as PlayerState.yaw) draws the arrow. */
  show(knowledge: MapKnowledge, me?: { x: number; y: number; yaw: number }): void;
  hide(): void;
  isOpen(): boolean;
  dispose(): void;
}

const GRID = 96;
const CHUNK = 1024;
const INK = '#3b2a1a';
const INK_SOFT = 'rgba(59,42,26,';
const FONT = "'Segoe Print','Bradley Hand','Comic Sans MS',cursive";
const MAX_ROAD_SEGS = 6000;

type Ctx = CanvasRenderingContext2D;

export function createCrudeMap(ui: HTMLElement, world: MacroWorld): CrudeMap {
  let root: HTMLDivElement | null = null;
  let canvas: HTMLCanvasElement | null = null;
  let open = false;
  let openedAt = 0;
  let water: Uint8Array | null = null;
  let layer: { key: string; canvas: HTMLCanvasElement } | null = null;
  const size = world.spec.regions * world.spec.regionSize;

  function waterMask(): Uint8Array {
    if (water) return water;
    const m = new Uint8Array(GRID * GRID);
    for (let j = 0; j < GRID; j++) {
      for (let i = 0; i < GRID; i++) {
        const f = shapedField(world.spec, ((i + 0.5) / GRID) * size, ((j + 0.5) / GRID) * size);
        m[j * GRID + i] = f.elev < f.waterLevel ? 1 : 0;
      }
    }
    water = m;
    return m;
  }

  function ensureDom(): void {
    if (root) return;
    root = document.createElement('div');
    Object.assign(root.style, {
      position: 'fixed', inset: '0', zIndex: '60', background: 'rgba(15,10,5,0.72)', display: 'none',
      pointerEvents: 'auto', touchAction: 'manipulation',
    });
    root.dataset.crudeMap = '1';
    canvas = document.createElement('canvas');
    Object.assign(canvas.style, { position: 'absolute', inset: '0', width: '100%', height: '100%' });
    root.appendChild(canvas);
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = 'Close';
    Object.assign(btn.style, {
      position: 'absolute', top: 'max(10px, env(safe-area-inset-top))', right: 'max(10px, env(safe-area-inset-right))',
      minWidth: '72px', minHeight: '48px', padding: '0 16px', font: `bold 18px ${FONT}`, color: INK,
      background: '#e9d9a8', border: `2px solid ${INK}`, borderRadius: '6px', cursor: 'pointer',
    });
    btn.addEventListener('click', (e) => { e.stopPropagation(); hide(); });
    root.appendChild(btn);
    root.addEventListener('click', () => hide());
    ui.appendChild(root);
  }

  const onKey = (e: KeyboardEvent): void => {
    if (e.repeat || performance.now() - openedAt < 200) return;
    if (e.key === 'Escape' || e.key === 'm' || e.key === 'M') { e.preventDefault(); hide(); }
  };

  function hide(): void {
    if (!open) return;
    open = false;
    if (root) root.style.display = 'none';
    window.removeEventListener('keydown', onKey);
  }

  function show(k: MapKnowledge, me?: { x: number; y: number; yaw: number }): void {
    ensureDom();
    if (!root || !canvas) return;
    root.style.display = 'block';
    if (!open) { window.addEventListener('keydown', onKey); }
    open = true;
    openedAt = performance.now();
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const paper = paperRect(w, h);
    const area = mapArea(paper);
    // The static layer (paper, sea, Fence, ink, landmarks, roads) is cached by size and ink checksum.
    const key = `${w}x${h}@${dpr}|${inkChecksum(k.inked)}|${k.side}`;
    if (!layer || layer.key !== key) {
      const c = layer?.canvas ?? document.createElement('canvas');
      c.width = canvas.width;
      c.height = canvas.height;
      const lc = c.getContext('2d');
      if (lc) {
        lc.setTransform(dpr, 0, 0, dpr, 0, 0);
        drawBase(lc, w, h, paper, area, k);
      }
      layer = { key, canvas: c };
    }
    ctx.drawImage(layer.canvas, 0, 0, w, h);
    ctx.save();
    clipPaper(ctx, paper);
    drawSites(ctx, area, k);
    if (me) drawArrow(ctx, area, me);
    ctx.restore();
  }

  // ---------------------------------------------------------------- drawing

  function raggedPaper(paper: PaperRect): { x: number; y: number }[] {
    const pts: { x: number; y: number }[] = [];
    const n = 44;
    const j = (a: number, b: number): number => wobble(0xa11ce, a, b) * paper.s * 0.006;
    for (let i = 0; i < n; i++) {
      const t = i / n;
      pts.push({ x: paper.x + t * paper.s + j(i, 1), y: paper.y + j(i, 2) });
    }
    for (let i = 0; i < n; i++) {
      const t = i / n;
      pts.push({ x: paper.x + paper.s + j(i, 3), y: paper.y + t * paper.s + j(i, 4) });
    }
    for (let i = 0; i < n; i++) {
      const t = i / n;
      pts.push({ x: paper.x + paper.s - t * paper.s + j(i, 5), y: paper.y + paper.s + j(i, 6) });
    }
    for (let i = 0; i < n; i++) {
      const t = i / n;
      pts.push({ x: paper.x + j(i, 7), y: paper.y + paper.s - t * paper.s + j(i, 8) });
    }
    return pts;
  }

  function clipPaper(ctx: Ctx, paper: PaperRect): void {
    ctx.beginPath();
    raggedPaper(paper).forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    ctx.closePath();
    ctx.clip();
  }

  /** A hand-drawn line a -> b: subdivided, each vertex nudged by a seeded wobble. */
  function inkLine(ctx: Ctx, ax: number, ay: number, bx: number, by: number, seed: number, amp = 1, width = 2): void {
    const len = Math.hypot(bx - ax, by - ay);
    const n = Math.max(1, Math.round(len / 9));
    ctx.lineWidth = width * (0.85 + 0.3 * hash01(seed, 3));
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    const nx = len > 0 ? -(by - ay) / len : 0;
    const ny = len > 0 ? (bx - ax) / len : 0;
    for (let i = 1; i <= n; i++) {
      const t = i / n;
      const o = i === n ? 0 : wobble(seed, i, 11) * amp;
      ctx.lineTo(ax + (bx - ax) * t + nx * o, ay + (by - ay) * t + ny * o);
    }
    ctx.stroke();
  }

  function drawBase(ctx: Ctx, w: number, h: number, paper: PaperRect, area: PaperRect, k: MapKnowledge): void {
    // shadow, paper
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.55)';
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 4;
    ctx.beginPath();
    raggedPaper(paper).forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    ctx.closePath();
    const g = ctx.createRadialGradient(w / 2, h / 2, paper.s * 0.2, w / 2, h / 2, paper.s * 0.75);
    g.addColorStop(0, '#ecdcab');
    g.addColorStop(1, '#d3b97d');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.restore();
    ctx.save();
    clipPaper(ctx, paper);
    // grain
    const grains = Math.round(paper.s * paper.s / 220);
    for (let i = 0; i < grains; i++) {
      ctx.fillStyle = `${INK_SOFT}${(0.03 + hash01(5, i, 9) * 0.05).toFixed(3)})`;
      ctx.fillRect(paper.x + hash01(5, i, 1) * paper.s, paper.y + hash01(5, i, 2) * paper.s, 1.2, 1.2);
    }
    // fold lines
    ctx.strokeStyle = `${INK_SOFT}0.12)`;
    inkLine(ctx, paper.x + paper.s / 2, paper.y, paper.x + paper.s / 2 + 3, paper.y + paper.s, 77, 1.5, 1.2);
    inkLine(ctx, paper.x, paper.y + paper.s / 2, paper.x + paper.s, paper.y + paper.s / 2 - 2, 78, 1.5, 1.2);
    // border
    ctx.strokeStyle = `${INK_SOFT}0.65)`;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    raggedPaper(paper).forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    ctx.closePath();
    ctx.stroke();
    inkRect(ctx, area);

    drawSea(ctx, area);
    drawInk(ctx, area, k);
    drawFence(ctx, area);
    drawLandmarksAndTowns(ctx, area, k);
    drawRoads(ctx, area, k);
    drawTitle(ctx, paper, area);
    ctx.restore();
  }

  function inkRect(ctx: Ctx, a: PaperRect): void {
    ctx.strokeStyle = `${INK_SOFT}0.5)`;
    inkLine(ctx, a.x, a.y, a.x + a.s, a.y, 21, 1, 1.5);
    inkLine(ctx, a.x + a.s, a.y, a.x + a.s, a.y + a.s, 22, 1, 1.5);
    inkLine(ctx, a.x + a.s, a.y + a.s, a.x, a.y + a.s, 23, 1, 1.5);
    inkLine(ctx, a.x, a.y + a.s, a.x, a.y, 24, 1, 1.5);
  }

  function drawSea(ctx: Ctx, a: PaperRect): void {
    const m = waterMask();
    const cell = a.s / GRID;
    const isW = (i: number, j: number): boolean => i >= 0 && j >= 0 && i < GRID && j < GRID && m[j * GRID + i] === 1;
    // corner jitter is a function of the corner, so neighbouring segments meet
    const cx = (i: number, j: number): number => a.x + i * cell + wobble(31, i, j) * cell * 0.35;
    const cy = (i: number, j: number): number => a.y + j * cell + wobble(32, i, j) * cell * 0.35;
    ctx.lineCap = 'round';
    for (let j = 0; j < GRID; j++) {
      for (let i = 0; i < GRID; i++) {
        if (!isW(i, j)) continue;
        // hatching: near the coast, short diagonal strokes
        let near = false;
        for (let dj = -2; dj <= 2 && !near; dj++) for (let di = -2; di <= 2; di++) if (!isW(i + di, j + dj) && i + di >= 0 && j + dj >= 0 && i + di < GRID && j + dj < GRID) { near = true; break; }
        const r = hash01(41, i, j);
        const x = a.x + i * cell;
        const y = a.y + j * cell;
        ctx.strokeStyle = `rgba(70,95,110,${near ? 0.4 : 0.22})`;
        ctx.lineWidth = 1;
        if (near && r < 0.8) {
          ctx.beginPath();
          ctx.moveTo(x + cell * 0.1, y + cell * 0.9);
          ctx.lineTo(x + cell * 0.9, y + cell * 0.1);
          if (r < 0.4) { ctx.moveTo(x + cell * 0.1, y + cell * 0.5); ctx.lineTo(x + cell * 0.5, y + cell * 0.1); }
          ctx.stroke();
        } else if (r > 0.9) {
          ctx.beginPath(); // a little wave
          ctx.moveTo(x, y + cell * 0.5);
          ctx.quadraticCurveTo(x + cell * 0.5, y, x + cell, y + cell * 0.5);
          ctx.stroke();
        }
      }
    }
    // the coast: every land/sea boundary edge, inked
    ctx.strokeStyle = INK;
    for (let j = 0; j < GRID; j++) {
      for (let i = 0; i < GRID; i++) {
        const w0 = isW(i, j);
        // right neighbour (vertical edge at corner column i+1)
        if (i + 1 < GRID && w0 !== isW(i + 1, j)) {
          inkLine(ctx, cx(i + 1, j), cy(i + 1, j), cx(i + 1, j + 1), cy(i + 1, j + 1), 100 + i * 131 + j, cell * 0.12, 2.2);
        }
        if (j + 1 < GRID && w0 !== isW(i, j + 1)) {
          inkLine(ctx, cx(i, j + 1), cy(i, j + 1), cx(i + 1, j + 1), cy(i + 1, j + 1), 5000 + i * 131 + j, cell * 0.12, 2.2);
        }
      }
    }
  }

  function drawFence(ctx: Ctx, a: PaperRect): void {
    const info = shapeInfo(world.spec);
    if (!info) return;
    ctx.save();
    ctx.strokeStyle = '#2a1a0e';
    ctx.setLineDash([7, 4]);
    ctx.lineCap = 'butt';
    info.fence.forEach((r, n) => {
      const p0 = worldToCanvas(a, size, r.x0, r.y0);
      const p1 = worldToCanvas(a, size, r.x1 + 1, r.y1 + 1);
      const horiz = r.x1 - r.x0 >= r.y1 - r.y0;
      if (horiz) inkLine(ctx, p0.x, (p0.y + p1.y) / 2, p1.x, (p0.y + p1.y) / 2, 900 + n, 1.4, 3);
      else inkLine(ctx, (p0.x + p1.x) / 2, p0.y, (p0.x + p1.x) / 2, p1.y, 900 + n, 1.4, 3);
    });
    ctx.restore();
    // gate: a small arch
    const g = worldToCanvas(a, size, info.gate.x, info.gate.y);
    const vertical = info.gate.side === 'e' || info.gate.side === 'w';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    if (vertical) { ctx.moveTo(g.x - 3, g.y + 6); ctx.arc(g.x - 3, g.y, 6, Math.PI / 2, -Math.PI / 2, false); ctx.lineTo(g.x - 3, g.y + 6); }
    else { ctx.moveTo(g.x - 6, g.y + 3); ctx.arc(g.x, g.y + 3, 6, Math.PI, 0, false); ctx.lineTo(g.x + 6, g.y + 3); }
    ctx.stroke();
    ctx.font = `12px ${FONT}`;
    ctx.fillStyle = INK;
    ctx.textAlign = 'center';
    ctx.fillText('the Gate', g.x, g.y + (info.gate.side === 'n' ? 22 : -12));
  }

  function drawInk(ctx: Ctx, a: PaperRect, k: MapKnowledge): void {
    if (k.side <= 0) return;
    const cs = (CHUNK / size) * a.s;
    ctx.lineCap = 'round';
    for (let cy = 0; cy < k.side; cy++) {
      for (let cx = 0; cx < k.side; cx++) {
        const v = k.inked[cy * k.side + cx] ?? 0;
        if (v <= 0) continue;
        const x = a.x + cx * cs;
        const y = a.y + cy * cs;
        const gap = Math.max(3, cs / 6);
        ctx.save();
        ctx.beginPath();
        ctx.rect(x, y, cs, cs);
        ctx.clip();
        ctx.strokeStyle = `${INK_SOFT}${(0.1 + 0.2 * (v / 255)).toFixed(3)})`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let d = -cs; d < cs; d += gap) {
          const jx = wobble(61, cx * 97 + cy, Math.round(d)) * 0.8;
          ctx.moveTo(x + d + jx, y + cs);
          ctx.lineTo(x + d + cs + jx, y);
        }
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  function inkedAt(k: MapKnowledge, wx: number, wy: number): number {
    if (k.side <= 0) return 0;
    const cx = Math.min(k.side - 1, Math.max(0, Math.floor(wx / CHUNK)));
    const cy = Math.min(k.side - 1, Math.max(0, Math.floor(wy / CHUNK)));
    return k.inked[cy * k.side + cx] ?? 0;
  }

  function drawLandmarksAndTowns(ctx: Ctx, a: PaperRect, k: MapKnowledge): void {
    if (k.side <= 0) return;
    ctx.strokeStyle = INK;
    ctx.fillStyle = INK;
    ctx.lineWidth = 1.6;
    ctx.lineCap = 'round';
    for (let cy = 0; cy < k.side; cy++) {
      for (let cx = 0; cx < k.side; cx++) {
        if ((k.inked[cy * k.side + cx] ?? 0) <= 0) continue;
        for (const l of landmarkLots(world, cx, cy)) {
          const p = worldToCanvas(a, size, l.x + l.w / 2, l.y + l.h / 2);
          drawLandmark(ctx, l.landmark ?? '', p.x, p.y, Math.max(7, a.s / 60));
        }
      }
    }
    // Settlement names under each inked house mark; a name that would sit on one already drawn is skipped.
    const drawn: { x0: number; y0: number; x1: number; y1: number }[] = [];
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    for (const n of world.nodes) {
      if (inkedAt(k, n.x, n.y) <= 0) continue;
      const p = worldToCanvas(a, size, n.x, n.y);
      const s = n.kind === 'hamlet' ? 3.5 : 5;
      ctx.beginPath();
      ctx.moveTo(p.x - s, p.y + s * 0.7);
      ctx.lineTo(p.x - s, p.y - s * 0.2);
      ctx.lineTo(p.x, p.y - s);
      ctx.lineTo(p.x + s, p.y - s * 0.2);
      ctx.lineTo(p.x + s, p.y + s * 0.7);
      ctx.closePath();
      ctx.stroke();

      const text = nodeName(world, n.id);
      if (!text) continue;
      const fs = n.kind === 'hamlet' ? 11 : n.kind === 'city' ? 15 : 13;
      ctx.font = `${fs}px ${FONT}`;
      const half = ctx.measureText(text).width / 2 + 2;
      const y0 = p.y + s + 3;
      const r = { x0: p.x - half, y0, x1: p.x + half, y1: y0 + fs + 2 };
      if (drawn.some((d) => r.x0 < d.x1 && r.x1 > d.x0 && r.y0 < d.y1 && r.y1 > d.y0)) continue;
      drawn.push(r);
      ctx.fillText(text, p.x, y0);
    }
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
  }

  function drawLandmark(ctx: Ctx, id: string, x: number, y: number, s: number): void {
    ctx.beginPath();
    switch (id) {
      case 'wheelbarrow': // a barrow: tub and one wheel
        ctx.moveTo(x - s, y - s * 0.4); ctx.lineTo(x + s * 0.8, y - s * 0.4); ctx.lineTo(x + s * 0.4, y + s * 0.3); ctx.lineTo(x - s * 0.6, y + s * 0.3); ctx.closePath();
        ctx.moveTo(x + s * 0.8 + s * 0.3, y + s * 0.4); ctx.arc(x + s * 0.8, y + s * 0.4, s * 0.3, 0, Math.PI * 2);
        break;
      case 'hosepipe-aqueduct': // a pipe arch
        ctx.moveTo(x - s, y + s * 0.5); ctx.lineTo(x - s, y - s * 0.1); ctx.arc(x, y - s * 0.1, s, Math.PI, 0, false); ctx.lineTo(x + s, y + s * 0.5);
        break;
      case 'flower-pot-hill': // a pot
        ctx.moveTo(x - s * 0.8, y - s * 0.4); ctx.lineTo(x + s * 0.8, y - s * 0.4); ctx.lineTo(x + s * 0.5, y + s * 0.6); ctx.lineTo(x - s * 0.5, y + s * 0.6); ctx.closePath();
        ctx.moveTo(x, y - s * 0.4); ctx.lineTo(x, y - s); ctx.moveTo(x - s * 0.3, y - s * 0.8); ctx.lineTo(x + s * 0.3, y - s * 0.8);
        break;
      case 'trowel':
        ctx.moveTo(x, y - s); ctx.lineTo(x + s * 0.4, y + s * 0.1); ctx.lineTo(x, y + s * 0.6); ctx.lineTo(x - s * 0.4, y + s * 0.1); ctx.closePath();
        ctx.moveTo(x, y + s * 0.6); ctx.lineTo(x, y + s * 1.1);
        break;
      case 'watering-can':
        ctx.rect(x - s * 0.6, y - s * 0.4, s * 1.0, s * 0.9);
        ctx.moveTo(x + s * 0.4, y); ctx.lineTo(x + s * 1.0, y - s * 0.7); ctx.moveTo(x - s * 0.6, y - s * 0.2); ctx.quadraticCurveTo(x - s * 1.1, y, x - s * 0.6, y + s * 0.3);
        break;
      case 'sundial':
        ctx.moveTo(x + s, y + s * 0.2); ctx.arc(x, y + s * 0.2, s, 0, Math.PI * 2);
        ctx.moveTo(x, y + s * 0.2); ctx.lineTo(x + s * 0.5, y - s * 0.7);
        break;
      default:
        ctx.moveTo(x - s * 0.5, y); ctx.lineTo(x + s * 0.5, y); ctx.moveTo(x, y - s * 0.5); ctx.lineTo(x, y + s * 0.5);
    }
    ctx.stroke();
  }

  function drawRoads(ctx: Ctx, a: PaperRect, k: MapKnowledge): void {
    if (k.side <= 0) return;
    ctx.save();
    ctx.setLineDash([1.5, 4]);
    ctx.strokeStyle = `${INK_SOFT}0.6)`;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    let segs = 0;
    for (const e of world.roads) {
      if (e.cls === 'lane' || e.cls === 'street') continue;
      const p = e.pts;
      for (let i = 0; i + 3 < p.length; i += 2) {
        if (inkedAt(k, (p[i] + p[i + 2]) / 2, (p[i + 1] + p[i + 3]) / 2) < 128) continue;
        if (++segs > MAX_ROAD_SEGS) break;
        const q0 = worldToCanvas(a, size, p[i], p[i + 1]);
        const q1 = worldToCanvas(a, size, p[i + 2], p[i + 3]);
        ctx.moveTo(q0.x, q0.y);
        ctx.lineTo(q1.x, q1.y);
      }
      if (segs > MAX_ROAD_SEGS) break;
    }
    ctx.stroke();
    ctx.restore();
  }

  function drawTitle(ctx: Ctx, paper: PaperRect, area: PaperRect): void {
    ctx.fillStyle = INK;
    ctx.textAlign = 'left';
    ctx.font = `bold ${Math.max(14, Math.round(paper.s / 22))}px ${FONT}`;
    ctx.fillText('The Fencelands', area.x + 4, paper.y + (area.y - paper.y) * 0.75);
    // compass rose scribble, bottom-right of the map area
    const r = Math.max(14, paper.s / 16);
    const cx = area.x + area.s - r * 1.5;
    const cy = area.y + area.s - r * 1.5;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(cx, cy - r); ctx.lineTo(cx + r * 0.22, cy - r * 0.2); ctx.lineTo(cx + r, cy); ctx.lineTo(cx + r * 0.22, cy + r * 0.2);
    ctx.lineTo(cx, cy + r); ctx.lineTo(cx - r * 0.22, cy + r * 0.2); ctx.lineTo(cx - r, cy); ctx.lineTo(cx - r * 0.22, cy - r * 0.2); ctx.closePath();
    ctx.stroke();
    const wob = wobblyRing(9, cx, cy, r * 0.7, 14, 0.06);
    ctx.beginPath();
    wob.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    ctx.closePath();
    ctx.stroke();
    ctx.font = `bold ${Math.max(11, Math.round(r * 0.6))}px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('N', cx, cy - r - 4);
  }

  function drawSites(ctx: Ctx, a: PaperRect, k: MapKnowledge): void {
    for (const s of k.sites) {
      const p = worldToCanvas(a, size, s.x, s.y);
      const r = radiusToPx(a, size, s.radius);
      const seed = strSeed(String(s.id));
      const stage = siteDetail(s.radius);
      const tight = Math.min(1, 150 / Math.max(s.radius, 1));
      ctx.lineCap = 'round';
      ctx.strokeStyle = `rgba(110,40,25,${(0.18 + 0.3 * tight).toFixed(3)})`;
      for (let ring = 0; ring < 4; ring++) {
        const pts = wobblyRing(seed + ring * 977, p.x + wobble(seed, ring, 1) * r * 0.06, p.y + wobble(seed, ring, 2) * r * 0.06, r * (0.9 + ring * 0.05), 20, 0.1);
        ctx.lineWidth = 1 + ((ring + 1) % 3) * 0.6;
        ctx.beginPath();
        pts.forEach((q, i) => (i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y)));
        ctx.closePath();
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(160,60,35,0.07)';
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.fill();
      const name = SITE_PACKS.find((sp) => sp.id === s.id)?.name ?? String(s.id);
      ctx.fillStyle = '#6a2a18';
      ctx.textAlign = 'center';
      if (stage === 'unknown') {
        ctx.font = `bold ${Math.max(14, Math.min(34, r * 0.8))}px ${FONT}`;
        ctx.textBaseline = 'middle';
        ctx.fillText('?', p.x, p.y);
      } else if (stage === 'name') {
        ctx.font = `13px ${FONT}`;
        ctx.textBaseline = 'middle';
        ctx.fillText(`${name}?`, p.x, p.y);
      } else {
        // a small mark (a flag on a pole) and the name beneath
        ctx.strokeStyle = '#2a1a0e';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y + 8); ctx.lineTo(p.x, p.y - 8); ctx.lineTo(p.x + 9, p.y - 4); ctx.lineTo(p.x, p.y);
        ctx.stroke();
        ctx.font = `bold 14px ${FONT}`;
        ctx.textBaseline = 'top';
        ctx.fillText(name, p.x, p.y + Math.max(11, r * 0.5));
      }
      ctx.textBaseline = 'alphabetic';
    }
  }

  function drawArrow(ctx: Ctx, a: PaperRect, me: { x: number; y: number; yaw: number }): void {
    const p = worldToCanvas(a, size, me.x, me.y);
    const d = arrowDir(me.yaw);
    const px = -d.y;
    const py = d.x;
    const L = Math.max(11, a.s / 40);
    ctx.save();
    ctx.fillStyle = 'rgba(233,217,168,0.9)';
    ctx.beginPath();
    ctx.arc(p.x, p.y, L * 0.9, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.fillStyle = '#b3261e';
    ctx.lineWidth = 2;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(p.x + d.x * L, p.y + d.y * L);
    ctx.lineTo(p.x - d.x * L * 0.6 + px * L * 0.6, p.y - d.y * L * 0.6 + py * L * 0.6);
    ctx.lineTo(p.x - d.x * L * 0.2, p.y - d.y * L * 0.2);
    ctx.lineTo(p.x - d.x * L * 0.6 - px * L * 0.6, p.y - d.y * L * 0.6 - py * L * 0.6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  return {
    show,
    hide,
    isOpen: () => open,
    dispose() {
      hide();
      root?.remove();
      root = null;
      canvas = null;
      layer = null;
    },
  };
}
