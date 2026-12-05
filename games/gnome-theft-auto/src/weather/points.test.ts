// D58 / G4 N1: no world point cloud is drawn as hard squares. Every PointsMaterial in the game goes through
// softPointsMaterial (weather/render.ts: the round flake map, alpha test, size cap and near fade), except the allow-list.
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { softPointsMaterial } from './render';

// node:fs is loaded untyped: the game's tsconfig has no node types (the browser build never sees this file).
const NODE_FS = 'node:fs';
type Fs = {
  readFileSync(p: URL, enc: 'utf8'): string;
  readdirSync(p: URL, o: { recursive: true }): string[];
};
const SRC = new URL('../', import.meta.url);

/** Files allowed to build a PointsMaterial themselves, and why. */
const ALLOWED: Record<string, string> = {
  'weather/render.ts': 'softPointsMaterial itself',
  // The getaway party slice's sparks: a short burst seen from a high chase camera, owned by the slice (not the world).
  'minigames/gta-getaway.ts': 'party-slice sparks, not world scenery',
};

describe('soft points (D58)', () => {
  it('no world PointsMaterial is made outside softPointsMaterial', async () => {
    const fs = (await import(/* @vite-ignore */ NODE_FS)) as Fs;
    const offenders = fs.readdirSync(SRC, { recursive: true })
      .map((p) => p.replace(/\\/g, '/'))
      .filter((p) => p.endsWith('.ts') && !p.endsWith('.test.ts'))
      .filter((p) => /new\s+THREE\.PointsMaterial\s*\(/.test(fs.readFileSync(new URL(p, SRC), 'utf8')))
      .filter((p) => !(p in ALLOWED));
    expect(offenders).toEqual([]);
  });

  it('softPointsMaterial is round, alpha-tested and capped', () => {
    const m = softPointsMaterial(0xffffff, 0.2, { opacity: 0.5, blending: THREE.AdditiveBlending, maxPx: 6 });
    expect(m.alphaTest).toBeGreaterThan(0);
    expect(m.transparent).toBe(true);
    expect(m.depthWrite).toBe(false);
    expect(m.opacity).toBe(0.5);
    expect(m.blending).toBe(THREE.AdditiveBlending);
    const shader = { uniforms: {} as Record<string, unknown>, vertexShader: '#include <logdepthbuf_vertex>', fragmentShader: '#include <map_particle_fragment>' };
    m.onBeforeCompile(shader as never, undefined as never);
    expect(shader.vertexShader).toContain('min(gl_PointSize, 6.000');
    expect(shader.fragmentShader).toContain('vNear');
    m.dispose();
  });
});
