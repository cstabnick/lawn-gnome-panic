// G7#3: Pay 'n' Glaze never sells parts a vehicle cannot show. Every ground model a dealer sells is dressed (a rig and
// hand-tuned mounts, so every tab works); any other ground model gets the Repair tab only. Parts bought for any dressed
// model survive a reload.
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { defaultLoadout, normalizeLoadout } from '@lawn/glaze';
import { DEALERS } from './dealers/config';
import { VEHICLES } from './config';
import { GLAZE_KINDS, glazeStorageForTest, isGlazeKind, ownedLoadout, saveOwnedLoadout } from './glaze/glazeStore';
import { glazePanelsFor } from './glaze/glazePanels';
import { createVehicle, removeVehicle } from './vehicle/vehicles';
import type { VehicleKind } from './types';

function fakeStorage() {
  const map = new Map<string, string>();
  return { getItem: (k: string) => map.get(k) ?? null, setItem: (k: string, v: string) => { map.set(k, v); } };
}

const sold = [...new Set(DEALERS.forecourt.stock.map((s) => s.kind))];

describe('Pay n Glaze coverage (G7#3)', () => {
  it('every ground model the Forecourt sells is dressed by Pay n Glaze', () => {
    for (const kind of sold) expect(isGlazeKind(kind), kind).toBe(true);
  });

  it('a dressed model gets every tab; an undressed ground model gets Repair only', () => {
    const all = glazePanelsFor(VEHICLES['ride-on']).map((p) => p.id);
    expect(all).toEqual(expect.arrayContaining(['paint', 'wheels', 'lights', 'body', 'trim', 'repair']));
    for (const kind of GLAZE_KINDS) expect(glazePanelsFor(VEHICLES[kind]).length, kind).toBeGreaterThan(1);
    const undressed = (Object.keys(VEHICLES) as VehicleKind[]).filter((k) => {
      const s = VEHICLES[k];
      return !s.flies && !s.boat && !s.air && !isGlazeKind(k);
    });
    expect(undressed).toContain('taxi');
    for (const kind of undressed) expect(glazePanelsFor(VEHICLES[kind]).map((p) => p.id), kind).toEqual(['repair']);
  });

  it('every dressed model gets a rig when built', () => {
    const scene = new THREE.Scene();
    for (const kind of GLAZE_KINDS) {
      const v = createVehicle(scene, kind, 0, 0, 0);
      expect(v.rig, kind).toBeTruthy();
      removeVehicle(scene, v);
    }
  });

  it('a loadout bought for a newer model survives a reload', () => {
    const store = fakeStorage();
    glazeStorageForTest(store);
    const look = { ...defaultLoadout(0x2255aa), spoiler: 'picket' as const };
    for (const kind of ['euro-hatch', 'cone-van', 'pot-rod', 'dirt-bike'] as VehicleKind[]) saveOwnedLoadout(kind, look);
    glazeStorageForTest(store);
    for (const kind of ['euro-hatch', 'cone-van', 'pot-rod', 'dirt-bike'] as VehicleKind[]) {
      expect(ownedLoadout(kind), kind).toEqual(normalizeLoadout(look));
    }
    glazeStorageForTest(null);
  });
});
