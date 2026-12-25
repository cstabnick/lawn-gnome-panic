import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { getPrefab } from '@lawn/prefabs';
import { SPEEDWAY_GLAZE } from '../raceTrack/track';
import { staffOf } from './staff';
import { SHOP_QUIPS } from './quips';
import { PIT_STATION, buildPitStation, pitStationTalk } from './pitStation';

describe('Speedway Pit Glaze', () => {
  it('uses the Pay n Glaze staff and quips', () => {
    expect(PIT_STATION.staff.name).toBe(staffOf('pay-n-glaze').name);
    expect(PIT_STATION.staff.runningGag.length).toBeGreaterThanOrEqual(2);
    expect(PIT_STATION.quips).toBe(SHOP_QUIPS['pay-n-glaze']);
    expect(PIT_STATION.quips.groups.paint.length).toBeGreaterThanOrEqual(1);
  });

  it('every prefab resolves', () => {
    for (const pid of PIT_STATION.prefabs) {
      expect(getPrefab(pid), pid).toBeDefined();
    }
  });

  it('sits beside the Speedway pit bay', () => {
    const dx = PIT_STATION.site.x - SPEEDWAY_GLAZE.x;
    const dz = PIT_STATION.site.z - SPEEDWAY_GLAZE.z;
    expect(Math.hypot(dx, dz)).toBeLessThan(20);
    expect(PIT_STATION.site.yaw).toBe(SPEEDWAY_GLAZE.yaw);
    expect(PIT_STATION.radius).toBeGreaterThan(0);
  });

  it('builds a pit-station group with counter, sign, crate and barrel', () => {
    const scene = new THREE.Scene();
    const group = buildPitStation(scene, 0);
    expect(group.name).toBe('pit-station');
    expect(scene.children).toContain(group);
    expect(group.children.length).toBeGreaterThanOrEqual(3);
  });

  it('talks with a non-empty line', () => {
    expect(pitStationTalk().length).toBeGreaterThan(0);
  });
});
