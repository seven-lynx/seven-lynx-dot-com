// Damped spring for the caustic bench pointer gimbal.
//
// The rule from the Heliostat direction: outer rings track the pointer with heavy inertia
// (stiffness 60, damping 18, mass 2.4) so a fast sweep lags and settles with a subtle
// micro-oscillation instead of a cartoon bounce. One integrator, sub-stepped at 1/120 s so a
// long frame (a hidden tab returning, a slow first paint) cannot make the spring explode.

export const SPRING = Object.freeze({ stiffness: 60, damping: 18, mass: 2.4 });

/** The largest step one frame may advance, in seconds. Hidden tabs and resume use the same cap. */
export const MAX_DELTA = 0.05;

/** The sub-step the semi-implicit integrator runs at, in seconds. */
const SUBSTEP = 1 / 120;

/** One spring at rest on its origin, carrying the stiffness, damping and mass the direction names. */
export function createSpring(overrides = {}) {
  return { x: 0, v: 0, target: 0, ...SPRING, ...overrides };
}

/**
 * Advance one spring by `dt` seconds toward `target` (or its current target when none is passed).
 * Semi-implicit Euler, sub-stepped and capped, so the result depends on time and not on frame rate.
 */
export function stepSpring(spring, dt, target) {
  if (target !== undefined) spring.target = Number(target) || 0;
  const step = Math.min(MAX_DELTA, Math.max(0, Number(dt) || 0));
  let remaining = step;
  while (remaining > 1e-9) {
    const h = Math.min(SUBSTEP, remaining);
    const force = -spring.stiffness * (spring.x - spring.target) - spring.damping * spring.v;
    spring.v += (force / spring.mass) * h;
    spring.x += spring.v * h;
    remaining -= h;
  }
  return spring.x;
}
