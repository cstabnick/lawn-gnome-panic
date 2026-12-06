// A string that is the same for two materials that render identically, and different otherwise. compileStatic.ts groups
// meshes into one merged batch per key. Only render-relevant fields are read: no uuid, name or userData, so a clone with
// the same parameters (and the same textures) shares its key.
import type * as THREE from 'three';

const FLAGS = ['transparent', 'depthWrite', 'vertexColors', 'flatShading', 'toneMapped', 'fog'] as const;
const NUMBERS = ['opacity', 'emissiveIntensity', 'roughness', 'metalness'] as const;
const COLORS = ['color', 'emissive'] as const;
const TEXTURES = ['map', 'normalMap', 'aoMap', 'roughnessMap', 'metalnessMap', 'emissiveMap'] as const;

function flag(v: unknown): string {
  return v === undefined ? '-' : v ? '1' : '0';
}

function num(v: unknown): string {
  return typeof v === 'number' ? v.toFixed(4) : '-';
}

function colorHex(v: unknown): string {
  const c = v as THREE.Color | undefined;
  return c && typeof c.getHexString === 'function' ? c.getHexString() : '-';
}

function textureId(v: unknown): string {
  const t = v as THREE.Texture | null | undefined;
  return t && typeof t === 'object' && typeof t.uuid === 'string' ? t.uuid : 'none';
}

export function materialKey(m: THREE.Material): string {
  const r = m as unknown as Record<string, unknown>;
  const parts: string[] = [`type:${m.type}`, `side:${m.side}`];
  for (const f of FLAGS) parts.push(`${f}:${flag(r[f])}`);
  for (const n of NUMBERS) parts.push(`${n}:${num(r[n])}`);
  for (const c of COLORS) parts.push(`${c}:${colorHex(r[c])}`);
  for (const t of TEXTURES) parts.push(`${t}:${textureId(r[t])}`);
  return parts.join('|');
}
