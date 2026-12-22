// The shared shell and reading layer: every page loads this module, and it adds state to markup the
// server already printed whole. Nothing here owns a word of content: a browser that never runs this
// file keeps every link, heading, list and article, and the controls that depend on it stay hidden
// until the script marks its block ready.
//
// The module takes the document and a window-like object as arguments rather than reaching for the
// globals, so `test/interactions.test.js` can drive the same code over a small fake document in
// Node. The browser entry at the foot is the one place the globals are read.

/** Scroll distance, in CSS pixels, at which the sticky header takes its condensed state. */
export const CONDENSED_AT = 24;

/**
 * The header state for one scroll position, as a pure decision: `true` once the page has moved past
 * the top, `false` at rest. The renderer prints the full header, so false is the no-JS base state.
 */
export function isCondensed(top) {
  return Number(top ?? 0) > CONDENSED_AT;
}

/**
 * Wire the sticky header: it condenses at the top edge and reveals the section label the header
 * already carries. No animation API is started here - the stylesheet transitions padding inside the
 * reduced-motion guard, so a reader who asked for less motion still gets the state without movement.
 */
export function wireHeader({ document, win } = {}) {
  if (typeof document?.querySelector !== 'function') return null;
  const header = document.querySelector('.site-header');
  if (header === null || header === undefined) return null;
  let current = null;
  const update = () => {
    const next = isCondensed(win?.scrollY);
    if (next === current) return current;
    current = next;
    if (header.dataset === undefined) header.dataset = {};
    if (next) header.dataset.condensed = '';
    else delete header.dataset.condensed;
    return current;
  };
  update();
  if (typeof win?.addEventListener === 'function') {
    win.addEventListener('scroll', update, { passive: true });
  }
  return update;
}

/**
 * The page-level wiring every route shares. Later segments extend this function with the work-index
 * preview, article-strip state, reading progress and contents rail; each is additive and each returns
 * nothing a page depends on to be readable.
 */
export function wireSite({ document, win } = {}) {
  return {
    header: wireHeader({ document, win }),
  };
}

// Run in a browser, not imported. A document without a header still returns quietly.
if (
  typeof document === 'object' &&
  document !== null &&
  typeof window === 'object' &&
  window !== null
) {
  wireSite({ document, win: window });
}
