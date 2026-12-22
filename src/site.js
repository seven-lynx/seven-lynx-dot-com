// Shared shell and reading layer: additive state over markup the renderer printed whole.

export const CONDENSED_AT = 24;

/** Whether a scroll position has passed the header threshold. */
export function isCondensed(top) {
  return Number(top ?? 0) > CONDENSED_AT;
}

/** Wire the sticky header condensed state. */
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

/** The row an arrow key asks for, wrapping at the ends; -1 for other keys. */
export function arrowStep(current, length, key) {
  if (!Number.isInteger(length) || length <= 0) return -1;
  const at = Number.isInteger(current) && current >= 0 && current < length ? current : 0;
  if (key === 'ArrowDown' || key === 'ArrowRight') return (at + 1) % length;
  if (key === 'ArrowUp' || key === 'ArrowLeft') return (at - 1 + length) % length;
  if (key === 'Home') return 0;
  if (key === 'End') return length - 1;
  return -1;
}

/** Whether a Work row survives a filter chip. */
export function workFilterMatches(row, filter) {
  if (filter === undefined || filter === null || filter === '' || filter === 'all') return true;
  const data = row?.dataset ?? {};
  return data.status === filter || data.type === filter;
}

/** Wire the Work index filter chips, live count and preview fallback. */
export function wireWorkFilter({ document } = {}) {
  if (typeof document?.querySelectorAll !== 'function') return null;
  const buttons = [...document.querySelectorAll('[data-work-filter]')];
  const rows = [...document.querySelectorAll('[data-work-row]')];
  if (buttons.length === 0 || rows.length === 0) return null;
  const find = (selector) => (typeof document.querySelector === 'function' ? document.querySelector(selector) : null);
  const controls = find('[data-work-controls]');
  const count = find('[data-work-count]');
  const items = [...document.querySelectorAll('[data-preview-item]')];
  if (controls?.dataset !== undefined) controls.dataset.ready = '';
  const setFilter = (filter) => {
    let visible = 0;
    let first = '';
    for (const row of rows) {
      const show = workFilterMatches(row, filter);
      row.hidden = !show;
      const holder = typeof row.closest === 'function' ? row.closest('li') : null;
      if (holder !== null && holder !== undefined) holder.hidden = !show;
      if (show) {
        visible += 1;
        if (first === '') first = row.dataset?.preview ?? '';
      }
    }
    for (const button of buttons) {
      const on = (button.dataset?.workFilter ?? '') === filter;
      if (typeof button.setAttribute === 'function') button.setAttribute('aria-pressed', on ? 'true' : 'false');
      if (button.dataset !== undefined) {
        if (on) button.dataset.active = '';
        else delete button.dataset.active;
      }
    }
    if (count !== null && count !== undefined) count.textContent = String(visible);
    if (items.length > 0) showPreview(rows, items, first);
    return visible;
  };
  for (const button of buttons) {
    if (typeof button.addEventListener === 'function') {
      button.addEventListener('click', () => setFilter(button.dataset?.workFilter ?? 'all'));
    }
  }
  setFilter('all');
  return { buttons, rows, setFilter };
}

/** Show one project preview and mark its row active. */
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

/** Wire the work index preview, focus and arrow-key movement. */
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

/** Show one article row and update the strip note. */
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

/** Wire the article strip focus and pointer state. */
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

/** The reading-progress ratio, clamped between 0 and 1. */
export function readingProgress(scrolled = 0, total = 0, view = 0) {
  const distance = Number(total) - Number(view);
  if (!Number.isFinite(distance) || distance <= 0) return 0;
  return Math.min(1, Math.max(0, Number(scrolled) / distance));
}

/** Wire the 2px article progress rule. */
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

/** Wire the article contents rail active link. */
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

/** Mirror native details open state onto data-open. */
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

/** Wire every route's additive pieces. */
export function wireSite({ document, win } = {}) {
  return {
    header: wireHeader({ document, win }),
    work: wireWorkIndex({ document }),
    articles: wireArticleStrip({ document }),
    progress: wireReadingProgress({ document, win }),
    contents: wireContents({ document, win }),
    disclosure: wireDisclosure({ document }),
    filter: wireWorkFilter({ document }),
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
