// Faction names (E10). Deterministic from the slot and the founding tick; see docs/lore R-297 for the word lists.
const KIND = ['Clay', 'Mortar', 'Twig', 'Dewdrop', 'Kettle', 'Hearth', 'Pebble', 'Lantern', 'Thistle', 'Moss-Free', 'Brick', 'Pigeon'];
const BODY = ['Lot', 'Band', 'Commons', 'Muster', 'Company', 'Hearth', 'Watch', 'Table'];

function hash(a: number, b: number): number {
  let h = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 0x7f4a7c15, 0xc2b2ae35);
  h ^= h >>> 13;
  h = Math.imul(h, 0x27d4eb2d);
  h ^= h >>> 15;
  return h >>> 0;
}

/** "The Kettle Commons". Same slot and founded tick, same name. */
export function factionName(slot: number, founded: number): string {
  const h = hash(slot + 1, founded >>> 0);
  return `The ${KIND[h % KIND.length]} ${BODY[(h >>> 8) % BODY.length]}`;
}
