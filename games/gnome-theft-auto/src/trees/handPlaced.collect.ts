// Test helper (W4-21): every hand-placed tree of the three areas, as built (id, position, scale, height in metres).
import { planGroundTrees } from '../campus/grounds';
import { quadItems } from '../campus/quad';
import { planWestCountry } from '../country/westCountry';
import { pardonlinPlans } from '../pardonlin/plans';
import { HAND_TREE_IDS, treeUnitHeight } from './handPlaced';
import type { HandTreeArea } from './heights';

export interface HandTree { area: HandTreeArea; id: string; x: number; z: number; scale: number; height: number }

const tree = (area: HandTreeArea, id: string, x: number, z: number, scale: number | undefined): HandTree =>
  ({ area, id, x, z, scale: scale ?? 1, height: treeUnitHeight(id) * (scale ?? 1) });

export function collectHandTrees(): HandTree[] {
  const out: HandTree[] = [];
  for (const p of planGroundTrees()) out.push(tree('campus', p.prefab, p.x, p.z, p.scale));
  for (const i of quadItems()) if (i.kind === 'tree') out.push(tree('campus', i.piece.prefab, i.piece.x, i.piece.z, i.piece.scale));
  for (const plan of pardonlinPlans()) for (const p of plan.props) if (HAND_TREE_IDS.has(p.id)) out.push(tree('pardonlin', p.id, p.x, p.z, p.scale));
  for (const p of planWestCountry()) if (HAND_TREE_IDS.has(p.id)) out.push(tree('west-country', p.id, p.x, p.z, p.scale));
  return out;
}

export const pct = (xs: number[], q: number): number => {
  const s = [...xs].sort((m, n) => m - n);
  return s[Math.min(s.length - 1, Math.floor(q * s.length))]!;
};
