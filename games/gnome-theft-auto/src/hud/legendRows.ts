// Gnome Theft Auto HUD map legend: the legend rows and their icons. Moved verbatim from hud.ts.
import { Blip } from '../types';
import { drawPlaceIcon, LEGEND_GROUP_NAME, PLACE_GROUP, PLACE_STYLE, type LegendGroup, type PlaceKind } from '../map/mapIcons';
import { OUTLINE, PIN, TAU, TAXI_YELLOW, drawMarker } from './markers';

export interface LegendRow { text: string; group: LegendGroup; blip?: Blip; place?: PlaceKind; route?: string; dot?: string }
/** One legend row per place kind, in PLACE_STYLE's order. */
const PLACE_ROWS: LegendRow[] = (Object.keys(PLACE_STYLE) as PlaceKind[])
  .map((place) => ({ text: PLACE_STYLE[place].name, group: PLACE_GROUP[place], place }));
const LEGEND: LegendRow[] = [
  { text: 'Story mission', group: 'quests', blip: { x: 0, z: 0, color: PIN, kind: 'main' } },
  { text: 'Side quest (colour = who offers it)', group: 'quests', blip: { x: 0, z: 0, color: '#3ad1c4', kind: 'side' } },
  { text: 'Current objective', group: 'quests', blip: { x: 0, z: 0, color: '#ff7a00', kind: 'objective' } },
  { text: 'Turfton Taxi', group: 'quests', blip: { x: 0, z: 0, color: TAXI_YELLOW, kind: 'taxi' } },
  { text: 'Route to waypoint', group: 'quests', route: '#ffd23f' },
  ...PLACE_ROWS,
  { text: 'Parked vehicle', group: 'yours', dot: '#ffd23f' },
  { text: 'Other player', group: 'places', dot: '#7cf0ff' },
];
/** The legend's groups in the order it lists them (G9#14). */
const LEGEND_GROUPS: readonly LegendGroup[] = ['quests', 'services', 'shops', 'sport', 'yours', 'places'];

/** Legend rows grouped (G9#14): each non-empty group, in LEGEND_GROUPS order, with its rows in LEGEND order. */
export function groupLegendRows<R extends { group: LegendGroup }>(rows: readonly R[]): { group: LegendGroup; name: string; rows: R[] }[] {
  return LEGEND_GROUPS
    .map((group) => ({ group, name: LEGEND_GROUP_NAME[group], rows: rows.filter((r) => r.group === group) }))
    .filter((g) => g.rows.length > 0);
}

/** The legend rows that have something on the map right now: a place kind only when a blip of it exists, the route only when
 * one is set. Order is LEGEND's (quests, route, places, then the dots). */
export function legendRowsFor(blips: readonly Blip[], hasRoute: boolean): LegendRow[] {
  const kinds = new Set<string>();
  let players = false;
  let others = false;
  for (const b of blips) {
    if (b.kind) kinds.add(b.kind);
    else if (b.player) players = true;
    else others = true;
  }
  return LEGEND.filter((row) => {
    if (row.place) return kinds.has(row.place);
    if (row.blip) return kinds.has(row.blip.kind as string);
    if (row.route) return hasRoute;
    if (row.dot === '#7cf0ff') return players;
    return others;
  });
}

/** A legend row's icon, drawn on a 26 x 26 CSS px canvas. */
export function drawLegendIcon(c: HTMLCanvasElement, row: LegendRow): void {
  const dpr = Math.min(3, window.devicePixelRatio || 1);
  c.width = Math.round(26 * dpr);
  c.height = Math.round(26 * dpr);
  const g = c.getContext('2d');
  if (!g) return;
  g.scale(dpr, dpr);
  const ix = 13;
  const cy = 13;
  if (row.place) {
    drawPlaceIcon(g, ix, cy, 9, row.place);
  } else if (row.blip) {
    drawMarker(g, ix, cy, 7, 0, row.blip, true);
  } else if (row.route) {
    g.setLineDash([4, 3]);
    g.strokeStyle = row.route;
    g.lineWidth = 2.4;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(ix - 10, cy);
    g.lineTo(ix + 10, cy);
    g.stroke();
  } else if (row.dot) {
    g.beginPath();
    g.arc(ix, cy, 4, 0, TAU);
    g.fillStyle = row.dot;
    g.fill();
    g.strokeStyle = OUTLINE;
    g.lineWidth = 1;
    g.stroke();
  }
}
