// Gnome Pop DOM HUD: stats, tower shop, build hint, selected-tower panel, wave controls and the end panel.
// Lives inside the shared #ui element as one root div (.gp-hud). Touch first: every button is >= 44 px.
import { TOWERS, TOWER_KINDS, WAVE_COUNT } from './config';
import type { TowerKind } from './config';
import type { Tower, World } from './sim/types';
import { sellValue, upgradeCost } from './sim/sim';
import { prefabIconElement } from '@lawn/prefabs';

export interface HudCallbacks {
  /** Shop button: start placing this kind (null = cancel placing). */
  selectBuild(kind: TowerKind | null): void;
  startWave(): void;
  toggleSpeed(): void;
  upgradeSelected(): void;
  sellSelected(): void;
  deselect(): void;
  restart(): void;
}

export interface HudView {
  world: World;
  /** Tower kind being placed, or null. */
  buildKind: TowerKind | null;
  /** Selected placed tower, or null. */
  selectedTowerId: number | null;
  /** 2x speed on. */
  fast: boolean;
}

export interface Hud {
  /** Called every frame; only touch the DOM when something shown has changed. */
  update(view: HudView): void;
  destroy(): void;
}

const STYLE_ID = 'gp-hud-style';

const CSS = `
.gp-hud {
  box-sizing: border-box; width: 100%; display: flex; flex-direction: column; gap: 10px;
  padding: 10px; color: #f3f0e0; font: 15px/1.3 system-ui, sans-serif;
}
.gp-hud [hidden] { display: none !important; }
.gp-hud .gp-panel { background: #24361b; border-radius: 12px; padding: 10px; }
.gp-hud button {
  font: inherit; font-size: 15px; color: #f3f0e0; background: #33502a; border: 0; border-radius: 10px;
  min-height: 44px; min-width: 44px; padding: 8px 12px; cursor: pointer;
  touch-action: manipulation; -webkit-tap-highlight-color: transparent;
}
.gp-hud button:disabled { opacity: .45; cursor: default; }
.gp-hud button.gp-active { outline: 3px solid #ffd54f; outline-offset: 1px; }
.gp-hud .gp-btn-primary { background: #ffd54f; color: #1d2b16; font-weight: 800; font-size: 18px; min-height: 52px; width: 100%; }
.gp-hud .gp-btn-danger { background: #7a3b2e; }
.gp-hud .gp-btn-quiet { background: #3e4f35; }

/* Stats */
.gp-hud .gp-stats { display: flex; flex-wrap: wrap; gap: 8px 14px; align-items: center; justify-content: space-between; }
.gp-hud .gp-stat { display: inline-flex; align-items: center; gap: 4px; font-size: 16px; font-weight: 700; }

/* Shop */
.gp-hud .gp-shop { display: grid; grid-template-columns: 1fr; gap: 6px; }
.gp-hud .gp-tower {
  display: flex; align-items: center; gap: 8px; text-align: left; padding: 6px 8px;
  border-radius: 10px; background: #33502a;
}
.gp-hud .gp-swatch { flex: 0 0 auto; width: 22px; height: 22px; border-radius: 50%; border: 2px solid #f3f0e0; }
.gp-hud .gp-tower-body { display: flex; flex-direction: column; min-width: 0; }
.gp-hud .gp-tower-name { font-weight: 700; }
.gp-hud .gp-tower-cost { color: #ffd54f; font-weight: 600; }
.gp-hud .gp-tower-blurb { font-size: 13px; color: #d8d3b8; }

/* Hint */
.gp-hud .gp-hint { display: flex; align-items: center; gap: 8px; background: #24361b; border-radius: 12px; padding: 8px 10px; }
.gp-hud .gp-hint-text { flex: 1 1 auto; }

/* Selected tower */
.gp-hud .gp-sel-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.gp-hud .gp-sel-name { font-size: 16px; font-weight: 800; }
.gp-hud .gp-sel-info { display: flex; gap: 14px; margin: 6px 0 8px; color: #d8d3b8; }
.gp-hud .gp-sel-actions { display: flex; flex-direction: column; gap: 6px; }
.gp-hud .gp-sel-actions button { width: 100%; }

/* Controls */
.gp-hud .gp-controls { display: flex; gap: 8px; align-items: stretch; }
.gp-hud .gp-controls .gp-btn-primary { flex: 1 1 auto; }
.gp-hud .gp-speed { flex: 0 0 auto; min-width: 96px; }

/* End panel: fixed overlay over the whole screen (no transform on any ancestor) */
.gp-hud .gp-end {
  position: fixed; inset: 0; z-index: 20; display: flex; align-items: center; justify-content: center;
  background: rgba(10, 16, 8, .72); padding: 16px; box-sizing: border-box;
}
.gp-hud .gp-end-card { background: #24361b; border-radius: 16px; padding: 20px; max-width: 420px; width: 100%; text-align: center; box-shadow: 0 8px 24px rgba(0,0,0,.4); }
.gp-hud .gp-end-title { margin: 0 0 8px; font-size: 20px; font-weight: 800; color: #ffd54f; }
.gp-hud .gp-end-line { margin: 0 0 16px; font-size: 16px; }

/* Portrait phone: shop in a 4-column grid, stats in one row, compact panels (the #ui strip scrolls if needed) */
@media (orientation: portrait) {
  .gp-hud { gap: 8px; padding: 8px; }
  .gp-hud .gp-stats { flex-wrap: nowrap; justify-content: space-around; gap: 6px; }
  .gp-hud .gp-stat { font-size: 15px; }
  .gp-hud .gp-shop { grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 6px; }
  .gp-hud .gp-tower { flex-direction: column; align-items: flex-start; gap: 4px; padding: 6px; min-width: 0; }
  .gp-hud .gp-tower-body { min-width: 0; }
  .gp-hud .gp-tower-name, .gp-hud .gp-tower-blurb { overflow-wrap: anywhere; }
  .gp-hud .gp-tower-name { font-size: 14px; }
  .gp-hud .gp-tower-blurb { font-size: 12px; }
  .gp-hud .gp-sel-actions { flex-direction: row; }
  .gp-hud .gp-sel-actions button { flex: 1 1 0; }
}

/* Landscape phone (short screen): wave controls first, 2-column shop without blurbs, so nothing needs scrolling */
@media (orientation: landscape) and (max-height: 520px) {
  .gp-hud { gap: 6px; padding: 6px; }
  .gp-hud .gp-controls { order: -1; }
  .gp-hud .gp-stats { order: -2; }
  .gp-hud .gp-shop { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 4px; }
  .gp-hud .gp-tower { padding: 4px 6px; gap: 6px; }
  .gp-hud .gp-tower-name { font-size: 13px; }
  .gp-hud .gp-tower-blurb { display: none; }
  .gp-hud .gp-btn-primary { min-height: 44px; font-size: 16px; }
  .gp-hud .gp-sel-actions { flex-direction: row; flex-wrap: wrap; }
  .gp-hud .gp-sel-actions button { flex: 1 1 0; }
}
`;

function ensureStyle(): void {
  if (document.getElementById(STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = CSS;
  document.head.appendChild(style);
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text !== undefined) node.textContent = text;
  return node;
}

function button(label: string, onClick: () => void, cls?: string): HTMLButtonElement {
  const b = el('button', cls, label);
  b.type = 'button';
  b.addEventListener('click', () => onClick());
  return b;
}

function hex(color: number): string {
  return '#' + color.toString(16).padStart(6, '0');
}

export function createHud(parent: HTMLElement, cb: HudCallbacks): Hud {
  ensureStyle();

  // Latest view, read by the click handlers built once below.
  let view: HudView | null = null;
  let lastKey = '';

  const root = el('div', 'gp-hud');

  // 1. Stats row.
  const stats = el('div', 'gp-stats');
  const acornStat = el('span', 'gp-stat');
  const acornIcon = prefabIconElement('acorn', '🌰', 20);
  const acornText = el('span');
  acornStat.append(acornIcon, acornText);
  const livesStat = el('span', 'gp-stat');
  const waveStat = el('span', 'gp-stat');
  stats.append(acornStat, livesStat, waveStat);

  // 2. Shop: one button per tower kind.
  const shop = el('div', 'gp-shop');
  const shopButtons: { kind: TowerKind; btn: HTMLButtonElement }[] = [];
  for (const kind of TOWER_KINDS) {
    const def = TOWERS[kind];
    const btn = el('button', 'gp-tower');
    btn.type = 'button';
    btn.dataset.kind = kind;
    btn.title = def.blurb;
    const swatch = el('span', 'gp-swatch');
    swatch.style.background = hex(def.color);
    const body = el('span', 'gp-tower-body');
    body.append(
      el('span', 'gp-tower-name', def.name),
      el('span', 'gp-tower-cost', `${def.cost} 🌰`),
      el('span', 'gp-tower-blurb', def.blurb),
    );
    btn.append(swatch, body);
    btn.addEventListener('click', () => {
      if (!view) return;
      cb.selectBuild(view.buildKind === kind ? null : kind);
    });
    shop.appendChild(btn);
    shopButtons.push({ kind, btn });
  }

  // 3. Placement hint.
  const hint = el('div', 'gp-hint gp-panel');
  const hintText = el('span', 'gp-hint-text');
  const hintCancel = button('Cancel', () => cb.selectBuild(null), 'gp-btn-quiet');
  hint.append(hintText, hintCancel);

  // 4. Selected tower panel.
  const selPanel = el('div', 'gp-panel');
  const selHead = el('div', 'gp-sel-head');
  const selName = el('span', 'gp-sel-name');
  const selClose = button('Close', () => cb.deselect(), 'gp-btn-quiet');
  selHead.append(selName, selClose);
  const selInfo = el('div', 'gp-sel-info');
  const selLevel = el('span');
  const selPops = el('span');
  selInfo.append(selLevel, selPops);
  const selActions = el('div', 'gp-sel-actions');
  const upgradeBtn = button('Upgrade', () => cb.upgradeSelected());
  const sellBtn = button('Sell', () => cb.sellSelected(), 'gp-btn-danger');
  selActions.append(upgradeBtn, sellBtn);
  selPanel.append(selHead, selInfo, selActions);

  // 5. Controls.
  const controls = el('div', 'gp-controls');
  const startBtn = button('Start wave', () => cb.startWave(), 'gp-btn-primary');
  const speedBtn = button('▶ 1x', () => cb.toggleSpeed(), 'gp-speed');
  controls.append(startBtn, speedBtn);

  // 6. End panel (fixed overlay, shown on won / lost).
  const end = el('div', 'gp-end');
  const endCard = el('div', 'gp-end-card');
  const endTitle = el('h2', 'gp-end-title');
  const endLine = el('p', 'gp-end-line');
  const restartBtn = button('Restart', () => cb.restart(), 'gp-btn-primary');
  endCard.append(endTitle, endLine, restartBtn);
  end.appendChild(endCard);

  root.append(stats, shop, hint, selPanel, controls, end);
  parent.appendChild(root);

  function render(v: HudView, sel: Tower | undefined): void {
    const w = v.world;
    const over = w.phase === 'won' || w.phase === 'lost';

    acornText.textContent = String(w.acorns);
    livesStat.textContent = `🌱 ${w.lives}`;
    waveStat.textContent = `Wave ${w.wave}/${WAVE_COUNT}`;

    for (const { kind, btn } of shopButtons) {
      btn.disabled = over || w.acorns < TOWERS[kind].cost;
      btn.classList.toggle('gp-active', v.buildKind === kind);
    }

    hint.hidden = over || v.buildKind === null;
    if (v.buildKind !== null) {
      hintText.textContent = `Tap the lawn to place ${TOWERS[v.buildKind].name}. Not on the path.`;
    }

    selPanel.hidden = !sel;
    if (sel) {
      const def = TOWERS[sel.kind];
      const cost = upgradeCost(sel);
      const next = cost === null ? undefined : def.levels[sel.level + 1];
      selName.textContent = def.name;
      selLevel.textContent = `Level ${sel.level + 1}/3`;
      selPops.textContent = `Pops ${sel.pops}`;
      if (cost === null) {
        upgradeBtn.textContent = 'Max level';
        upgradeBtn.disabled = true;
      } else {
        upgradeBtn.textContent = `${next?.label || 'Upgrade'} — ${cost} 🌰`;
        upgradeBtn.disabled = w.acorns < cost;
      }
      sellBtn.textContent = `Sell +${sellValue(sel)}`;
    }

    startBtn.textContent = `Start wave ${Math.min(w.wave + 1, WAVE_COUNT)}`;
    startBtn.disabled = w.phase !== 'build';
    speedBtn.textContent = v.fast ? '▶▶ 2x' : '▶ 1x';
    speedBtn.classList.toggle('gp-active', v.fast);

    end.hidden = !over;
    if (w.phase === 'won') {
      endTitle.textContent = 'The Seed Shed is safe!';
      endLine.textContent = `${w.pops} Drifters popped`;
    } else if (w.phase === 'lost') {
      endTitle.textContent = 'The Drifters took every Seed Packet.';
      endLine.textContent = `Reached wave ${w.wave}`;
    }
  }

  return {
    update(next: HudView): void {
      view = next;
      const w = next.world;
      const sel = next.selectedTowerId === null
        ? undefined
        : w.towers.find((t) => t.id === next.selectedTowerId);
      const key = [
        w.acorns, w.lives, w.wave, w.phase, w.pops,
        next.buildKind ?? '-',
        sel ? `${sel.id}:${sel.level}:${sel.pops}` : '-',
        next.fast ? 1 : 0,
      ].join('|');
      if (key === lastKey) return;
      lastKey = key;
      render(next, sel);
    },
    destroy(): void {
      root.remove();
      view = null;
    },
  };
}
