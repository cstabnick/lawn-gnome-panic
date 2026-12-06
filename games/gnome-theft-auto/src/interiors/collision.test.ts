// Interior collision coverage (CX1 epic 2): every registered interior is built in its local frame and every
// solid-looking thing in it (furniture, counters, machines, props) must stop a walker; the spawn and every spot
// must stay clear of colliders.
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import '../campus/interiors';
import '../campus/observatoryInterior';
import '../coast/pirateShip';
import '../country/manorInterior';
import '../golf/clubhouse';
import '../homes/interiors';
import './index';
import '../pardonlin/interiors';
import '../societies/flock/tent';
import '../societies/loamdeep/interior';
import '../societies/loamdeep/moleman';
import '../societies/underspan/workshop';
import '../unmown/station';
import '../workplaces/chef/kitchen';
import '../workplaces/comedy/club';
import '../workplaces/gnomazon/warehouse';
import { listInteriors } from './registry';
import { createKit } from './kit';
import { BoxIndex, collectSolids, coverageOf, describe as describeSolid, type Solid } from '../testing/collisionAudit';
import { COVERED_AT, allowedThrough } from '../testing/collisionAllow';
import { pushOutOfBoxes } from '../vehicle/collide';

/** Parts decided to be walk-through, per interior id: [regex on "<owner>/<path>/<id>", reason]. */
const EXEMPT: Record<string, [RegExp | ((s: Solid) => boolean), string][]> = {
  loamdeep: [[
    (s) => (Math.abs(s.cz - 18) < 0.3 && Math.abs(s.cx) < 30) || (Math.abs(s.cx) < 0.3 && s.cz > -14 && s.cz < 2),
    'the three Burrowfolk walkers pace the gallery and Mother Hall tunnel lines (folk.ts walker); they move, so no collider',
  ], [
    /dig-face/,
    'the dig faces are dug into the north wall and their dig spots stand at them (hallsEast.test keeps colliders 1 m from spots)',
  ]],
  'brassknock-manor': [[/window-curtains/, 'drawn-back curtains against the north wall behind the window stone, brushed past']],
};
/** Walk-through in every interior: [regex on "<owner>/<path>/<id>", reason]. */
const EXEMPT_ALL: [RegExp, string][] = [
  [/\/sign\//, 'a wall sign plane (kit.sign), flat on the wall; the low ones hang under the 1 m overhead line'],
];

describe('interiors: collision coverage (CX1)', () => {
  for (const p of listInteriors()) {
    const id = p.def.id;
    it(`${id}: every solid stops a walker; spawn and spots are clear`, () => {
      const { kit, build } = createKit(p);
      p.def.build(kit);
      const scene = new THREE.Scene();
      scene.add(kit.group);
      const idx = new BoxIndex(build.boxes);
      const { solids } = collectSolids(scene, [], { interior: id });
      const bad: string[] = [];
      for (const s of solids) {
        const cov = coverageOf(s, idx);
        if (cov >= COVERED_AT || allowedThrough(s, cov)) continue;
        // Standing on a piece of furniture (a lamp on a desk): its base is at that collider's top, the furniture stops the walker.
        if (s.y0 > 0.2 && build.boxes.some((b) => b.h >= s.y0 - 0.06 && s.cx >= b.minX && s.cx <= b.maxX && s.cz >= b.minZ && s.cz <= b.maxZ)) continue;
        const key = `${s.owner}/${s.path}/${s.id}`;
        if ([...EXEMPT_ALL, ...(EXEMPT[id] ?? [])].some(([m]) => (typeof m === 'function' ? m(s) : m.test(key)))) continue;
        bad.push(describeSolid(s, cov));
      }
      const trapped: string[] = [];
      // The spawn takes the player's body (0.4). A spot is a point the player walks up to (exits sit at the wall, counter
      // spots against the counter), so it only has to lie outside every box.
      const check = (name: string, x: number, z: number, r: number): void => {
        if (!pushOutOfBoxes(x, z, r, build.boxes, 0).hit) return;
        const b = build.boxes.find((q) => x > q.minX - r && x < q.maxX + r && z > q.minZ - r && z < q.maxZ + r);
        const inBox = b ? ` in box x ${b.minX.toFixed(2)}..${b.maxX.toFixed(2)} z ${b.minZ.toFixed(2)}..${b.maxZ.toFixed(2)} h ${b.h.toFixed(2)}` : '';
        trapped.push(`${name} (${x.toFixed(2)}, ${z.toFixed(2)})${inBox}`);
      };
      if (build.spawn) check('spawn', build.spawn.x, build.spawn.z, 0.4);
      // An NPC spot sits on the NPC's own body collider (kit.npc), so it is left out.
      for (const s of build.spots.filter((q) => !q.id.startsWith('npc-'))) check(`spot ${s.id}`, s.x, s.z, 0);
      expect({ uncovered: bad, trapped }).toEqual({ uncovered: [], trapped: [] });
    });
  }
});
