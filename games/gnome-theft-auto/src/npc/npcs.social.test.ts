// Social: a townsgnome that is attacked turns hostile, chases and swings at the player, and gives up. Drives the real
// pedestrian system on the real map (like crowds.test.ts).
import * as THREE from 'three';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { installFakeDom } from '../testing/fakeDom';
import { SOCIAL } from '../social/types';
import type { Fx, Npc, Npcs, World } from '../types';

vi.mock('../engine/audio', () => ({ play: () => undefined }));

let world: World;
let createNpcs: typeof import('./npcs').createNpcs;
let randomTownLook: typeof import('./gnomes').randomTownLook;

beforeAll(async () => {
  installFakeDom();
  const { buildWorld } = await import('../worldBuild/world');
  world = buildWorld(new THREE.Scene(), null as unknown as THREE.WebGLRenderer);
  createNpcs = (await import('./npcs')).createNpcs;
  randomTownLook = (await import('./gnomes')).randomTownLook;
});

/** A seeded world with a player parked far away; returns the first pedestrian. */
function setup(): { npcs: Npcs; n: Npc } {
  const npcs = createNpcs(new THREE.Scene(), world, { crack: () => undefined } as unknown as Fx);
  npcs.update(0.1, world, 0, 0, []);
  const n = npcs.list.find((g) => !g.quest);
  if (!n) throw new Error('no pedestrian seeded');
  return { npcs, n };
}

/** Run `seconds` of updates with the player standing at (px, pz). */
function run(npcs: Npcs, seconds: number, px: number, pz: number): void {
  for (let t = 0; t < seconds; t += 0.1) npcs.update(0.1, world, px, pz, []);
}

describe('townsgnome social reactions', { timeout: 30_000 }, () => {
  it('attack turns a pedestrian hostile', () => {
    const { npcs, n } = setup();
    npcs.react?.(n, 'attack', n.x + 0.5, n.z);
    expect(n.state).toBe('hostile');
  });

  it('a hostile gnome swings at a player within reach', () => {
    const { npcs, n } = setup();
    const swings: Npc[] = [];
    npcs.onSwing = (g) => swings.push(g);
    npcs.react?.(n, 'attack', n.x + 0.5, n.z);
    run(npcs, 2, n.x + 0.5, n.z);
    expect(swings).toContain(n);
    npcs.onSwing = null;
  });

  it('gives up and goes idle when the player is beyond giveUpDistance', () => {
    const { npcs, n } = setup();
    npcs.react?.(n, 'attack', n.x + 0.5, n.z);
    run(npcs, 0.5, n.x + SOCIAL.giveUpDistance + 50, n.z);
    expect(n.state).toBe('idle');
  });

  it('a thanks reaction ends the fight', () => {
    const { npcs, n } = setup();
    npcs.react?.(n, 'attack', n.x + 0.5, n.z);
    expect(n.state).toBe('hostile');
    npcs.react?.(n, 'thanks', n.x + 0.5, n.z);
    expect(n.state).toBe('idle');
    run(npcs, 1, n.x + 0.5, n.z);
    expect(n.state).not.toBe('hostile');
  });

  it('a quest gnome given attack does not turn hostile', () => {
    const { npcs } = setup();
    const q = npcs.spawnNamed('Test Quest Gnome', -5, -5, randomTownLook(), 'test-quest');
    npcs.react?.(q, 'attack', q.x + 0.5, q.z);
    expect(q.state).not.toBe('hostile');
  });
});
