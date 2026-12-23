// The frame lifecycle both bench arms share: one rAF loop, a paused state, visibility pause, and
// the reduced-motion contract - draw one static poster frame, stop the loop, draw one more frame
// when the selected project changes. The clock and scheduler are injected, so the suite proves
// every row the red team asked for without a browser.

/** The largest delta one frame may advance, in seconds. */
export const MAX_FRAME_DELTA = 0.05;

/**
 * `render` is called with `{ index, dt, reduced }` for every frame actually drawn. `framesRendered`
 * is the count the browser tests read. `select()` is a no-op while paused; under reduced motion it
 * draws the one new static frame, and under motion the running loop picks up the new target.
 */
export function createStageController({
  reducedMotion = false,
  render = () => {},
  requestFrame = () => 0,
  cancelFrame = () => {},
  now = () => 0,
} = {}) {
  let reduced = Boolean(reducedMotion);
  let paused = false;
  let hidden = false;
  let running = false;
  let frameId = null;
  let last = null;
  let frames = 0;
  let lastDelta = 0;

  const paint = (dt) => {
    const capped = Math.min(MAX_FRAME_DELTA, Math.max(0, Number(dt) || 0));
    lastDelta = capped;
    render({ index: frames, dt: capped, reduced });
    frames += 1;
  };

  const stop = () => {
    running = false;
    if (frameId !== null) cancelFrame(frameId);
    frameId = null;
  };

  const tick = (timestamp) => {
    if (!running) return;
    frameId = null;
    const time = typeof timestamp === 'number' ? timestamp : now();
    const delta = last === null ? 0 : (time - last) / 1000;
    last = time;
    paint(delta);
    if (running && !paused && !hidden && !reduced) frameId = requestFrame(tick);
  };

  const start = () => {
    if (running || paused || hidden || reduced) return;
    running = true;
    last = null;
    frameId = requestFrame(tick);
  };

  // The poster frame is always the first paint: a reader who asked for less motion gets one
  // finished frame immediately, and a loop with motion starts after it.
  paint(0);
  if (!reduced) start();

  return {
    get framesRendered() {
      return frames;
    },
    get lastDelta() {
      return lastDelta;
    },
    get paused() {
      return paused;
    },
    get hidden() {
      return hidden;
    },
    get reducedMotion() {
      return reduced;
    },
    get running() {
      return running;
    },
    select() {
      if (paused) return false;
      if (reduced) paint(0);
      return true;
    },
    setPaused(next) {
      paused = Boolean(next);
      if (paused) stop();
      else start();
      return paused;
    },
    setHidden(next) {
      hidden = Boolean(next);
      if (hidden) stop();
      else {
        last = null;
        start();
      }
      return hidden;
    },
    setReducedMotion(next) {
      const value = Boolean(next);
      if (value === reduced) return reduced;
      reduced = value;
      if (reduced) {
        stop();
        paint(0);
      } else {
        start();
      }
      return reduced;
    },
    refresh() {
      if (!running) paint(0);
    },
    dispose() {
      stop();
    },
  };
}
