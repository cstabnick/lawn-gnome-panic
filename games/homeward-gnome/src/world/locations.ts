// Named places of the slice map (world.md). [x, z] in metres.
import type { GnomeId, LocationId, PlaceId, SettlementId, Vec2 } from '../types';

export const PLACES: Record<PlaceId, Vec2> = {
  burnet: [-104, 66], nettle: [-102, 63], jobBoard: [-103, 70], ration: [-104, 75], pothouseRest: [-112, 63],
  pothouseDoor: [-108, 67], ditchCrossing: [-107, 52],
  plantain: [-71, -65], sodbrushCan: [-75, -70],
  sorrel: [25, 1], cress: [35, 9], pip: [31, 3], postBox: [27, 10], spillfordStall: [29, 8],
  comfreyCamp: [72, -3], d4Crate: [67, -7], campStall: [73, -8], comfreyTop: [93, -67], topShelter: [98, -73],
  zipTop: [90, -55], zipFoot: [55, -40],
  ford: [0, 0], narrows: [5, -45], spillHead: [5, -90], saddle: [85, -62], scree: [70, -25], stair: [82, -48],
  moleRidge: [-55, -40], puddles: [-85, -10], sprinkler: [-60, 10], soaksBank: [-25, 0],
};

export const SETTLEMENTS: Record<SettlementId, { name: string; at: Vec2; r: number; stall: PlaceId; rest: PlaceId | null }> = {
  pothouse: { name: 'Pothouse Post', at: [-110, 70], r: 16, stall: 'ration', rest: 'pothouseRest' },
  sodbrush: { name: "Sodbrush's Can", at: [-75, -70], r: 12, stall: 'plantain', rest: null },
  spillford: { name: 'Spillford', at: [30, 5], r: 18, stall: 'spillfordStall', rest: null },
  cobblestair: { name: 'Cobblestair', at: [82, -40], r: 45, stall: 'campStall', rest: null },
};

export const SPAWN: Record<LocationId, { at: Vec2; facing: number }> = {
  soaks: { at: [-106, 68], facing: Math.PI },        // at the Pothouse, facing north
  spillford: { at: [24, 4], facing: Math.PI / 2 },
  cobblestair: { at: [68, -6], facing: Math.PI },
};

/** Where each gnome stands by default (Comfrey moves to comfreyTop once d3 is delivered: rules/npcs.ts). */
export const NPC_HOME: Record<GnomeId, PlaceId> = {
  burnet: 'burnet', nettle: 'nettle', plantain: 'plantain', sorrel: 'sorrel', cress: 'cress', pip: 'pip', comfrey: 'comfreyCamp',
  yarrow: 'pothouseRest',
};
export const GNOME_NAMES: Record<GnomeId, string> = {
  burnet: 'Burnet Inkpot', nettle: 'Nettle Haybale', plantain: 'Plantain Sodbrush', sorrel: 'Sorrel Dipjug',
  cress: 'Cress Wadebucket', pip: 'Pip', comfrey: 'Comfrey Flintpail', yarrow: 'Foreman Yarrow Teacup',
};

export function zoneAt(x: number, _z: number): LocationId {
  return x < -20 ? 'soaks' : x < 60 ? 'spillford' : 'cobblestair';
}

export function settlementAt(x: number, z: number): SettlementId | null {
  for (const id of Object.keys(SETTLEMENTS) as SettlementId[]) {
    const s = SETTLEMENTS[id];
    if (Math.hypot(x - s.at[0], z - s.at[1]) <= s.r) return id;
  }
  return null;
}
