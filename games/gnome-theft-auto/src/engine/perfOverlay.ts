import { Z } from '../ui/layers';
// The ?perf overlay: frame rate, CPU and GPU time, render counts, the slowest systems. Mounted by perf.ts into the
// shared #ui element as its own #gta-perf container. Tap its header to fold it down to the first line.
//
// Touch: the game's window listeners (input.ts) start the move stick and camera look on any pointerdown, so the overlay
// stops pointerdown propagation and works from pointerup instead (a tap is a pointerup that did not move far from its
// pointerdown). Buttons inside the overlay use the same pattern, not `click`, which a touch move can suppress.
import { formatGpu, type LiveStats } from '@lawn/profiler';

export interface PerfOverlay {
  destroy(): void;
}

const PARENT_ROWS = 6;
const CHILD_ROWS = 12;
const CHILD_PER_PARENT = 4;
const REFRESH_MS = 500;
const TAP_SLOP_PX = 10;
const COPY_FEEDBACK_MS = 2000;

function fmtTris(t: number): string {
  return t < 1e6 ? `${Math.round(t / 1000)} k` : `${(t / 1e6).toFixed(2)} M`;
}

function fpsColour(fps: number): string {
  if (fps >= 50) return '#7CFC7C';
  if (fps >= 30) return '#FFE066';
  return '#FF7A7A';
}

// local on purpose: takes a style object and applies it, not a class name and text.
function el<K extends keyof HTMLElementTagNameMap>(tag: K, style: Partial<CSSStyleDeclaration>): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  Object.assign(node.style, style);
  return node;
}

/** Mounts the ?perf overlay in `ui`. `read` gives the live stats (null until the first second); `extra` adds lines
 *  such as the quality tier or region (label -> value). Refreshes twice a second, not every frame. `onCopy` (optional)
 *  adds a Copy button; it resolves true when the report reached the clipboard. */
export function mountPerfOverlay(
  ui: HTMLElement,
  read: () => LiveStats | null,
  extra?: () => Record<string, string | number>,
  statusLine?: () => string | null,
  onCopy?: () => Promise<boolean>,
): PerfOverlay {
  const box = el('div', {
    position: 'fixed',
    top: 'calc(env(safe-area-inset-top, 0px) + 116px)',
    left: 'calc(env(safe-area-inset-left, 0px) + 8px)',
    zIndex: String(Z.panels),
    fontFamily: 'ui-monospace, Menlo, Consolas, monospace',
    fontSize: '11px',
    lineHeight: '1.4',
    color: '#F2F2F2',
    background: 'rgba(0,0,0,0.6)',
    borderRadius: '6px',
    padding: '6px 8px',
    maxWidth: 'min(260px, 70vw)',
    maxHeight: 'calc(100dvh - 140px)',
    overflowY: 'auto',
    touchAction: 'pan-y',
    boxSizing: 'border-box',
    minHeight: '44px',
    pointerEvents: 'auto',
    cursor: 'pointer',
    fontVariantNumeric: 'tabular-nums',
  });
  box.id = 'gta-perf';

  const head = el('div', { fontWeight: '700' });
  const body = el('div', {});
  const cpuLine = el('div', { overflowWrap: 'anywhere' });
  const drawLine = el('div', {});
  const geoLine = el('div', {});
  const profLine = el('div', { color: '#7FD3FF', display: 'none', overflowWrap: 'anywhere' });
  const extraBox = el('div', {});
  const systemBox = el('div', { marginTop: '4px' });

  // Copy button: a 44 px tap target, shown only when the host gives an onCopy.
  const copyRow = el('div', { marginTop: '4px', display: onCopy ? 'block' : 'none' });
  const copyBtn = el('button', {
    minWidth: '44px',
    minHeight: '44px',
    padding: '0 12px',
    font: 'inherit',
    color: '#F2F2F2',
    background: 'rgba(255,255,255,0.15)',
    border: 'none',
    borderRadius: '4px',
    cursor: 'pointer',
    touchAction: 'manipulation',
  });
  copyBtn.type = 'button';
  copyBtn.textContent = 'Copy';
  copyRow.append(copyBtn);
  body.append(cpuLine, drawLine, geoLine, profLine, extraBox, systemBox, copyRow);

  // Extra rows are created on demand and reused after that.
  const extraRows: HTMLDivElement[] = [];

  // Fixed pools, created once and reused: parent rows (name, ms, bar) and child rows (a part after '/', ms, bar).
  // A child row lives inside its parent row's child box while it is assigned to that parent.
  interface Bar { row: HTMLDivElement; name: HTMLSpanElement; ms: HTMLSpanElement; fill: HTMLDivElement }
  function makeBar(indent: boolean, fillColour: string): Bar {
    const row = el('div', indent
      ? { display: 'none', marginTop: '1px', paddingLeft: '10px', fontSize: '10px' }
      : { display: 'none', marginTop: '2px' });
    const top = el('div', { display: 'flex', justifyContent: 'space-between', gap: '8px' });
    const name = el('span', { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' });
    const ms = el('span', {});
    top.append(name, ms);
    const track = el('div', {
      height: '3px',
      background: 'rgba(255,255,255,0.15)',
      borderRadius: '2px',
      overflow: 'hidden',
    });
    const fill = el('div', { height: '100%', width: '0%', background: fillColour });
    track.append(fill);
    row.append(top, track);
    return { row, name, ms, fill };
  }

  const parents = Array.from({ length: PARENT_ROWS }, () => {
    const bar = makeBar(false, '#7FD3FF');
    const childBox = el('div', {});
    bar.row.append(childBox);
    systemBox.append(bar.row);
    return { bar, childBox };
  });
  const children: Bar[] = Array.from({ length: CHILD_ROWS }, () => makeBar(true, '#FFB86B'));

  // Scratch arrays for one refresh, reused so refresh does not allocate for the system rows.
  const parentNames: string[] = new Array(PARENT_ROWS).fill('');
  const parentMs: number[] = new Array(PARENT_ROWS).fill(0);

  box.append(head, body);
  ui.append(box);

  let compact = false;
  let stopped = false;
  let copyTimer = 0;

  // Tap detection on the header box. Pointerdown is stopped here so the game's window listeners never start a stick
  // or camera drag from the overlay. A tap is a pointerup on the box for the same pointer, moved at most TAP_SLOP_PX.
  let downId = -1;
  let downX = 0;
  let downY = 0;
  const onDown = (e: PointerEvent): void => {
    e.stopPropagation();
    downId = e.pointerId;
    downX = e.clientX;
    downY = e.clientY;
  };
  const onUp = (e: PointerEvent): void => {
    e.stopPropagation();
    if (e.pointerId !== downId) return;
    downId = -1;
    if (Math.abs(e.clientX - downX) > TAP_SLOP_PX || Math.abs(e.clientY - downY) > TAP_SLOP_PX) return;
    compact = !compact;
    body.style.display = compact ? 'none' : 'block';
    refresh();
  };
  const onCancel = (): void => { downId = -1; };
  box.addEventListener('pointerdown', onDown);
  box.addEventListener('pointerup', onUp);
  box.addEventListener('pointercancel', onCancel);

  // Buttons stop their own pointerdown and pointerup, so the header tap logic never sees them.
  const onCopyDown = (e: PointerEvent): void => { e.stopPropagation(); };
  const onCopyUp = (e: PointerEvent): void => {
    e.stopPropagation();
    if (!onCopy) return;
    void runCopy(onCopy);
  };
  async function runCopy(copy: () => Promise<boolean>): Promise<void> {
    let ok = false;
    try {
      ok = await copy();
    } catch {
      ok = false;
    }
    if (stopped) return;
    copyBtn.textContent = ok ? 'copied' : 'copy failed';
    window.clearTimeout(copyTimer);
    copyTimer = window.setTimeout(() => { copyBtn.textContent = 'Copy'; }, COPY_FEEDBACK_MS);
  }
  copyBtn.addEventListener('pointerdown', onCopyDown);
  copyBtn.addEventListener('pointerup', onCopyUp);

  function refresh(): void {
    if (stopped) return;
    const s = read();
    if (!s) {
      head.textContent = 'perf: measuring...';
      head.style.color = '#F2F2F2';
      return;
    }

    head.textContent = `FPS ${Math.round(s.fps)} · ${s.frameMs.toFixed(1)} ms (p95 ${s.p95Ms.toFixed(1)})`;
    head.style.color = fpsColour(s.fps);
    if (compact) return;

    const r = s.render;
    cpuLine.textContent =
      `CPU ${s.cpuMs.toFixed(1)} ms` + (r && r.gpuMs > 0 ? ` · GPU ${r.gpuMs.toFixed(1)} ms` : '');

    drawLine.style.display = r ? 'block' : 'none';
    geoLine.style.display = r ? 'block' : 'none';
    if (r) {
      drawLine.textContent = `Draws ${Math.round(r.drawCalls)} · Tris ${fmtTris(r.triangles)}`;
      const dpr = Math.round(r.pixelRatio * 100) / 100;
      geoLine.textContent = `Geo ${r.geometries} · Tex ${r.textures} · Prog ${r.programs} · DPR ${dpr}`;
    }

    const pText = statusLine?.() ?? null;
    profLine.style.display = pText ? 'block' : 'none';
    if (pText) profLine.textContent = pText;

    const extras = extra ? Object.entries(extra()) : [];
    for (let i = 0; i < extras.length; i++) {
      let node = extraRows[i];
      if (!node) {
        node = el('div', {});
        extraRows.push(node);
        extraBox.append(node);
      }
      node.style.display = 'block';
      node.textContent = `${extras[i][0]} ${extras[i][1]}`;
    }
    for (let i = extras.length; i < extraRows.length; i++) extraRows[i].style.display = 'none';

    // Top-level systems (no '/'), slowest first, up to PARENT_ROWS. The bar is the share of the slowest of them.
    let parentCount = 0;
    let max = 0;
    for (const [name, ms] of s.systems) {
      if (parentCount >= PARENT_ROWS) break;
      if (name.indexOf('/') >= 0) continue;
      parentNames[parentCount] = name;
      parentMs[parentCount] = ms;
      if (ms > max) max = ms;
      parentCount++;
    }

    // Children ('parent/child'), slowest first, up to CHILD_PER_PARENT under each parent, from the fixed child pool.
    let childUsed = 0;
    for (let i = 0; i < PARENT_ROWS; i++) {
      const p = parents[i];
      if (i >= parentCount) {
        p.bar.row.style.display = 'none';
        continue;
      }
      const pName = parentNames[i];
      const pMs = parentMs[i];
      p.bar.row.style.display = 'block';
      p.bar.name.textContent = pName;
      p.bar.ms.textContent = pMs.toFixed(1);
      p.bar.fill.style.width = max > 0 ? `${Math.min(100, (pMs / max) * 100)}%` : '0%';

      let shown = 0;
      for (const [name, ms] of s.systems) {
        if (shown >= CHILD_PER_PARENT || childUsed >= CHILD_ROWS) break;
        const slash = name.indexOf('/');
        if (slash < 0 || name.slice(0, slash) !== pName) continue;
        const child = children[childUsed++];
        if (child.row.parentNode !== p.childBox) p.childBox.append(child.row);
        child.row.style.display = 'block';
        child.name.textContent = name.slice(slash + 1);
        child.ms.textContent = ms.toFixed(1);
        child.fill.style.width = pMs > 0 ? `${Math.min(100, (ms / pMs) * 100)}%` : '0%';
        shown++;
      }
    }
    for (let k = childUsed; k < CHILD_ROWS; k++) children[k].row.style.display = 'none';
  }

  refresh();
  const timer = setInterval(refresh, REFRESH_MS);

  return {
    destroy(): void {
      stopped = true;
      clearInterval(timer);
      window.clearTimeout(copyTimer);
      box.removeEventListener('pointerdown', onDown);
      box.removeEventListener('pointerup', onUp);
      box.removeEventListener('pointercancel', onCancel);
      copyBtn.removeEventListener('pointerdown', onCopyDown);
      copyBtn.removeEventListener('pointerup', onCopyUp);
      box.remove();
    },
  };
}
