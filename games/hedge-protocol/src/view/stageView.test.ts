// Self-check for the stage view: builds a stage from a hand-made World with every legend character in it.
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { buildStage } from './stageView';
import { parseGrid } from '../sim/grid';
import type { StageDef, Theme, World } from '../types';

// 8 x 6, with each legend character in it at least once.
const GRID = [
  '#hcp~bD@',
  'XKPG.,_.',
  '........',
  '........',
  '........',
  '........',
];

// 8 x 4, with tall grass ('g') and upturned pots ('u') and a start ('@').
const HIDE_GRID = [
  '#gu@,_h.',
  'g.u.....',
  '..gu....',
  '........',
];

function makeWorld(theme: Theme, grid: string[] = GRID): World {
  const stage: StageDef = {
    id: 'drain', title: 'Test', subtitle: 'Test grid', theme, grid, guards: [], radio: [], marks: {},
  };
  const parsed = parseGrid(stage);
  return {
    stage,
    cols: parsed.cols,
    rows: parsed.rows,
    tiles: parsed.tiles,
    time: 0,
    player: {
      x: parsed.start.x, z: parsed.start.z, facing: 0, vx: 0, vz: 0, hp: 6, maxHp: 6,
      pose: 'stand', pebbles: 4, hasKey: false, hideCell: null, invuln: 0, dead: false,
    },
    guards: [],
    pebbles: [],
    noises: [],
    pickups: parsed.pickups,
    exit: parsed.exit,
    phase: 'sneaking',
    phaseTimer: 0,
    lastSeen: null,
    stats: { alerts: 0, bonks: 0, ornamentDodges: 0, hurt: 0, time: 0 },
    boss: null,
    firedRadio: [],
    done: false,
  };
}

describe('buildStage', () => {
  it('builds a group with children and removes it on dispose', () => {
    const scene = new THREE.Scene();
    const world = makeWorld('drain');
    const stage = buildStage(scene, world);
    expect(stage.group.children.length).toBeGreaterThan(0);
    expect(scene.children).toContain(stage.group);
    stage.update(world, 1 / 60);
    stage.dispose();
    expect(scene.children).not.toContain(stage.group);
  });

  it('builds every theme', () => {
    const themes: Theme[] = ['drain', 'patio', 'shed', 'greenhouse', 'pit'];
    for (const theme of themes) {
      const scene = new THREE.Scene();
      const stage = buildStage(scene, makeWorld(theme));
      expect(stage.group.children.length).toBeGreaterThan(0);
      stage.dispose();
    }
  });

  it('runs update through a door opening and a pickup being taken', () => {
    const scene = new THREE.Scene();
    const world = makeWorld('shed');
    const stage = buildStage(scene, world);
    // The door is the 'D' at column 6, row 0.
    world.tiles[0][6] = '.';
    world.pickups[0].taken = true;
    expect(() => {
      stage.update(world, 0.3);
      stage.update(world, 0.3);
    }).not.toThrow();
    stage.dispose();
  });

  it('builds a grid with tall grass and upturned pots, and disposes', () => {
    for (const theme of ['drain', 'patio'] as Theme[]) {
      const scene = new THREE.Scene();
      const world = makeWorld(theme, HIDE_GRID);
      const stage = buildStage(scene, world);
      expect(stage.group.children.length).toBeGreaterThan(0);
      expect(() => stage.update(world, 1 / 60)).not.toThrow();
      stage.dispose();
      expect(scene.children).not.toContain(stage.group);
    }
  });
});
