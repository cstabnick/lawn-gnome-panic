// Style post-pass: one fullscreen ShaderMaterial that turns the baked colour + normal passes into the styled sprite.
// Input: the colour pass (linear colour, alpha 1 on the model) and the normal pass (view normal * 0.5 + 0.5, alpha 1 on the model).
// Output: straight (not premultiplied) alpha, sRGB-encoded by #include <colorspace_fragment>.
import * as THREE from 'three';
import type { ResolvedSpriteStyle } from './types';

/** Integer for the uMode uniform: plain 0, toon 1, ink 2, pixel 3, mono 4. */
export const STYLE_MODE: Record<ResolvedSpriteStyle['name'], number> = { plain: 0, toon: 1, ink: 2, pixel: 3, mono: 4 };

const VERTEX_SHADER = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

const FRAGMENT_SHADER = /* glsl */ `
uniform sampler2D uColor;
uniform sampler2D uNormal;
uniform float uSize;
uniform int uMode;
uniform float uOutline;
uniform vec3 uOutlineColor;
uniform float uPixelSize;
uniform float uBands;
uniform float uSaturation;
uniform float uCreases;
varying vec2 vUv;

void main() {
  // 1. Grid: pixel mode snaps to art pixels, the outline and crease search steps one art pixel (or one output pixel).
  float step = (uMode == 3 ? uPixelSize : 1.0) / uSize;
  vec2 uv = vUv;
  if (uMode == 3) {
    uv = (floor(vUv * uSize / uPixelSize) + 0.5) * uPixelSize / uSize;
  }

  // 2. Linear colour sample.
  vec4 c = texture2D(uColor, uv);
  vec4 outc;

  if (c.a < 0.5) {
    // 3. Outside the model: outline if a model pixel is within reach, else background.
    bool hit = false;
    if (uOutline > 0.0) {
      for (int i = -4; i <= 4; i++) {
        for (int j = -4; j <= 4; j++) {
          if (length(vec2(float(i), float(j))) > uOutline + 0.01) continue;
          if (texture2D(uColor, uv + vec2(float(i), float(j)) * step).a > 0.5) hit = true;
        }
      }
    }
    if (hit) {
      outc = vec4(uOutlineColor, 1.0);
    } else if (uMode == 0 || uMode == 4) {
      outc = c;
    } else {
      outc = vec4(0.0);
    }
  } else {
    vec3 rgb = c.rgb;

    // 4. Saturation.
    float lum = dot(rgb, vec3(0.2126, 0.7152, 0.0722));
    rgb = mix(vec3(lum), rgb, uSaturation);
    rgb = max(rgb, vec3(0.0));

    // 5. Quantise in gamma space.
    if (uBands > 0.0) {
      vec3 g = pow(rgb, vec3(1.0 / 2.2));
      if (uMode == 1) {
        // toon: quantise brightness, keep hue.
        float v = max(max(g.r, g.g), g.b);
        float vq = ceil(v * uBands) / uBands;
        g *= vq / max(v, 1e-4);
      } else if (uMode == 2) {
        // ink: black-and-white cel bands, hatching on the darkest band.
        float l = dot(g, vec3(0.2126, 0.7152, 0.0722));
        float b = min(floor(l * uBands), uBands - 1.0);
        float shade = b / max(uBands - 1.0, 1.0);
        float grey = mix(0.18, 1.0, shade);
        if (b < 0.5 && mod(gl_FragCoord.x + gl_FragCoord.y, 4.0) < 1.5) grey = 0.0;
        g = vec3(grey);
      } else if (uMode == 3) {
        // pixel: per-channel palette reduction.
        g = floor(g * uBands + 0.5) / uBands;
      }
      rgb = pow(g, vec3(2.2));
    }

    // 6. Creases: where the normal turns sharply between neighbours, draw the outline colour.
    if ((uMode == 1 || uMode == 2) && uCreases > 0.0) {
      vec3 n = texture2D(uNormal, uv).rgb * 2.0 - 1.0;
      float edge = 0.0;
      for (int k = 0; k < 4; k++) {
        vec2 d = vec2(0.0);
        if (k == 0) d = vec2(step, 0.0);
        else if (k == 1) d = vec2(-step, 0.0);
        else if (k == 2) d = vec2(0.0, step);
        else d = vec2(0.0, -step);
        vec4 nt = texture2D(uNormal, uv + d);
        if (nt.a > 0.5) {
          vec3 nn = nt.rgb * 2.0 - 1.0;
          edge = max(edge, 1.0 - dot(n, nn));
        }
      }
      if (edge > mix(0.9, 0.15, uCreases)) rgb = uOutlineColor;
    }

    // 7. Alpha: hard edges for toon/ink/pixel, soft for plain/mono.
    float a = (uMode == 0 || uMode == 4) ? c.a : 1.0;
    outc = vec4(rgb, a);
  }

  // 8. Encode linear to sRGB.
  gl_FragColor = outc;
  #include <colorspace_fragment>
}
`;

/** The post-pass material. Create once and reuse. */
export function createStyleMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: null },
      uNormal: { value: null },
      uSize: { value: 64 },
      uMode: { value: 0 },
      uOutline: { value: 0 },
      uOutlineColor: { value: new THREE.Color(0, 0, 0) },
      uPixelSize: { value: 1 },
      uBands: { value: 0 },
      uSaturation: { value: 1 },
      uCreases: { value: 0 },
    },
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
    depthTest: false,
    depthWrite: false,
    transparent: false,
    blending: THREE.NoBlending,
  });
}

/** Points the material at this bake's passes and style. `size` is the output (and pass) size in pixels. */
export function applyStyleUniforms(
  mat: THREE.ShaderMaterial, style: ResolvedSpriteStyle, color: THREE.Texture, normal: THREE.Texture, size: number,
): void {
  const u = mat.uniforms;
  u.uColor.value = color;
  u.uNormal.value = normal;
  u.uSize.value = size;
  u.uMode.value = STYLE_MODE[style.name];
  u.uOutline.value = style.outline;
  (u.uOutlineColor.value as THREE.Color).setHex(style.outlineColor);
  u.uPixelSize.value = style.pixelSize;
  u.uBands.value = style.bands;
  u.uSaturation.value = style.saturation;
  u.uCreases.value = style.creases;
}
