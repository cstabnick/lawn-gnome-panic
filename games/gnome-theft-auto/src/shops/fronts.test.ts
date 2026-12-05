import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { getPrefab } from '@lawn/prefabs';
import { SHOP_IDS } from './types';
import { SHOP_FRONTS, buildShopFronts, type ShopFrontSites } from './fronts';

const sites: ShopFrontSites = {
  'ammu-gnation': { x: 200, z: -30, yaw: -Math.PI / 2, y: 0 },
  'pay-n-glaze': { x: 4000, z: 0, yaw: 0, y: 0 },
};

describe('shop street fronts', () => {
  it('every shop has a front with sign, window text and resolvable street life', () => {
    for (const id of SHOP_IDS) {
      const front = SHOP_FRONTS[id];
      expect(front, id).toBeDefined();
      expect(front.shop).toBe(id);
      expect(front.signText.length).toBeGreaterThan(0);
      expect(front.windowDay.length).toBeGreaterThan(0);
      expect(front.windowNight.length).toBeGreaterThan(0);
      expect(front.streetLifePrefabs.length).toBeGreaterThanOrEqual(1);
      for (const pid of front.streetLifePrefabs) {
        expect(getPrefab(pid), `${id} prefab ${pid}`).toBeDefined();
      }
    }
  });

  it('builds a sign and street life for both shops', () => {
    const scene = new THREE.Scene();
    const handle = buildShopFronts(scene, sites);
    for (const id of SHOP_IDS) {
      const sign = handle.signs[id];
      expect(sign, id).not.toBeNull();
      expect(sign!.name).toBe(`shop-sign-${id}`);
      expect(sign!.children.length).toBeGreaterThanOrEqual(1);
      expect(handle.life[id].length, id).toBeGreaterThanOrEqual(1);
    }
    expect(scene.children.length).toBeGreaterThanOrEqual(1);
  });

  it('update swaps the window display by time of day without throwing', () => {
    const handle = buildShopFronts(new THREE.Scene(), sites);
    expect(() => {
      handle.update(0);
      handle.update(1);
      handle.update(0.2);
      handle.update(0.9);
    }).not.toThrow();
  });
});
