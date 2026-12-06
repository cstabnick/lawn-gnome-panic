// CX1 walk probe: the real player body (player.ts updateFoot, collide.ts) walks at covered solid things from four sides
// and must stop before it reaches the part of them a collider covers; a ride-on mower's capsule (collide.ts sweepCapsuleBoxes, as vehicles.ts uses it)
// is driven at some of them too. Things are picked from every region and owner (the first few of each), so a builder
// whose colliders are offset or too small shows up here even when the coverage test passes.
//
//   WALK_ALL=1 npx vitest run src/collisionWalk.test.ts       every covered thing (slow)
//   WALK_REPORT=/some/path.txt ...                             write each failure to a file
import './questSim/globals';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@lawn/prefabs', async (orig) => (await import('./testing/auditWorld')).wrapPrefabs(await orig()));
vi.mock('./engine/cull', async (orig) => (await import('./testing/auditWorld')).wrapCull(await orig()));

const NODE_FS = 'node:fs';
type Fs = { writeFileSync(p: string, text: string): void };
const ENV = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env ?? {};
/** Things per owner (static batch or scene group) walked at, unless WALK_ALL. */
const PER_OWNER = 6;
const DT = 1 / 30;

describe('collision walk probe', () => {
  it('a walking gnome and a mower stop at covered things', async () => {
    const THREE = await import('three');
    const { buildAuditWorld } = await import('./testing/auditWorld');
    const { collectSolids, coverageOf, BoxIndex, describe: line } = await import('./testing/collisionAudit');
    const { COVERED_AT } = await import('./testing/collisionAllow');
    const { createPlayer } = await import('./player');
    const { pushOutOfBoxes, sweepCapsuleBoxes, vehicleCapsule } = await import('./vehicle/collide');
    const { PLAYER, VEHICLES } = await import('./config');
    const { groundAt } = await import('./terrain/terrain');
    const { scene, world, batches } = await buildAuditWorld();
    const { solids } = collectSolids(scene, batches);
    const idx = new BoxIndex(world.boxes);

    // Covered things, a few per owner (all with WALK_ALL), skipping interiors.
    const perOwner = new Map<string, number>();
    const picked = solids.filter((s) => {
      if (s.region === 'interiors' || coverageOf(s, idx) < COVERED_AT) return false;
      if (ENV.WALK_ALL === '1') return true;
      const n = perOwner.get(s.owner) ?? 0;
      perOwner.set(s.owner, n + 1);
      return n < PER_OWNER;
    });

    const player = createPlayer(new THREE.Scene(), { hat: 0xd8342c, shirt: 0x3a6ea5, pants: 0x2c3e50, skin: 0xf1c27d, boots: 0x222222, beard: 0xeeeeee, hair: null, freckles: false, dress: false, glasses: false, bowlCut: null });
    const input = { moveX: 0, moveY: 1, lift: 0, jump: false, fire: false, aim: false, interact: false, horn: false, pad: false } as unknown as Parameters<typeof player.updateFoot>[0];
    const mower = vehicleCapsule(VEHICLES['ride-on']);
    const minDist = (x: number, z: number, pts: readonly [number, number][]): number => {
      let m = Infinity;
      for (const [px, pz] of pts) m = Math.min(m, Math.hypot(px - x, pz - z));
      return m;
    };

    const fails: string[] = [];
    let walks = 0, drives = 0;
    for (const s of picked) {
      const half = Math.hypot(s.w, s.d) / 2;
      // Only the covered part of its footprint must be unreachable (gaps are the coverage test's business: an open tent
      // door, a tree's low skirt). A body stopped by a collider stays >= 0.4 - SOLID.reach = 0.15 m from these points
      // (less for a frame in an inside corner, see below).
      const minH = Math.max(s.floor, s.y0) + 0.35;
      const covered = s.samples.filter(([x, z]) => idx.blocks(x, z, minH));
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        // Start outside the thing on this side, on a free spot (not inside some other collider).
        const start = half + PLAYER.radius + 1.2;
        const x0 = s.cx - dx * start, z0 = s.cz - dz * start;
        if (pushOutOfBoxes(x0, z0, PLAYER.radius, world.boxes, s.floor + 0.35).hit) continue;
        player.respawn(x0, z0, Math.atan2(dx, dz));
        player.y = s.floor; player.vy = 0; player.grounded = true;
        const steps = Math.ceil((start + half + 1) / PLAYER.walkSpeed / DT);
        let closest = Infinity;
        for (let i = 0; i < steps; i++) {
          player.updateFoot(input, Math.atan2(dx, dz), DT, world);
          // Stepped up onto it (a low heap on a slope), or climbed a mound it is built into: not walking through it.
          if (player.y > groundAt(player.x, player.z, player.y) + 0.15 || player.y > s.floor + 0.6) break;
          closest = Math.min(closest, minDist(player.x, player.z, covered));
        }
        walks++;
        // A body squeezed into an inside corner between two colliders can sit up to ~0.15 m into one of them for a
        // frame (player.ts pushes out once per frame); walking THROUGH puts it on top of the sample (< 0.05 m).
        if (closest < 0.05) fails.push(`walk from ${dx},${dz}: reached ${closest.toFixed(2)} m from its footprint: ${line(s)} (${s.region}/${s.owner})`);

        // The mower, on the first two sides only (it is wide: many starts are blocked).
        if (dz !== 0) continue;
        const vStart = half + mower.r + mower.off + 1.5;
        const vx0 = s.cx - dx * vStart, vz0 = s.cz;
        const yaw = Math.atan2(dx, dz);
        if (sweepCapsuleBoxes(vx0, vz0, vx0, vz0, yaw, mower, world.boxes, s.floor + 0.35).hit) continue;
        let px = vx0, pz = vz0, vClosest = Infinity;
        const speed = 8;
        for (let i = 0; i < Math.ceil((vStart + half + 1) / speed / DT); i++) {
          const p = sweepCapsuleBoxes(px, pz, px + dx * speed * DT, pz + dz * speed * DT, yaw, mower, world.boxes, s.floor + 0.35);
          px = p.x; pz = p.z;
          vClosest = Math.min(vClosest, minDist(px, pz, covered));
        }
        drives++;
        if (vClosest < 0.05) fails.push(`drive from ${dx},${dz}: reached ${vClosest.toFixed(2)} m from its footprint: ${line(s)} (${s.region}/${s.owner})`);
      }
    }
    if (ENV.WALK_REPORT) {
      const fs = (await import(/* @vite-ignore */ NODE_FS)) as Fs;
      fs.writeFileSync(ENV.WALK_REPORT, `picked ${picked.length}, walks ${walks}, drives ${drives}, fails ${fails.length}\n${fails.join('\n')}\n`);
    }
    expect(walks).toBeGreaterThan(picked.length); // most things were reachable from at least one side
    expect(fails, fails.slice(0, 60).join('\n')).toEqual([]);
  }, 900_000);
});
