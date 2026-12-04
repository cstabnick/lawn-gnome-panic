// Thorne Even-Estates' sites follow the story (FX07 D2): the stage rule, and the hoarding colliders coming and going.
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { buildEstates, estateGroup, estateStageFor, setEstateStage } from './estates';
import { EVEN_ESTATES } from './types';
import type { Box } from '../types';

const on = (...ids: string[]) => (id: string): boolean => ids.includes(id);

describe('estateStageFor', () => {
  it('is survey with nothing started', () => {
    expect(estateStageFor(on(), false, 'A')).toBe('survey');
  });
  it('is build once #7 is in progress, or W02 or W18 is on', () => {
    expect(estateStageFor(on(), true, 'A')).toBe('build');
    expect(estateStageFor(on('W02'), false, 'A')).toBe('build');
    expect(estateStageFor(on('W18'), false, 'B')).toBe('build');
  });
  it('is cancelledA or beigeB once W17 is on, by ending, over everything else', () => {
    expect(estateStageFor(on('W17', 'W02'), true, 'A')).toBe('cancelledA');
    expect(estateStageFor(on('W17'), false, 'B')).toBe('beigeB');
  });
});

describe('estate groups and colliders', () => {
  it('drops the hoarding colliders in survey and brings them back in build', () => {
    const scene = new THREE.Scene();
    const boxes: Box[] = [];
    buildEstates(scene, boxes);
    setEstateStage('survey');
    const survey = boxes.length;
    setEstateStage('build');
    const build = boxes.length;
    expect(build).toBeGreaterThan(survey);
    // Hoarding, half-built posts and crane per site are gone in survey; only the caravans remain.
    expect(survey).toBe(EVEN_ESTATES.length);
    expect(estateGroup(0, 'build').visible).toBe(true);
    expect(estateGroup(0, 'homes').visible).toBe(true);
    setEstateStage('cancelledA');
    expect(estateGroup(0, 'build').visible).toBe(false);
    expect(estateGroup(0, 'homes').visible).toBe(true);
    setEstateStage('beigeB');
    expect(estateGroup(0, 'build').visible).toBe(true);
    setEstateStage('build');
    expect(boxes.length).toBe(build);
    const vis = (w: string): boolean | undefined => scene.getObjectByName(`estate-${w}-construction-1`)?.visible;
    expect([vis('survey'), vis('cancelled'), vis('caravan')]).toEqual([false, false, true]);
    setEstateStage('cancelledA');
    expect([vis('survey'), vis('cancelled')]).toEqual([false, true]);
    setEstateStage('build');
    setEstateStage('survey');
    expect(estateGroup(0, 'build').visible).toBe(false);
  });
});
