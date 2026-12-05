// E26: every street-race meet builds from its data: the scene gets children, the colliders go into world.boxes, and no
// collider swallows a person's spot.
import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { installFakeDom } from '../testing/fakeDom';
import type { Box, World } from '../types';
import { MEET_CAST } from './cast';
import { MEETS } from './meets';
import { buildMeet } from './meetScene';
import { MEET_IDS, type MeetSpot } from './types';

beforeAll(() => {
  installFakeDom();
});

const noop = () => undefined;
const deps = { toast: noop, unlock: noop, increment: noop };

const insideBox = (b: Box, x: number, z: number): boolean => x > b.minX && x < b.maxX && z > b.minZ && z < b.maxZ;

describe('street meet scenes', () => {
  for (const id of MEET_IDS) {
    describe(id, () => {
      const meet = MEETS[id];
      const cast = MEET_CAST[id];

      it('builds the scene, adds colliders and reports its blip', () => {
        const scene = new THREE.Scene();
        const world = { boxes: [] as Box[] } as unknown as World;
        const area = buildMeet(scene, world, meet, cast, deps);
        expect(scene.children.length).toBeGreaterThan(0);
        // A racing-only meet pushes no colliders: its props come and go with the race.
        if (meet.crowdOnlyWhenRacing) expect(world.boxes).toHaveLength(0);
        else expect(world.boxes.length).toBeGreaterThan(0);
        const blips = area.blips();
        expect(blips).toHaveLength(1);
        expect(blips[0]).toMatchObject({ x: meet.centre.x, z: meet.centre.z, label: meet.name });
      });

      it('keeps every collider clear of the people standing at the meet', () => {
        const scene = new THREE.Scene();
        const world = { boxes: [] as Box[] } as unknown as World;
        buildMeet(scene, world, meet, cast, deps);
        const spots: [string, MeetSpot][] = [
          ['organiser', meet.organiser], ['bookie', meet.bookie], ['flagger', meet.flagger],
          ...meet.residents.map((s, i): [string, MeetSpot] => [`resident ${i}`, s]),
          ...meet.crowd.map((s, i): [string, MeetSpot] => [`crowd ${i}`, s]),
        ];
        for (const b of world.boxes) {
          for (const [name, s] of spots) {
            expect(insideBox(b, s.x, s.z), `${id}: collider covers ${name} at (${s.x}, ${s.z})`).toBe(false);
          }
        }
      });

      it('gives the meet its own cheers naming its own flagger', () => {
        expect(cast.cheers?.length).toBeGreaterThanOrEqual(meet.crowd.length - 2);
        expect(cast.cheers?.join(' ')).toContain(cast.flagger.name.split(' ')[0].replace(/"/g, ''));
      });

      it('stands a racing-only crowd up only while racing', () => {
        const scene = new THREE.Scene();
        const world = { boxes: [] as Box[] } as unknown as World;
        const area = buildMeet(scene, world, meet, cast, deps);
        const n = scene.children.length;
        area.update(0.016, meet.centre.x, meet.centre.z, 0);
        area.setRacing(true);
        area.update(0.016, meet.centre.x, meet.centre.z, 0);
        const grew = scene.children.length > n;
        expect(grew).toBe(meet.crowdOnlyWhenRacing === true);
        area.setRacing(false);
        if (grew) expect(scene.children.slice(n).every((c) => !c.visible)).toBe(true);
        area.setRacing(true);
        if (grew) expect(scene.children.slice(n).some((c) => c.visible)).toBe(true);
      });

      it('shows only the kerb table of a racing-only meet until a race is offered', () => {
        if (!meet.crowdOnlyWhenRacing) return;
        const scene = new THREE.Scene();
        const world = { boxes: [] as Box[] } as unknown as World;
        const area = buildMeet(scene, world, meet, cast, deps);
        const visible = () => scene.children.filter((c) => c.visible).length;
        const props = scene.getObjectByName(`meet-racing-${id}`);
        expect(props, 'racing props group').toBeTruthy();
        expect(props?.children.length).toBeGreaterThan(0);
        if (meet.kerbTable) expect(scene.getObjectByName(`meet-kerb-${id}`)?.visible).toBe(true);
        expect(props?.visible).toBe(false);
        const before = visible();
        area.setRacing(true);
        area.update(0.016, meet.centre.x, meet.centre.z, 0);
        expect(props?.visible).toBe(true);
        expect(visible()).toBeGreaterThan(before);
        expect(scene.getObjectByName(`meet-kerb-${id}`)?.visible ?? true).toBe(true);
        area.setRacing(false);
        expect(props?.visible).toBe(false);
        expect(visible()).toBe(before);
      });

      it('updates without throwing by day and after dark', () => {
        const scene = new THREE.Scene();
        const world = { boxes: [] as Box[] } as unknown as World;
        const area = buildMeet(scene, world, meet, cast, deps);
        expect(() => {
          area.update(0.016, meet.centre.x, meet.centre.z, 0);
          area.update(3, meet.centre.x, meet.centre.z, 1);
        }).not.toThrow();
      });
    });
  }
});
