// FX14 B10: the Dirt Bowl's ruts, mud and lip lines, the clods, and the Impound's taped rides before / after m42.
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { installFakeDom } from '../testing/fakeDom';
import { QUEST_SAVE_KEY, resetQuestFlags } from '../campus/questFlags';
import type { World } from '../types';

installFakeDom();
const { createRutbottom } = await import('./index');
const { IMPOUND_QUEST, IMPOUND_SLOTS } = await import('./impound');

function stubSave(save: Record<string, unknown>): void {
  (globalThis as Record<string, unknown>).localStorage = { getItem: (k: string) => (k === QUEST_SAVE_KEY ? JSON.stringify(save) : null) };
  resetQuestFlags();
}

function build(save: Record<string, unknown>): { scene: THREE.Scene; world: World; area: ReturnType<typeof createRutbottom> } {
  stubSave(save);
  const scene = new THREE.Scene();
  const world = { boxes: [] } as unknown as World;
  const area = createRutbottom(scene, world, { toast: () => {}, unlock: () => {}, increment: () => {} });
  return { scene, world, area };
}

const cars = (scene: THREE.Scene): THREE.Object3D[] => scene.children.filter((c) => c.name === 'rutbottom-impound-car' && c.visible);
const scarf = (scene: THREE.Scene): THREE.Object3D | undefined => scene.getObjectByName('rutbottom-impound-scarf');

describe('rutbottom surface', () => {
  const { scene } = build({});
  it('draws ruts, tyre lines, mud, puddles and lip lines', () => {
    for (const n of ['rutbottom-ruts', 'rutbottom-tyres', 'rutbottom-mud', 'rutbottom-puddles', 'rutbottom-lips']) {
      const m = scene.getObjectByName(n) as THREE.Mesh | undefined;
      expect(m, n).toBeDefined();
      expect(m!.geometry.getAttribute('position').count, n).toBeGreaterThan(8);
    }
  });
});

describe('rutbottom impound', () => {
  it('stands six taped cars before m42, the quest slot first', () => {
    const { scene, world } = build({});
    expect(cars(scene).length).toBe(6);
    expect(scarf(scene)?.visible).toBe(false);
    expect(IMPOUND_SLOTS[0]).toEqual({ x: 1018, z: -609 });
    // No collider sits on the quest car's spawn.
    expect(world.boxes.some((b) => b.minX < 1018 && b.maxX > 1018 && b.minZ < -609 && b.maxZ > -609 && b.h > 0 && b.minX > 1010)).toBe(false);
  });

  it('clears the quest slot while the real car is out', () => {
    const { scene, area } = build({ [IMPOUND_QUEST]: { state: 'active', step: 1 } });
    area.update(1.5, 0, 0, 0);
    expect(cars(scene).length).toBe(5);
  });

  it('is empty after m42, with the tape hanging from the tower', () => {
    const { scene, world } = build({ [IMPOUND_QUEST]: { state: 'done' } });
    expect(cars(scene).length).toBe(0);
    expect(scarf(scene)?.visible).toBe(true);
    // The five solid rides' colliders went with them.
    expect(build({}).world.boxes.length - world.boxes.length).toBe(5);
  });
});
