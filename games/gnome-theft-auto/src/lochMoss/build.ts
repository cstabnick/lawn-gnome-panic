// Builds the Loch Moss glen's static scenery (W3-3): five houses, the jetty and the dressing props from layout.ts, set on
// the ground (the jetty and what stands on its deck at deck height), each solid one with its collider, plus the village's
// name plate. Deterministic; the lead calls it once from world.ts.
import * as THREE from 'three';
import type { StaticPrefabPlacement } from '@lawn/prefabs';
import { buildStaticCells } from '../engine/cull';
import { textPlate } from '../homes/pieces';
import { propColliders } from '../worldBuild/solidProps';
import { heightAt } from '../terrain/terrain';
import type { Box } from '../types';
import { waterLevelAt } from '../water/water';
import { GLEN_JETTY, GLEN_SIGN, GLEN_VILLAGE_NAME, glenPlacements, onJettyDeck } from './layout';

/** The prefab's deck top above its origin (tarn-jetty: 0.5 m). */
const DECK_TOP = 0.5;

/** Where the jetty's origin stands: the shore-end ground height, never below the loch's surface. */
function jettyBaseY(): number {
  const { x, z, len, yaw } = GLEN_JETTY;
  const sx = x - Math.sin(yaw) * (len / 2), sz = z - Math.cos(yaw) * (len / 2); // the shore end
  const fx = x + Math.sin(yaw) * (len / 2), fz = z + Math.cos(yaw) * (len / 2); // the far end, over the water
  return Math.max(heightAt(sx, sz), (waterLevelAt(fx, fz) ?? -Infinity) + 0.05);
}

/** The placements with their heights: the ground, or the jetty deck for what stands on it. */
export function glenGrounded(): StaticPrefabPlacement[] {
  const deckY = jettyBaseY();
  return glenPlacements().map((p) => {
    if (p.id === 'tarn-jetty') return { ...p, y: deckY };
    if (onJettyDeck(p.x, p.z)) return { ...p, y: deckY + DECK_TOP };
    return { ...p, y: heightAt(p.x, p.z) };
  });
}

export function buildGlen(scene: THREE.Scene, boxes: Box[]): void {
  const placements = glenGrounded();
  const group = new THREE.Group();
  group.name = 'loch-glen';
  group.add(buildStaticCells(placements, { lights: false, name: 'loch-glen-props' }));
  for (const p of placements) {
    // The jetty's deck is walked on: no collider for it (props on the deck keep theirs, at deck height).
    if (p.id === 'tarn-jetty') continue;
    boxes.push(...propColliders(p));
  }
  // The village's name on the sign board at the road's entrance.
  const { x, z, yaw } = GLEN_SIGN;
  const f = 0.12;
  group.add(textPlate(`${GLEN_VILLAGE_NAME.toUpperCase()}\nMind the eels`, x + Math.sin(yaw) * f, heightAt(x, z) + 1.45, z + Math.cos(yaw) * f, yaw,
    { w: 1.7, h: 0.6, bg: 0xf0ead6, fg: 0x2f4a3a }));
  scene.add(group);
}
