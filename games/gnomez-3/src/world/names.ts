// Settlement names (world revamp 2): every settlement node has one name for the life of the world, a pure function of
// (world seed, node id, kind). It never depends on the kernel window, faction slots or load order, so a town is called
// the same thing every time it streams in. Words: docs/lore/rulings.md R-300.
import { stablePick } from './stablePick';
import type { MacroWorld, SettlementKind } from './types';

const FIRST = [
  'Thimble', 'Kettle', 'Peg', 'Button', 'Ladle', 'Cobble', 'Wick', 'Crock', 'Pipkin', 'Trug', 'Dibber', 'Tallow', 'Bucket',
  'Twine', 'Sorrel', 'Mallow', 'Bramble', 'Nettle', 'Spindle', 'Hob', 'Clay', 'Brick', 'Pebble', 'Thistle', 'Lantern',
  'Teasel', 'Burdock', 'Mortar', 'Pigeon', 'Saucer',
].map((id) => ({ id }));
const SUFFIX = [
  'cross', 'wick', 'ford', 'bury', 'stead', 'hollow', 'well', 'by', 'thorpe', 'field', 'ley', 'combe', 'worth', 'ham', 'den',
].map((id) => ({ id }));
const SALT = 0x7a3e5;

/**
 * The settlement's name: "Kettleford" (hamlet, town), "Great Thimblebury" (city), "Cobble Garrison" (military),
 * "Crock Works" (industrial). Same (seed, nodeId, kind), same name.
 */
export function settlementName(seed: number, nodeId: number, kind: SettlementKind): string {
  const first = stablePick(seed ^ SALT, nodeId * 2, FIRST)!.id;
  if (kind === 'military') return `${first} Garrison`;
  if (kind === 'industrial') return `${first} Works`;
  const word = first + stablePick(seed ^ SALT, nodeId * 2 + 1, SUFFIX)!.id;
  return kind === 'city' ? `Great ${word}` : word;
}

/** Name of node `nodeId` of world `w` ('' when there is no such node). */
export function nodeName(w: MacroWorld, nodeId: number): string {
  const n = w.nodes[nodeId];
  return n ? settlementName(w.spec.seed, n.id, n.kind) : '';
}
