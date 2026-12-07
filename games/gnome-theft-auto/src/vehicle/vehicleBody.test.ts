// W5-3 vehicle body shapes: every ground kind has a small cached set of boxes, and the rider's space (every seat, every
// door and exit spot, the way from the door to the seat) is free of them. Audit: docs/roadmaps/gta-world-fill/wave5/w5-3/audit.md.
// Run: npx vitest run src/vehicle/vehicleBody.test.ts
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { buildPrefab } from '@lawn/prefabs';
import { collideBoxes, DEFAULT_SKIN, skinned, type Box, type Sphere } from '@lawn/procedural';
import { MOUNT, VEHICLES } from '../config';
import { exitLocal, isClosed } from './seats';
import { allSeats, BODY_BOX_MAX, bodyBoxes, buildBoxes, groundKinds, hasBody } from './vehicleBody';
import type { VehicleKind } from '../types';

const GROUND = groundKinds();
const ALL = Object.keys(VEHICLES) as VehicleKind[];

/** The gnome's seated proxy above its seat point: hips and chest (the head too when nothing is overhead). */
function seated(p: readonly number[], head: boolean): Sphere[] {
  const s: Sphere[] = [{ c: [p[0], p[1] + 0.3, p[2]], r: 0.16 }, { c: [p[0], p[1] + 0.55, p[2]], r: 0.18 }];
  if (head) s.push({ c: [p[0], p[1] + 0.85, p[2]], r: 0.17 });
  return s;
}
const free = (spheres: Sphere[], boxes: readonly Box[]): boolean => collideBoxes(spheres.map((s) => skinned(s, DEFAULT_SKIN)), boxes).length === 0;
/** A point is free when it is not inside any box grown by the skin. */
const pointFree = (p: readonly number[], boxes: readonly Box[]): boolean => boxes.every((b) => ![0, 1, 2].every((k) => p[k] > b.min[k] - DEFAULT_SKIN && p[k] < b.max[k] + DEFAULT_SKIN));

describe('W5-3 vehicle body boxes', () => {
  it('there are ground kinds, and flyers, boats and standing riders have no body', () => {
    expect(GROUND.length).toBeGreaterThanOrEqual(25);
    for (const k of ALL) if (!hasBody(VEHICLES[k])) expect(bodyBoxes(VEHICLES[k]), k).toHaveLength(0);
    expect(hasBody(VEHICLES['hedge-hopper'])).toBe(false);
    expect(hasBody(VEHICLES['skateboard'])).toBe(false);
  });

  for (const kind of GROUND) {
    const spec = VEHICLES[kind];
    const boxes = bodyBoxes(spec);

    describe(kind, () => {
      it('has 1 to 8 well-formed boxes, built once (the same array on a second call)', () => {
        expect(boxes.length).toBeGreaterThanOrEqual(1);
        expect(boxes.length).toBeLessThanOrEqual(BODY_BOX_MAX);
        for (const b of boxes) for (let k = 0; k < 3; k++) {
          expect(Number.isFinite(b.min[k]) && Number.isFinite(b.max[k])).toBe(true);
          expect(b.max[k]).toBeGreaterThan(b.min[k]);
        }
        expect(bodyBoxes(spec)).toBe(boxes);
      });

      it('is deterministic: a fresh build gives the same boxes', () => {
        expect(buildBoxes(spec)).toEqual(boxes);
      });

      it('lies inside the prefab bounds', () => {
        const root = buildPrefab(spec.prefab, { scale: spec.scale });
        root.updateMatrixWorld(true);
        const bb = new THREE.Box3().setFromObject(root);
        for (const b of boxes) {
          for (let k = 0; k < 3; k++) {
            expect(b.min[k]).toBeGreaterThanOrEqual(bb.min.getComponent(k) - 0.01);
            expect(b.max[k]).toBeLessThanOrEqual(bb.max.getComponent(k) + 0.1);
          }
        }
      });

      it('keeps every seat free: no box holds the seat point, and the seated proxy touches none', () => {
        const closed = isClosed(spec) || spec.openTop === false;
        for (const seat of allSeats(spec)) {
          for (const b of boxes) {
            const inside = [0, 1, 2].every((k) => seat[k] > b.min[k] && seat[k] < b.max[k]);
            expect(inside, `${kind} seat ${seat} inside ${JSON.stringify(b)}`).toBe(false);
          }
          expect(pointFree(seat, boxes), `${kind} seat ${seat} within skin of a box`).toBe(true);
          expect(free(seated(seat, !closed), boxes), `${kind} seated proxy at ${seat}`).toBe(true);
        }
      });

      it('keeps every exit spot and door spot free at the ground and at hip height', () => {
        const spots: [number, number][] = [];
        for (let s = 0; s < allSeats(spec).length; s++) { const e = exitLocal(spec, s); spots.push([e.x, e.z]); }
        for (const d of spec.doors ?? []) spots.push([(d.side === 'left' ? 1 : -1) * (Math.abs(d.at[0]) + MOUNT.standOff), d.at[2]]);
        for (const [x, z] of spots) for (const y of [0.05, 0.3]) expect(pointFree([x, y, z], boxes), `${kind} spot ${x},${y},${z}`).toBe(true);
      });

      if (spec.doors?.length) {
        it('leaves a way from each door spot to the seat at hip height', () => {
          const seat = allSeats(spec)[0];
          for (const d of spec.doors ?? []) {
            const sign = d.side === 'left' ? 1 : -1;
            const standX = sign * (Math.abs(d.at[0]) + MOUNT.standOff);
            for (let t = 0; t <= 1; t += 0.1) {
              const x = standX + (seat[0] - standX) * t;
              expect(free([{ c: [x, seat[1] + 0.3, d.at[2]], r: 0.16 }], boxes), `${kind} door ${d.side} x=${x.toFixed(2)}`).toBe(true);
            }
          }
        });
      }
    });
  }
});
