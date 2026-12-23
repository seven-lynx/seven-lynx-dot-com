// The scene director: a pure function from the bench's data, quality tier and pointer to the
// uniforms both arms read. The pattern is bosun's `orrery.js` written out for a WebGL stage:
// state in, params out, no scene graph or browser object in sight, so `node:test` can prove it.

/** The three passes one WebGL frame draws, in order. */
export const PASS_COUNT = 3;
export const PASS_NAMES = Object.freeze(['back', 'refraction', 'post']);

/** The golden isometric azimuth the reduced-motion poster locks to, in radians (32 degrees). */
export const POSTER_AZIMUTH = (32 * Math.PI) / 180;

/** The quality tiers the red team asked for: DPR capped at 1.75 desktop and 1.25 on a narrow screen. */
export const TIERS = Object.freeze({
  desktop: Object.freeze({ dprCap: 1.75, ringTicks: 72, rayCount: 18 }),
  mobile: Object.freeze({ dprCap: 1.25, ringTicks: 48, rayCount: 10 }),
});

/** The tier for a viewport width and device pixel ratio: mobile under 768 px, desktop at or above. */
export function tierFor(width, dpr = 1) {
  const mobile = Number(width) < 768;
  const tier = mobile ? TIERS.mobile : TIERS.desktop;
  return {
    name: mobile ? 'mobile' : 'desktop',
    dprCap: tier.dprCap,
    pixelRatio: Math.min(Math.max(1, Number(dpr) || 1), tier.dprCap),
    ringTicks: tier.ringTicks,
    rayCount: tier.rayCount,
  };
}

/**
 * What one frame draws for a selected project, a pointer offset and a pointer velocity.
 * `pointer` is the spring state (-0.6..0.6, -0.35..0.35); `velocity` is the spring speed that
 * widens the chromatic spread and the post aberration.
 */
export function sceneFor({ items = [], selected = 0, pointer = { x: 0, y: 0 }, velocity = 0, slide = 0 } = {}) {
  const count = Math.max(1, items.length);
  const index = Math.min(count - 1, Math.max(0, Math.round(Number(selected) || 0)));
  const item = items[index] ?? {};
  const spread = 0.008 + Math.min(0.055, Math.abs(Number(velocity) || 0) * 0.02);
  return {
    index,
    id: item.id ?? '',
    accent: item.accent ?? '',
    focal: Number(item.focal) || 1.4,
    azimuth: POSTER_AZIMUTH + (Number(pointer.x) || 0) * 0.7 + (Number(slide) || 0) * 0.6,
    elevation: (Number(pointer.y) || 0) * 0.9,
    spread,
    slide: Math.min(1, Math.max(0, Number(slide) || 0)),
  };
}

/** The baselines a measurement reports: p50, p95, mean and max of a sample list. */
export function summarize(samples = []) {
  const values = samples.filter((value) => Number.isFinite(value)).sort((left, right) => left - right);
  if (values.length === 0) return { count: 0, p50: 0, p95: 0, mean: 0, max: 0 };
  const at = (ratio) => values[Math.min(values.length - 1, Math.floor((values.length - 1) * ratio))];
  const mean = values.reduce((sum, value) => sum + value, 0) / values.length;
  return { count: values.length, p50: at(0.5), p95: at(0.95), mean, max: values[values.length - 1] };
}
