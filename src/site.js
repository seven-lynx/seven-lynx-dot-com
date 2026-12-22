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
 * The reading-progress ratio for one scroll position, as a pure number clamped between 0 and 1. A
 * page no taller than its viewport has no distance to travel and reads as 0 rather than dividing by
 * zero.
 */
export function readingProgress(scrolled = 0, total = 0, view = 0) {
  const distance = Number(total) - Number(view);
  if (!Number.isFinite(distance) || distance <= 0) return 0;
  return Math.min(1, Math.max(0, Number(scrolled) / distance));
}

/**
 * Wire the 2px article progress rule: the element stays hidden until this function marks it ready,
 * then a scroll or resize writes the ratio into `--reading-progress` for the sheet's scaleX. It is
 * decorative and aria-hidden, so a reader without the script loses nothing.
 */
export function wireReadingProgress({ document, win } = {}) {
  if (typeof document?.querySelector !== 'function') return null;
  const bar = document.querySelector('[data-reading-progress]');
  if (bar === null || bar === undefined) return null;
  if (bar.dataset === undefined) bar.dataset = {};
  bar.dataset.ready = '';
  const update = () => {
    const scrolled = Number(win?.scrollY ?? 0);
    const total = Number(document.documentElement?.scrollHeight ?? 0);
    const view = Number(win?.innerHeight ?? 0);
    const ratio = readingProgress(scrolled, total, view);
    if (typeof bar.style?.setProperty === 'function') bar.style.setProperty('--reading-progress', String(ratio));
    return ratio;
  };
  update();
  if (typeof win?.addEventListener === 'function') {
    win.addEventListener('scroll', update, { passive: true });
    win.addEventListener('resize', update, { passive: true });
  }
  return update;
}

/**
 * Wire the article contents rail: the link whose section has passed the reading line (120px down
 * from the viewport top) is the active one, and the rest drop their mark. The links remain normal
 * fragment links, so a browser with no script still jumps to every section.
 */
export function wireContents({ document, win } = {}) {
  if (typeof document?.querySelector !== 'function') return null;
  const toc = document.querySelector('.toc');
  if (toc === null || toc === undefined || typeof toc.querySelectorAll !== 'function') return null;
  const links = [...toc.querySelectorAll('a[href^="#"]')];
  if (links.length === 0) return null;
  const entries = links
    .map((link) => {
      const href = typeof link.getAttribute === 'function' ? link.getAttribute('href') : link.href;
      const id = String(href ?? '').startsWith('#') ? String(href).slice(1) : '';
      const target =
        id !== '' && typeof document.getElementById === 'function' ? document.getElementById(id) : null;
      return { link, id, target };
    })
    .filter(({ id }) => id !== '');
  if (entries.length === 0) return null;
  const update = () => {
    let active = entries[0].id;
    for (const entry of entries) {
      let top = null;
      if (typeof entry.target?.getBoundingClientRect === 'function') {
        top = entry.target.getBoundingClientRect().top;
      } else if (typeof entry.target?.offsetTop === 'number') {
        top = entry.target.offsetTop;
      }
      if (top !== null && top <= 120) active = entry.id;
    }
    for (const entry of entries) {
      const on = entry.id === active;
      if (entry.link.dataset !== undefined) {
        if (on) entry.link.dataset.active = '';
        else delete entry.link.dataset.active;
      }
      if (typeof entry.link.setAttribute === 'function') {
        if (on) entry.link.setAttribute('aria-current', 'location');
      }
      if (!on && typeof entry.link.removeAttribute === 'function') {
        entry.link.removeAttribute('aria-current');
      }
    }
    return active;
  };
  update();
  if (typeof win?.addEventListener === 'function') {
    win.addEventListener('scroll', update, { passive: true });
    win.addEventListener('resize', update, { passive: true });
  }
  return { links, update };
}

/**
 * Mirror the native `<details>` open state onto `data-open` so the sheet can mark an open work
 * row's quick look. The element already opens with Enter/Space and needs no script; this only adds
 * the visual hook and does not hide or reveal any words itself.
 */
export function wireDisclosure({ document } = {}) {
  if (typeof document?.querySelectorAll !== 'function') return null;
  const items = [...document.querySelectorAll('details.disclosure')];
  if (items.length === 0) return null;
  for (const item of items) {
    if (item.dataset === undefined) item.dataset = {};
    const mirror = () => {
      if (item.open) item.dataset.open = '';
      else delete item.dataset.open;
    };
    mirror();
    if (typeof item.addEventListener === 'function') item.addEventListener('toggle', mirror);
  }
  return items;
}

/**
 * The page-level wiring every route shares. Each piece is additive and each returns nothing a page
 * depends on to be readable: the header condense state, the home work-index preview, the home
 * article strip, the article progress rule and contents rail, and the work quick-look mirror.
 */
export function wireSite({ document, win } = {}) {
  return {
    header: wireHeader({ document, win }),
    work: wireWorkIndex({ document }),
    articles: wireArticleStrip({ document }),
    progress: wireReadingProgress({ document, win }),
    contents: wireContents({ document, win }),
    disclosure: wireDisclosure({ document }),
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
