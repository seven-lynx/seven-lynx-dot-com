// The shared shell and reading layer: every page loads this module, and it adds state to markup the
// renderer already printed whole. Nothing here owns a word of content: a browser that never runs this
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
 * Which row an arrow key asks for, as a pure index decision. Left/Right and Up/Down move one row and
 * wrap at the ends; Home and End jump to the first and last row. Any other key returns -1 so the
 * browser keeps its own behaviour.
 */
export function arrowStep(current, length, key) {
  if (!Number.isInteger(length) || length <= 0) return -1;
  const at = Number.isInteger(current) && current >= 0 && current < length ? current : 0;
  if (key === 'ArrowDown' || key === 'ArrowRight') return (at + 1) % length;
  if (key === 'ArrowUp' || key === 'ArrowLeft') return (at - 1 + length) % length;
  if (key === 'Home') return 0;
  if (key === 'End') return length - 1;
  return -1;
}

/**
 * Show one project's preview in the home ledger: only the item whose `data-preview-item` matches
 * the slug stays visible, and only its row carries `data-active`. It returns the slug it showed, so a
 * test can read the answer rather than inspect a DOM.
 */
export function showPreview(rows = [], items = [], slug = '') {
  for (const item of items) {
    if (item.dataset !== undefined) item.hidden = item.dataset.previewItem !== slug;
    else item.hidden = true;
  }
  for (const row of rows) {
    if (row.dataset === undefined) continue;
    if (row.dataset.preview === slug) row.dataset.active = '';
    else delete row.dataset.active;
  }
  return slug;
}

/**
 * Wire the home work index: focus or pointer entry on a row shows its preview, and the arrow keys
 * move focus to the next or previous row without scrolling the page. Every row is an ordinary link,
 * so pointer-only use is not required and a browser with no script keeps the complete ledger.
 */
export function wireWorkIndex({ document } = {}) {
  if (typeof document?.querySelectorAll !== 'function') return null;
  const rows = [...document.querySelectorAll('[data-preview]')];
  if (rows.length === 0) return null;
  const items = [...document.querySelectorAll('[data-preview-item]')];
  const show = (slug) => showPreview(rows, items, slug);
  rows.forEach((row, index) => {
    const activate = () => show(row.dataset?.preview ?? '');
    if (typeof row.addEventListener === 'function') {
      row.addEventListener('focus', activate);
      row.addEventListener('pointerenter', activate);
      row.addEventListener('keydown', (event) => {
        const next = arrowStep(index, rows.length, event?.key);
        if (next === -1 || next === index) return;
        if (typeof event.preventDefault === 'function') event.preventDefault();
        const target = rows[next];
        if (typeof target.focus === 'function') target.focus({ preventScroll: true });
        show(target.dataset?.preview ?? '');
      });
    }
  });
  show(rows[0].dataset?.preview ?? '');
  return { rows, items, show };
}

/**
 * Show one article's state in the home strip: the matching row carries `data-active` and the note
 * beside the list copies that row's date, title and summary into the text the reader sees. It returns
 * the slug it showed.
 */
export function showArticle(rows = [], note = null, slug = '') {
  const chosen = rows.find((row) => row.dataset?.article === slug) ?? rows[0];
  if (chosen === undefined) return '';
  const picked = chosen.dataset?.article ?? '';
  for (const row of rows) {
    if (row.dataset === undefined) continue;
    if (row === chosen) row.dataset.active = '';
    else delete row.dataset.active;
  }
  if (note !== null && note !== undefined && typeof note.querySelector === 'function') {
    const fields = [
      ['[data-article-note-date]', 'articleDate'],
      ['[data-article-note-title]', 'articleTitle'],
      ['[data-article-note-summary]', 'articleSummary'],
    ];
    for (const [selector, key] of fields) {
      const node = note.querySelector(selector);
      if (node !== null && node !== undefined) node.textContent = chosen.dataset?.[key] ?? '';
    }
  }
  return picked;
}

/**
 * Wire the home article strip: focus or pointer entry on a row changes the active row and the note
 * beside it. The rows remain normal article links with their own words, so no script keeps the strip
 * readable.
 */
export function wireArticleStrip({ document } = {}) {
  if (typeof document?.querySelectorAll !== 'function') return null;
  const rows = [...document.querySelectorAll('[data-article]')];
  if (rows.length === 0) return null;
  const note =
    typeof document.querySelector === 'function' ? document.querySelector('[data-article-note]') : null;
  const show = (slug) => showArticle(rows, note, slug);
  rows.forEach((row) => {
    const activate = () => show(row.dataset?.article ?? '');
    if (typeof row.addEventListener === 'function') {
      row.addEventListener('focus', activate);
      row.addEventListener('pointerenter', activate);
    }
  });
  show(rows[0].dataset?.article ?? '');
  return { rows, note, show };
}

/**
 * The page-level wiring every route shares. Each piece is additive and each returns nothing a page
 * depends on to be readable: the header condense state, the home work-index preview and the home
 * article strip. Reading progress, the active contents rail and disclosure live here too once the
 * article and work pages carry them.
 */
export function wireSite({ document, win } = {}) {
  return {
    header: wireHeader({ document, win }),
    work: wireWorkIndex({ document }),
    articles: wireArticleStrip({ document }),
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
