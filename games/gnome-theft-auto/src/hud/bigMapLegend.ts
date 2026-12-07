// The big map's legend list (G9#14): the kinds in view, in groups, with All on / All off chips. Moved verbatim from hud.ts (epic 5).
import { el } from '../core/dom';
import { PLAYER_KEY, ROUTE_KEY, toggleHidden, VEHICLE_KEY } from '../map/mapLegend';
import { drawLegendIcon, groupLegendRows, type LegendRow } from './legendRows';
import type { BigMapState } from './bigMapState';

export interface LegendDeps {
  legendPanel: HTMLElement;
  /** Redraw the big map from its last frame. */
  redraw: () => void;
  /** The legend's own toggle (the Legend button and its close mark). */
  toggleLegend: () => void;
}

const rowKey = (row: LegendRow): string =>
  row.place ?? row.blip?.kind ?? (row.route ? ROUTE_KEY : row.dot === '#7cf0ff' ? PLAYER_KEY : VEHICLE_KEY);

// The legend list (G9#14): only the kinds in view, in groups; beside the map it takes two columns when one would run
// past the map's height. Rebuilt only when the set changes.
export function paintLegend(bm: BigMapState, d: LegendDeps, rows: LegendRow[]): void {
  const key = rows.map((r) => `${r.text}:${bm.hiddenKinds.has(rowKey(r)) ? 0 : 1}`).join('|');
  if (key === bm.legendKey) return;
  bm.legendKey = key;
  const groups = groupLegendRows(rows);
  const kids: HTMLElement[] = [];
  if (bm.hiddenKinds.size > 0) {
    const all = el('button', 'gta-chip allon', 'All on');
    all.type = 'button';
    all.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      e.preventDefault();
      bm.hiddenKinds = new Set();
      d.redraw();
    });
    kids.push(all);
  }
  // All off: hide every legend row, so one or two can be switched back on by tapping them.
  if (rows.some((r) => !bm.hiddenKinds.has(rowKey(r)))) {
    const none = el('button', 'gta-chip alloff', 'All off');
    none.type = 'button';
    none.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      e.preventDefault();
      bm.hiddenKinds = new Set(rows.map((r) => rowKey(r)));
      d.redraw();
    });
    kids.push(none);
  }
  for (const g of groups) {
    const box = el('div', 'gta-lgroup');
    box.append(el('div', 'gta-lhead', g.name));
    for (const row of g.rows) {
      const k = rowKey(row);
      const shown = !bm.hiddenKinds.has(k);
      const chip = el('button', `gta-chip${shown ? '' : ' off'}`);
      chip.type = 'button';
      chip.setAttribute('aria-pressed', String(shown));
      const c = el('canvas');
      drawLegendIcon(c, row);
      chip.append(c, el('span', undefined, row.text));
      chip.title = row.text;
      chip.addEventListener('pointerdown', (e) => {
        e.stopPropagation();
        e.preventDefault();
        bm.hiddenKinds = toggleHidden(bm.hiddenKinds, k);
        d.redraw();
      });
      box.append(chip);
    }
    kids.push(box);
  }
  const closeMark = el('button', 'gta-legendclose', '✕');
  closeMark.type = 'button';
  closeMark.setAttribute('aria-label', 'Close legend');
  closeMark.addEventListener('pointerdown', (e) => { e.stopPropagation(); e.preventDefault(); d.toggleLegend(); });
  d.legendPanel.replaceChildren(closeMark, ...kids);
  if (bm.legendSpot === 'side') {
    // A chip is about 44 px tall and a heading about 20: two columns when one would not fit, if there is room for them.
    const tall = rows.length * 48 + groups.length * 26;
    const cols = tall > bm.bigH && bm.legendRoomSide >= 460 ? 2 : 1;
    d.legendPanel.style.columnCount = String(cols);
    d.legendPanel.style.columnGap = '10px';
    d.legendPanel.style.width = `${Math.min(cols * 250, Math.max(210, bm.legendRoomSide))}px`;
  } else {
    d.legendPanel.style.columnCount = '';
  }
}
