import { describe, expect, it } from 'vitest';
import { TABLET_CSS } from './tabletStyle';

describe('tabletStyle CSS', () => {
  it('gives the tablet bezel a 34px radius', () => {
    expect(TABLET_CSS).toContain('border-radius:34px');
  });

  it('draws the bezel border with a linear-gradient layer', () => {
    expect(TABLET_CSS).toContain('linear-gradient(');
  });

  it('defines the tilt variables used for the glare', () => {
    expect(TABLET_CSS).toContain('--tilt-x');
    expect(TABLET_CSS).toContain('--tilt-y');
  });

  it('uses an inset box-shadow', () => {
    expect(TABLET_CSS).toMatch(/box-shadow:[^;}]*inset/);
  });

  it('styles the status bar', () => {
    expect(TABLET_CSS).toContain('.gnl-status');
  });

  it('styles the battery glyph', () => {
    expect(TABLET_CSS).toContain('.gnl-batt');
  });

  it('styles the camera dot', () => {
    expect(TABLET_CSS).toContain('.gnl-cam');
  });

  it('transitions the tablet and drives the shutter from data-shut', () => {
    expect(TABLET_CSS).toMatch(/\.gnl-tab\b[^{]*\{[^}]*transition:/);
    expect(TABLET_CSS).toContain('[data-shut="open"]');
  });

  it('gives apps an active (pressed) state', () => {
    expect(TABLET_CSS).toContain('.gnl-app:active');
  });

  it('turns off animation and transition under prefers-reduced-motion', () => {
    expect(TABLET_CSS).toMatch(/@media \(prefers-reduced-motion:\s*reduce\)\{[\s\S]*animation:none[\s\S]*transition:none/);
  });

  it('defines the gnl-sweep keyframes', () => {
    expect(TABLET_CSS).toContain('@keyframes gnl-sweep');
  });

  it('uses no url( references', () => {
    expect(TABLET_CSS).not.toContain('url(');
  });

  it('has balanced braces', () => {
    const opens = TABLET_CSS.split('{').length - 1;
    const closes = TABLET_CSS.split('}').length - 1;
    expect(opens).toBe(closes);
  });
});
