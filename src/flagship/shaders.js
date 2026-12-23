// The three shader passes of the single-ring caustic bench.
//
// Pass 1 draws the slate wall, the collimated beam, the milled ring and the caustic it throws.
// Pass 2 refracts pass 1 through the specimen plate in three spectral taps (R/G/B) so the glass
// visibly splits the light. Pass 3 composites bloom, radial chromatic aberration and grain to the
// canvas. All three are full-screen triangles: one draw each, three draws a frame.
//
// The noise is ashima's 3D simplex (`./noise.js`) with its MIT header kept beside the copied GLSL.

import { NOISE_GLSL } from './noise.js';

export const VERTEX_SHADER = `
precision highp float;
attribute vec2 position;
varying vec2 vUv;
void main() {
  vUv = position * 0.5 + 0.5;
  gl_Position = vec4(position, 0.0, 1.0);
}
`;

export const BACK_FRAGMENT = `
precision highp float;
varying vec2 vUv;
uniform vec2 uRes;
uniform float uTime;
uniform float uAzimuth;
uniform float uElevation;
uniform float uVelocity;
uniform float uSlide;
uniform vec3 uAccent;
${NOISE_GLSL}
mat2 rot(float a) {
  float c = cos(a);
  float s = sin(a);
  return mat2(c, -s, s, c);
}
void main() {
  float aspect = uRes.x / max(1.0, uRes.y);
  vec2 p = (vUv - 0.5) * vec2(aspect, 1.0);
  vec3 col = vec3(0.027, 0.035, 0.043);

  // Slate wall: a faint calibration grid and a low noise wash so the void has depth.
  vec2 g = abs(fract(p * vec2(18.0, 18.0)) - 0.5);
  float grid = smoothstep(0.485, 0.5, max(g.x, g.y));
  col += vec3(0.28, 0.24, 0.19) * grid * 0.10;
  col += vec3(0.012, 0.016, 0.020) * snoise(vec3(p * 3.0, 0.0));

  // The collimated beam crosses the ring from upper-left to lower-right.
  vec2 beamDir = normalize(vec2(0.92 + uElevation * 0.35, -0.58));
  vec2 beamN = vec2(-beamDir.y, beamDir.x);
  float off = abs(dot(p, beamN));
  float along = dot(p, beamDir);
  float beam = exp(-pow(off * 7.5, 2.0)) * (0.35 + 0.65 * exp(-along * along * 5.0));
  vec3 accent = mix(vec3(1.0, 0.35, 0.18), uAccent, 0.55);
  col += vec3(0.62, 0.78, 0.90) * beam * 0.12;
  col += accent * beam * 0.06;

  // The single milled ring: an annulus SDF with a bevel crown, degree ticks, a notch and an
  // inner cyan rim. The spring rotates it and shifts its centre.
  vec2 c = vec2(-0.06, 0.015 + uElevation * 0.05);
  vec2 q = p - c;
  q = rot(uAzimuth) * q;
  q.y /= mix(1.0, 0.80, 0.5 + 0.5 * sin(uAzimuth * 0.9 + 0.6));
  float R = 0.31;
  float halfT = 0.043;
  float r = length(q);
  float ang = atan(q.y, q.x);
  float d = abs(r - R) - halfT;
  float mask = smoothstep(0.0035, -0.0035, d);

  float crown = smoothstep(halfT, 0.0, abs(r - R));
  vec2 n2 = normalize(q + 1e-5);
  float lit = clamp(dot(n2, normalize(vec2(-0.68, 0.73))), -1.0, 1.0);
  float brush = 0.5 + 0.5 * sin(ang * 170.0 + snoise(vec3(q * 5.0, uTime * 0.12)) * 1.8);
  vec3 steel = mix(vec3(0.030, 0.040, 0.052), vec3(0.30, 0.25, 0.19), 0.28 + 0.42 * max(lit, 0.0));
  steel += vec3(0.55, 0.43, 0.30) * pow(max(lit, 0.0), 10.0) * 0.45;
  steel *= 0.72 + 0.28 * brush;
  steel += vec3(0.06, 0.075, 0.09) * crown;
  col = mix(col, steel, mask);

  // Degree ticks on the outer bevel, a long notch at zero and the signal rim inside.
  float a = ang / 6.28318530718;
  float cell = abs(fract(a * 72.0) - 0.5);
  float tick = smoothstep(0.465, 0.5, cell);
  float tickBand = smoothstep(R + halfT * 0.28, R + halfT * 0.62, r) * smoothstep(R + halfT * 1.02, R + halfT * 0.82, r);
  col += vec3(0.62, 0.55, 0.44) * tick * tickBand * mask * 0.55;

  float notch = exp(-pow(ang / 0.055, 2.0)) * smoothstep(R + halfT * 0.10, R + halfT * 0.55, r) * smoothstep(R + halfT * 1.04, R + halfT * 0.82, r);
  col += accent * notch * mask * 1.8;

  float inner = exp(-pow((r - (R - halfT)) / 0.006, 2.0)) * mask;
  col += vec3(0.42, 0.86, 1.0) * inner * 0.55;
  col += vec3(0.55, 0.72, 0.86) * pow(1.0 - crown, 3.0) * mask * 0.12;

  // The caustic the ring throws on the wall: a focused spot, refraction arcs and a spectral fringe.
  vec2 cp = p - (c + beamDir * 0.27);
  float cn = snoise(vec3(cp * 7.5, uTime * 0.15));
  float focus = exp(-dot(cp, cp) * 58.0);
  float arcs = pow(0.5 + 0.5 * sin(length(cp) * 76.0 - uTime * 1.1 + cn * 4.5), 7.0);
  float caustic = focus * (0.30 + 0.70 * arcs);
  float fringe = smoothstep(0.026, 0.0, abs(length(cp) - 0.115)) * exp(-dot(cp, cp) * 15.0);
  col += vec3(0.45, 0.78, 0.95) * caustic * 0.70;
  col += accent * caustic * 0.28;
  col.r += fringe * 0.50;
  col.g += fringe * 0.22;
  col.b += fringe * 0.34;
  col += vec3(0.30, 0.52, 0.66) * focus * max(0.0, snoise(vec3(cp * 26.0, uTime * 0.2))) * 0.35;

  // A short gravity arrow under the ring and a quiet horizon rule give the wall its scale.
  float rule = smoothstep(0.0025, 0.0, abs(p.y + 0.36)) * smoothstep(0.72, 0.60, abs(p.x));
  col += vec3(0.32, 0.28, 0.23) * rule * 0.35;
  gl_FragColor = vec4(max(col, 0.0), 1.0);
}
`;

export const REFRACT_FRAGMENT = `
precision highp float;
varying vec2 vUv;
uniform sampler2D tBack;
uniform vec2 uRes;
uniform float uTime;
uniform float uVelocity;
uniform float uSlide;
uniform vec3 uAccent;
mat2 rot(float a) {
  float c = cos(a);
  float s = sin(a);
  return mat2(c, -s, s, c);
}
float sdRoundBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
vec3 sampleBack(vec2 uv) {
  return texture2D(tBack, clamp(uv, vec2(0.002), vec2(0.998))).rgb;
}
void main() {
  float aspect = uRes.x / max(1.0, uRes.y);
  vec2 p = (vUv - 0.5) * vec2(aspect, 1.0);
  vec3 base = sampleBack(vUv);

  // One glass specimen plate sliding along the bench as the selected project changes.
  vec2 pc = vec2(0.17 * aspect, -0.145 + (uSlide - 0.5) * 0.055);
  vec2 q = rot(-0.22) * (p - pc);
  vec2 halfSize = vec2(0.165, 0.098);
  float d = sdRoundBox(q, halfSize, 0.010);
  float inside = smoothstep(0.004, -0.004, d);
  float edge = smoothstep(-0.05, 0.0, d);

  // Normal perturbation from the plate slope and its bevel; the three taps are the RGB split.
  vec2 n2 = normalize(vec2(0.38, 0.92) + q * vec2(1.2, 2.4));
  vec2 off = n2 * (0.022 + 0.050 * edge);
  vec2 offUv = vec2(off.x / aspect, off.y);
  vec2 chroma = offUv * (0.35 + uSlide * 0.25 + min(0.8, abs(uVelocity) * 0.35));

  vec3 refr = vec3(
    sampleBack(vUv + offUv + chroma).r,
    sampleBack(vUv + offUv).g,
    sampleBack(vUv + offUv - chroma).b
  );

  // Dichroic glass: a cool tint, a fresnel rim and an accent glint along the bevel.
  float fres = pow(edge, 2.4);
  vec3 glass = refr * vec3(0.90, 0.98, 1.02) + vec3(0.10, 0.15, 0.18) * fres;
  float glint = exp(-pow((q.y + halfSize.y * 0.55) * 42.0, 2.0)) * 0.20;
  glass += vec3(0.75, 0.86, 0.92) * glint;
  glass += uAccent * edge * 0.16 * (0.5 + 0.5 * sin(uTime * 0.7 + q.x * 30.0));

  vec3 col = mix(base, glass, inside);
  float border = smoothstep(0.012, 0.0, abs(d + 0.007));
  col = mix(col, vec3(0.055, 0.070, 0.085), border * 0.85);
  gl_FragColor = vec4(max(col, 0.0), 1.0);
}
`;

export const POST_FRAGMENT = `
precision highp float;
varying vec2 vUv;
uniform sampler2D tGlass;
uniform vec2 uRes;
uniform float uTime;
uniform float uVelocity;
float hash(vec2 p) {
  return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
}
vec3 sampleScene(vec2 uv) {
  return texture2D(tGlass, clamp(uv, vec2(0.002), vec2(0.998))).rgb;
}
void main() {
  vec2 c = vUv - 0.5;
  float ab = 0.0022 + min(0.009, abs(uVelocity) * 0.012);
  vec3 col = vec3(
    sampleScene(vUv + c * ab).r,
    sampleScene(vUv).g,
    sampleScene(vUv - c * ab).b
  );

  // A small four-tap bloom around the caustic and the plate glint.
  vec2 px = 1.0 / max(uRes, vec2(1.0));
  vec3 bloom = sampleScene(vUv + vec2(3.5, 2.0) * px)
    + sampleScene(vUv + vec2(-3.0, 2.5) * px)
    + sampleScene(vUv + vec2(2.0, -3.5) * px)
    + sampleScene(vUv + vec2(-2.5, -2.0) * px);
  bloom *= 0.25;
  col += max(bloom - 0.26, 0.0) * 1.35;

  // Vignette and blue-noise-style dither so the dark wall does not band.
  col *= 1.0 - dot(c, c) * 0.62;
  col += (hash(gl_FragCoord.xy + fract(uTime) * 91.7) - 0.5) * 0.012;
  gl_FragColor = vec4(max(col, 0.0), 1.0);
}
`;
