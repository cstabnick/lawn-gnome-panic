// World-change builders (E18, L68): each change in defs.ts WORLD_CHANGES gets its props from one builder, registered
// here by a rows/*.ts module (rows/index.ts imports them all). A builder makes one THREE.Group of props, NPC stand-ins,
// signs and lights for its change; the runtime (runtime.ts) adds it to the scene only while the change is on, and calls
// `update` while it is shown. Builders never edit baked static batches, never block a road, door or quest spot, and use
// @lawn/prefabs (buildPrefab) for every object.
import type * as THREE from 'three';
import type { QuestSave } from '../quests/types';

/** What a builder gets. */
export interface WorldChangeCtx {
  scene: THREE.Scene;
  /** Ground height at a world point (terrain.ts heightAt). */
  groundY(x: number, z: number): number;
  /** 0 by day .. 1 at night (atmosphere nightFactor); 0 when there is no sky. */
  night(): number;
  /** W17: the ending the finale picked ('A' when none was recorded). */
  ending(): 'A' | 'B';
  /** E22: the option a quest's 'choice' objective picked ('A' when none was recorded), e.g. m62-cams-cell for W19. */
  choiceOf?(questId: string): 'A' | 'B';
  /** FX07: is change `id` on now (earned and not hidden, or forced with `?worldchange=`)? */
  isOn?(id: string): boolean;
  /** FX07: the live quest saves (to tell a quest in progress, e.g. m07-even-estates 'active'). */
  saves?(): Record<string, QuestSave>;
}

/** One built change. */
export interface WorldChangeBuilt {
  /** Everything the change shows. Added to the scene while on, removed while off. */
  root: THREE.Object3D;
  /** Per frame while shown (lit windows, a peeking mole, spinning blades). `t` is seconds since shown. */
  update?(dt: number, t: number): void;
  /** Called when the change is switched off after being shown (stop anything the update started). Optional. */
  hide?(): void;
}

export type WorldChangeBuilder = (ctx: WorldChangeCtx) => WorldChangeBuilt;

const BUILDERS = new Map<string, WorldChangeBuilder>();

/** Register the builder for change `id` (a WORLD_CHANGES id). A second registration for the same id replaces the first. */
export function registerWorldChange(id: string, build: WorldChangeBuilder): void {
  BUILDERS.set(id, build);
}

/** The builder for `id`, or undefined (a dormant row with no props yet). */
export function worldChangeBuilder(id: string): WorldChangeBuilder | undefined {
  return BUILDERS.get(id);
}

/** Ids that have a builder. */
export function builtWorldChangeIds(): string[] {
  return [...BUILDERS.keys()];
}

// ---- FX07: world states (a place's *before* dressing, or a stage picked from several changes) ----------------------

/** A builder shown while `show(isOn)` is true (re-checked with the changes, twice a second). Never sends news. */
export interface WorldStateDef {
  /** A unique key, e.g. 'W03-before' (not a WORLD_CHANGES id). */
  key: string;
  /** Shown while this returns true; `isOn(id)` tells whether change `id` is on now (earned and not hidden, or forced). */
  show(isOn: (id: string) => boolean): boolean;
  build: WorldChangeBuilder;
}

const STATES = new Map<string, WorldStateDef>();

/**
 * FX07: register a builder that is shown while `show` holds, e.g. the condemned notices while W03 is off
 * (`show: (on) => !on('W03')`), or an always-on controller (`show: () => true`) whose update reads `ctx.isOn`.
 * A second registration with the same key replaces the first.
 */
export function registerWorldState(key: string, show: WorldStateDef['show'], build: WorldChangeBuilder): void {
  STATES.set(key, { key, show, build });
}

/** Every registered world state. */
export function worldStates(): WorldStateDef[] {
  return [...STATES.values()];
}
