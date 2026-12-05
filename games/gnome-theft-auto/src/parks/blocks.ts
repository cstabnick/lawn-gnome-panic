// Turfton's park blocks (docs/roadmaps/gta-parks-and-fringe.md, lore: docs/lore/entries/apocrypha/turfton-parks.md).
// Pure data, no three.js: world.ts reads it to leave these blocks out of the garden layout, src/parks/ lays them out.
// Gnorwin Clayfoot Park (-30, 30) is not here: world.ts builds its fountain and tables already (PARK_CENTRE) and the
// parks module only adds to it. gnorwin-courts and gnorwin-skate are the two blocks joined to it (Founders' Green).

export type ParkId = 'gnorwin' | 'bandstand-green' | 'kilnside-rec' | 'mallard-mere' | 'clayfoot-rose' | 'pure-loam' | 'gnorwin-courts' | 'gnorwin-skate';

export interface ParkDef {
  id: ParkId;
  /** Shown on the map and the park's noticeboard. FX07 (D1): for the two Green blocks, the name before W03. */
  name: string;
  /** FX07 (D1): the name once world change W03 (#15, ch1-founders-boot) is on, when it differs ("Founders' Green"). */
  openName?: string;
  /** Block centre (a city block between two grid roads; the block is 60 x 60 between road centre lines). */
  x: number;
  z: number;
}

export const PARKS: readonly ParkDef[] = [
  { id: 'gnorwin', name: 'Gnorwin Clayfoot Park', x: -30, z: 30 },
  { id: 'bandstand-green', name: 'Bandstand Green', x: -30, z: -150 },
  { id: 'kilnside-rec', name: 'Kilnside Rec', x: -150, z: -30 },
  { id: 'mallard-mere', name: 'Mallard Mere', x: -30, z: 150 },
  { id: 'clayfoot-rose', name: 'Clayfoot Rose Garden', x: 150, z: 30 },
  { id: 'pure-loam', name: 'Pure-Loam Allotments', x: 150, z: 90 },
  // L92: the blocks west and south of Gnorwin join it as one park, Founders' Green (E01 2B). FX07 (D1): until #15 (W03)
  // they are the condemned blocks, a squat the regulars run (parks/greenOpen.ts).
  { id: 'gnorwin-courts', name: 'The condemned blocks', openName: "Founders' Green", x: -90, z: 30 },
  { id: 'gnorwin-skate', name: 'The condemned blocks', openName: "Founders' Green", x: -30, z: 90 },
];

/** True when the city block centred at (cx, cz) is one of the five newer parks (no garden layout there). */
export function isParkBlock(cx: number, cz: number): boolean {
  return PARKS.some((p) => p.id !== 'gnorwin' && p.x === cx && p.z === cz);
}

/** FX07 (D1): a park's name now (`open`: world change W03 is on). */
export function parkNameNow(p: ParkDef, open: boolean): string {
  return open && p.openName ? p.openName : p.name;
}
