import { describe, it, expect, afterEach } from 'vitest';
import { getSceneSetup, setSceneSetup } from './option';
import { getOption } from '../engine/optionsRegistry';
import { GTA_SAVE_KEYS } from '../save/saveIO';

describe('scene setup option', () => {
  afterEach(() => setSceneSetup(true));

  it('is on by default', () => {
    expect(getSceneSetup()).toBe(true);
  });

  it('setSceneSetup(false) turns it off, and back on', () => {
    setSceneSetup(false);
    expect(getSceneSetup()).toBe(false);
    setSceneSetup(true);
    expect(getSceneSetup()).toBe(true);
  });

  it('registers an Options row with id scene-setup that reads and writes the pref', () => {
    const row = getOption('scene-setup');
    expect(row).toBeDefined();
    expect(row?.kind).toBe('toggle');
    if (row?.kind !== 'toggle') return;
    expect(row.get()).toBe(true);
    row.set(false);
    expect(getSceneSetup()).toBe(false);
    expect(row.get()).toBe(false);
  });

  it('the storage key is not a cloud save key', () => {
    expect((GTA_SAVE_KEYS as readonly string[]).includes('gta.sceneSetup')).toBe(false);
  });
});
