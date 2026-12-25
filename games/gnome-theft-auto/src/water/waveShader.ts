// The water surface shader (docs/roadmaps/gta-water-waves.md, issue 1.2): the water meshes are drawn displaced by exactly
// waves.ts' field, with matching normals, whitecaps on the crests and a colour shift by height. The CPU writes a few
// vec4 uniforms a frame (updateWaveUniforms); the per-vertex aWaveScale attribute (waveAmplitudeScale) keeps the shores
// flat and the rivers nearly still.
import * as THREE from 'three';
import { WAVE_COMPONENTS, waveFoamOn, waveShaderState, waveVisualComponents } from './waves';

export interface WaveUniforms {
  /** One vec4 per component: x = kx, y = kz, z = phase, w = amplitude * sea gain. */
  uWaves: { value: THREE.Vector4[] };
  /** 1 when whitecaps and the height colour shift are on. */
  uWaveFoam: { value: number };
  /** Sum of the amplitudes (the largest possible height at scale 1); the height colour is relative to it. */
  uWaveAmp: { value: number };
}

const N = WAVE_COMPONENTS;
/** Hash-based 2D value noise (0..1) for the broken crest flecks; sea branch only. */
const CREST_NOISE_GLSL = `
varying vec2 vWaveXZ;
float waveHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float waveVNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(waveHash(i), waveHash(i + vec2(1.0, 0.0)), f.x), mix(waveHash(i + vec2(0.0, 1.0)), waveHash(i + vec2(1.0, 1.0)), f.x), f.y);
}`;
const MIN_AMP = 0.0001;
const scratch = new Float32Array(4 * N);

/** The uniforms, made once and shared by every water material. */
export function createWaveUniforms(): WaveUniforms {
  const vecs: THREE.Vector4[] = [];
  for (let i = 0; i < N; i++) vecs.push(new THREE.Vector4());
  return { uWaves: { value: vecs }, uWaveFoam: { value: 0 }, uWaveAmp: { value: MIN_AMP } };
}

/** Fill the uniforms for time t. No allocation: the Vector4s are reused. */
export function updateWaveUniforms(u: WaveUniforms, t: number): void {
  waveShaderState(t, scratch, waveVisualComponents());
  const vecs = u.uWaves.value;
  let sum = 0;
  for (let i = 0; i < N; i++) {
    const kx = scratch[4 * i], kz = scratch[4 * i + 1], ph = scratch[4 * i + 2], amp = scratch[4 * i + 3];
    vecs[i].set(kx, kz, ph, amp);
    sum += amp;
  }
  u.uWaveFoam.value = waveFoamOn() ? 1 : 0;
  u.uWaveAmp.value = Math.max(MIN_AMP, sum);
}

/**
 * Patches a MeshStandardMaterial so its surface is displaced by the wave field. The material needs an `aWaveScale`
 * vertex attribute (waterMesh.ts sets it). Vertex: height and analytic normal from the same sines as waves.ts.
 * Fragment: a colour shift by height and whitecaps on the crests.
 */
export function applyWaveShader(mat: THREE.MeshStandardMaterial, u: WaveUniforms, crest?: number): void {
  const crestColour = new THREE.Color(crest ?? 0xffffff);
  const hasCrest = crest !== undefined;
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, u);
    shader.uniforms.uCrest = { value: crestColour };
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
uniform vec4 uWaves[${N}];
attribute float aWaveScale;
varying float vWaveH;${hasCrest ? 'varying vec2 vWaveXZ;' : ''}`,
      )
      .replace(
        '#include <beginnormal_vertex>',
        `float wh = 0.0;
    vec2 wg = vec2(0.0);
    for (int i = 0; i < ${N}; i++) {
      vec4 c = uWaves[i];
      float a = c.w * aWaveScale;
      float ph = c.x * position.x + c.y * position.z - c.z;
      wh += a * sin(ph);
      wg += a * cos(ph) * c.xy;
    }
    vWaveH = wh;${hasCrest ? ' vWaveXZ = (modelMatrix * vec4(position, 1.0)).xz;' : ''}
    vec3 objectNormal = normalize(vec3(-wg.x, 1.0, -wg.y));
    #ifdef USE_TANGENT
      vec3 objectTangent = vec3( tangent.xyz );
    #endif`,
      )
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n transformed.y += wh;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
uniform float uWaveFoam;
uniform float uWaveAmp;
uniform vec3 uCrest;
varying float vWaveH;${hasCrest ? CREST_NOISE_GLSL : ''}`)
      .replace(
        '#include <color_fragment>',
        hasCrest
          ? `#include <color_fragment>
  float hn = clamp(vWaveH / uWaveAmp, -1.0, 1.0);
  diffuseColor.rgb *= 1.0 + 0.18 * hn;
  if (uWaveFoam > 0.5) {
    // Thin broken flecks on the highest tops only, fading out with distance (G3#10 / N4).
    float fleckN = 0.6 * waveVNoise(vWaveXZ * 0.35) + 0.4 * waveVNoise(vWaveXZ * 0.9 + 17.3);
    float crest = smoothstep(0.78, 0.97, hn) * smoothstep(0.08, 0.3, uWaveAmp) * smoothstep(0.55, 0.8, fleckN);
    crest *= 1.0 - smoothstep(60.0, 160.0, length(vViewPosition));
    diffuseColor.rgb = mix(diffuseColor.rgb, uCrest, crest * 0.6);
  }`
          : `#include <color_fragment>
  float hn = clamp(vWaveH / uWaveAmp, -1.0, 1.0);
  diffuseColor.rgb *= 1.0 + 0.18 * hn;
  if (uWaveFoam > 0.5) {
    float crest = smoothstep(0.32, 0.7, hn) * smoothstep(0.08, 0.3, uWaveAmp);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.93, 0.96, 0.95), crest * 0.7);
  }`,
      );
  };
  const own = Object.prototype.hasOwnProperty.call(mat, 'customProgramCacheKey') ? mat.customProgramCacheKey : null;
  const tag = crest === undefined ? 'gta-waves' : 'gta-waves-crest';
  mat.customProgramCacheKey = () => (own ? `${own.call(mat)}|${tag}` : tag);
}
