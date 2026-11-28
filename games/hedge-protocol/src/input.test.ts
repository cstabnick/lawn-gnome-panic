import { describe, it, expect } from 'vitest';
import { createKeyState } from './input';

describe('keyboard input state', () => {
  it('W gives moveZ -1 (up the screen)', () => {
    const k = createKeyState();
    k.down('KeyW');
    const s = k.snapshot('play');
    expect(s.moveZ).toBe(-1);
    expect(s.moveX).toBe(0);
  });

  it('D+S gives a diagonal vector of length 1', () => {
    const k = createKeyState();
    k.down('KeyD');
    k.down('KeyS');
    const s = k.snapshot('play');
    expect(s.moveX).toBeGreaterThan(0);
    expect(s.moveZ).toBeGreaterThan(0);
    expect(Math.hypot(s.moveX, s.moveZ)).toBeCloseTo(1);
  });

  it('C toggles crawl', () => {
    const k = createKeyState();
    k.down('KeyC');
    expect(k.snapshot('play').crawl).toBe(true);
    k.up('KeyC');
    k.down('KeyC');
    expect(k.snapshot('play').crawl).toBe(false);
  });

  it('an edge (E) reads true once, then false', () => {
    const k = createKeyState();
    k.down('KeyE');
    expect(k.snapshot('play').actPressed).toBe(true);
    expect(k.snapshot('play').actPressed).toBe(false);
  });

  it('Escape in scene mode gives skipPressed, not pausePressed', () => {
    const k = createKeyState();
    k.down('Escape');
    const s = k.snapshot('scene');
    expect(s.skipPressed).toBe(true);
    expect(s.pausePressed).toBe(false);
  });

  it('Escape in play mode gives pausePressed', () => {
    const k = createKeyState();
    k.down('Escape');
    const s = k.snapshot('play');
    expect(s.pausePressed).toBe(true);
    expect(s.skipPressed).toBe(false);
  });

  it('Enter and E advance in scene mode', () => {
    const k = createKeyState();
    k.down('Enter');
    expect(k.snapshot('scene').advancePressed).toBe(true);
    k.down('KeyE');
    expect(k.snapshot('scene').advancePressed).toBe(true);
  });

  it('Q held gives ornament; blur drops held keys', () => {
    const k = createKeyState();
    k.down('KeyQ');
    expect(k.snapshot('play').ornament).toBe(true);
    k.down('KeyW');
    k.blur();
    const s = k.snapshot('play');
    expect(s.ornament).toBe(false);
    expect(s.moveZ).toBe(0);
  });

  it('clearEdges drops pending presses', () => {
    const k = createKeyState();
    k.down('KeyF');
    k.clearEdges();
    expect(k.snapshot('play').throwPressed).toBe(false);
  });
});
