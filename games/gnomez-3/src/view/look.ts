// GnomeZ 3's screen look, "Fenceland toon": the scene is drawn small (an art pixel is a few device pixels, scaled so
// the short side of the screen is about LOOK_ART_ROWS art pixels), then one fullscreen pass turns it into the look:
//   1. toon bands: brightness snapped to a few bands, hue kept, shadows pushed cool and lights warm,
//   2. a soft 4x4 ordered dither across band edges (the pixel-art texture, without a tiny palette),
//   3. coloured ink outlines: one art pixel on the near side of every depth break, a dark version of the
//      surface's own colour rather than black, fading out with distance so far hills stay quiet,
//   4. nearest-neighbour upscale on an exact integer grid (no uneven pixels).
// `?look=plain` turns it off (the old full-res renderer.render), `?px=<n>` forces the art-pixel size in device px.
// Pure maths (art-pixel scale) is exported for tests; the rest needs WebGL.
import * as THREE from 'three';

export type LookName = 'toon' | 'plain';

/** Art rows on the short side of the screen the scale aims for. More = finer, less pixely. */
export const LOOK_ART_ROWS = 300;

export interface LookTuning {
  /** Brightness bands. */
  bands: number;
  /** 0 = no dither, 1 = a full band of dither. */
  dither: number;
  /** 1 = unchanged. */
  saturation: number;
  /** RGB multipliers (about 1) for the darkest band (cool) and the brightest (warm); bands between blend. */
  shadowTint: [number, number, number];
  lightTint: [number, number, number];
  /** Ink colour mixed into the darkened surface colour, and how much (0..1). */
  ink: number;
  inkMix: number;
  /** Ink strength (0..1) and the distance in metres where it has faded out. */
  inkAlpha: number;
  inkFar: number;
  /** Depth break (relative, in 1/z) that counts as an edge. Smaller = more lines. */
  edge: number;
}

export const FENCELAND_TOON: LookTuning = {
  bands: 5,
  dither: 0.3,
  saturation: 1.3,
  shadowTint: [0.95, 0.96, 1.12],
  lightTint: [1.07, 1.01, 0.88],
  ink: 0x2a1a2e,
  inkMix: 0.7,
  inkAlpha: 1,
  inkFar: 140,
  edge: 0.035,
};

/** Device pixels per art pixel for a drawing buffer of this size: an integer >= 1. */
export function artPixelScale(bufW: number, bufH: number, rows = LOOK_ART_ROWS): number {
  const short = Math.min(bufW, bufH);
  return Math.max(1, Math.round(short / Math.max(1, rows)));
}

/** Low-res target size for a drawing buffer and scale (ceil, so the grid covers the whole screen). */
export function artSize(bufW: number, bufH: number, scale: number): { w: number; h: number } {
  return { w: Math.max(1, Math.ceil(bufW / scale)), h: Math.max(1, Math.ceil(bufH / scale)) };
}

/** Reads ?look= and ?px=. Unknown look = 'toon'. px = 0 means automatic. */
export function lookFromQuery(q: URLSearchParams): { name: LookName; px: number } {
  const name: LookName = q.get('look') === 'plain' ? 'plain' : 'toon';
  const px = Math.max(0, Math.min(8, Math.round(Number(q.get('px') ?? 0)) || 0));
  return { name, px };
}

const VERT = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

const FRAG = /* glsl */ `
#include <packing>
uniform sampler2D tColor;
uniform sampler2D tDepth;
uniform vec2 uArt;      // art target size in texels
uniform float uScale;   // device px per art pixel
uniform float uNear;
uniform float uFar;
uniform float uBands;
uniform float uDither;
uniform float uSat;
uniform vec3 uShadowTint;
uniform vec3 uLightTint;
uniform vec3 uInk;
uniform float uInkMix;
uniform float uInkAlpha;
uniform float uInkFar;
uniform float uEdge;
uniform float uStep;
varying vec2 vUv;

float viewZ(vec2 texel) {
  float d = texture2D(tDepth, (texel + 0.5) / uArt).x;
  return -perspectiveDepthToViewZ(d, uNear, uFar);
}
float bayer2(vec2 a) { a = floor(a); return fract(a.x / 2.0 + a.y * a.y * 0.75); }
float bayer4(vec2 a) { return bayer2(0.5 * a) * 0.25 + bayer2(a); }

void main() {
  vec2 texel = floor(gl_FragCoord.xy / uScale);
  vec3 rgb = texture2D(tColor, (texel + 0.5) / uArt).rgb;

  // Saturation (linear).
  float lum = dot(rgb, vec3(0.2126, 0.7152, 0.0722));
  rgb = max(mix(vec3(lum), rgb, uSat), vec3(0.0));

  // Toon bands on brightness in gamma space, dithered across band edges; hue kept.
  vec3 g = pow(rgb, vec3(1.0 / 2.2));
  float v = max(max(g.r, g.g), g.b);
  float d = (bayer4(texel) - 0.5) * uDither;
  float b = clamp(floor(v * uBands + 0.5 + d), 0.0, uBands);
  float vq = max(b, 0.35) / uBands;
  g *= vq / max(v, 1e-4);
  // Cool shadows, warm lights.
  g *= mix(uShadowTint, uLightTint, clamp(b / uBands, 0.0, 1.0));
  rgb = pow(max(g, vec3(0.0)), vec3(2.2));

  // Ink: near side of a depth break. 1/z is linear across a flat surface on screen, so its Laplacian is ~0
  // there and only steps (silhouettes, overlaps) light up. Sky (depth 1) never inks.
  float z = viewZ(texel);
  if (z < uFar * 0.999) {
    float w = 1.0 / z;
    float w0 = 1.0 / viewZ(texel + vec2(1.0, 0.0));
    float w1 = 1.0 / viewZ(texel - vec2(1.0, 0.0));
    float w2 = 1.0 / viewZ(texel + vec2(0.0, 1.0));
    float w3 = 1.0 / viewZ(texel - vec2(0.0, 1.0));
    float e = (4.0 * w - (w0 + w1 + w2 + w3)) / w;
    // A real outline pixel has one or two neighbours stepping away; three or four means a speck (stippled
    // foliage fade, a lone leaf), which would turn to ink noise.
    float far = step(uStep, (w - w0) / w) + step(uStep, (w - w1) / w) + step(uStep, (w - w2) / w) + step(uStep, (w - w3) / w);
    if (far > 2.5) e = 0.0;
    float fade = 1.0 - smoothstep(uInkFar * 0.5, uInkFar, z);
    float inkAmt = step(uEdge, e) * uInkAlpha * fade;
    vec3 inkC = mix(rgb * 0.2, uInk, uInkMix);
    rgb = mix(rgb, inkC, inkAmt);
  }

  gl_FragColor = vec4(rgb, 1.0);
  #include <colorspace_fragment>
}
`;

export interface Look {
  readonly name: LookName;
  /** Draws a frame (replaces renderer.render(scene, camera)). */
  render(scene: THREE.Scene, camera: THREE.PerspectiveCamera): void;
  /** Call after renderer.setSize. */
  resize(): void;
  dispose(): void;
}

export function createLook(renderer: THREE.WebGLRenderer, opts: { name: LookName; px?: number; tuning?: LookTuning }): Look {
  if (opts.name === 'plain') {
    return { name: 'plain', render: (s, c) => renderer.render(s, c), resize: () => {}, dispose: () => {} };
  }
  const t = opts.tuning ?? FENCELAND_TOON;
  const depth = new THREE.DepthTexture(1, 1);
  depth.type = THREE.UnsignedIntType;
  const rt = new THREE.WebGLRenderTarget(1, 1, {
    minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthTexture: depth, samples: 0,
  });
  rt.texture.colorSpace = THREE.SRGBColorSpace; // 8-bit sRGB storage: no banding in the darks before our own bands.

  const mat = new THREE.ShaderMaterial({
    uniforms: {
      tColor: { value: rt.texture },
      tDepth: { value: depth },
      uArt: { value: new THREE.Vector2(1, 1) },
      uScale: { value: 1 },
      uNear: { value: 0.3 },
      uFar: { value: 1500 },
      uBands: { value: t.bands },
      uDither: { value: t.dither },
      uSat: { value: t.saturation },
      uShadowTint: { value: new THREE.Vector3(...t.shadowTint) },
      uLightTint: { value: new THREE.Vector3(...t.lightTint) },
      uInk: { value: new THREE.Color(t.ink) },
      uInkMix: { value: t.inkMix },
      uInkAlpha: { value: t.inkAlpha },
      uInkFar: { value: t.inkFar },
      uEdge: { value: t.edge },
      uStep: { value: t.edge * 2.0 },
    },
    vertexShader: VERT,
    fragmentShader: FRAG,
    depthTest: false,
    depthWrite: false,
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
  quad.frustumCulled = false;
  const postScene = new THREE.Scene();
  postScene.add(quad);
  const postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const buf = new THREE.Vector2();

  const resize = (): void => {
    renderer.getDrawingBufferSize(buf);
    const scale = opts.px && opts.px > 0 ? opts.px : artPixelScale(buf.x, buf.y);
    const s = artSize(buf.x, buf.y, scale);
    rt.setSize(s.w, s.h);
    (mat.uniforms.uArt.value as THREE.Vector2).set(s.w, s.h);
    mat.uniforms.uScale.value = scale;
  };
  resize();

  return {
    name: 'toon',
    render(scene, camera) {
      renderer.getDrawingBufferSize(buf);
      const want = artSize(buf.x, buf.y, mat.uniforms.uScale.value as number);
      if (want.w !== rt.width || want.h !== rt.height) resize();
      mat.uniforms.uNear.value = camera.near;
      mat.uniforms.uFar.value = camera.far;
      renderer.setRenderTarget(rt);
      renderer.render(scene, camera);
      renderer.setRenderTarget(null);
      renderer.render(postScene, postCam);
    },
    resize,
    dispose() { rt.dispose(); depth.dispose(); mat.dispose(); quad.geometry.dispose(); },
  };
}
