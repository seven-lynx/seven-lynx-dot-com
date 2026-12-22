// The one client script in this tree, and the only thing a browser runs: it takes the words a reader
// typed, keeps the entries of `dist/search-index.json` that match, and shows the cards those entries
// link to. Search is one generated index read by one small script, and a second script is a decision
// rather than an install - so this file is the whole of the client side, and it belongs to
// `03-discovery/02`.
//
// Two halves, and the split is the point. `findEntries` is the rule: which entries a query keeps. It
// takes the index it is handed, reads no clock and touches no DOM, so `test/search.test.js` proves it
// the way it proves `src/search.js`. `wire` is the plumbing: it reads the page it is given, calls the
// rule, and sets `hidden` on the cards that fell out. Both seams are arguments - the document and the
// loader - because a module under `src/` takes the tree it works on as an argument rather than reaching
// for a global (`javascript-best-practices` section 2), and because a test that has to open a socket is
// a test nobody runs.
//
// The card is not re-rendered. The page already printed every article, and a match only decides which of
// those cards a reader still sees, so a result cannot say something the page does not - the reason
// `03-discovery/01` built the index from the pages the build had already read. A reader whose browser
// never runs this file keeps the whole list: the controls carry `data-search` and the sheet hides them
// until `wire` sets `data-ready`, so nobody meets a field that does nothing.
//
// Ranking is scored here rather than in a library: a query word matches a token at a word start, so
// "art" finds "article" and never "start" or "part", and a title carries more weight than a tag, a
// tag more than a summary and the body least. Every word still has to match (AND), equal scores keep
// the order the page printed, and a search that narrows the list re-orders the cards it keeps so the
// title match is first. No excerpt is cut out of the body text: the card's own summary is the one
// sentence the page stands behind.

/**
 * The words a text is made of: lowercase runs of letters and digits, so case is not a decision a
 * reader makes and punctuation splits `one-step` into `one` and `step`. Every part is coerced,
 * because an entry is JSON read from a file and a field that arrived as `null` must not throw.
 */
function tokens(text) {
  return String(text ?? '')
    .toLowerCase()
    .match(/[a-z0-9]+/g) ?? [];
}

/** The words a query is made of, in the same shape an entry's fields are read. */
export function words(query) {
  return tokens(query);
}

/**
 * The weight one field carries: a title is the strongest evidence, then a tag, then the summary, then
 * the body. An exact token counts twice a prefix, so a title that says the word beats one that only
 * starts with it.
 */
const FIELD_WEIGHTS = [
  ['title', 8],
  ['tags', 5],
  ['summary', 3],
  ['text', 1],
];

/** The four fields of one entry as token lists, read once for a query. */
function fieldTokens(entry) {
  const tags = Array.isArray(entry?.tags) ? entry.tags.join(' ') : '';
  return {
    title: tokens(entry?.title),
    tags: tokens(tags),
    summary: tokens(entry?.summary),
    text: tokens(entry?.text),
  };
}

/**
 * One entry's score for a query's words, or 0 when any word matches nothing. A word matches a token
 * at a word start: `art` finds `art` and `article` and never `start` or `part`. Every word has to
 * match, because two words are a narrowing and a search that widened them would answer with the list
 * it started from.
 */
function scoreEntry(entry, wanted) {
  const fields = fieldTokens(entry);
  let score = 0;
  for (const word of wanted) {
    let best = 0;
    for (const [name, weight] of FIELD_WEIGHTS) {
      for (const token of fields[name]) {
        if (token === word) best = Math.max(best, weight * 2);
        else if (token.startsWith(word)) best = Math.max(best, weight);
      }
    }
    if (best === 0) return 0;
    score += best;
  }
  return score;
}

/**
 * The entries a reader is asking for, ranked: the tag they chose, then every word they typed matched
 * at a word start in title, tags, summary or body, scored with the title boost in FIELD_WEIGHTS.
 * Equal scores keep the order the index carried, so an empty query is the listing's own order.
 *
 * `tag` is the value of the radio the page prints, and `''` is the choice called All - the same
 * abbreviation `url()` uses for the root, so a control with nothing chosen filters nothing.
 */
export function findEntries(entries = [], { q = '', tag = '' } = {}) {
  const wanted = words(q);
  const chosen = String(tag ?? '');
  const scored = [];
  [].concat(entries ?? []).forEach((entry, order) => {
    if (entry === null || typeof entry !== 'object') return;
    if (chosen !== '' && !(Array.isArray(entry.tags) && entry.tags.includes(chosen))) return;
    if (wanted.length === 0) {
      scored.push({ entry, score: 0, order });
      return;
    }
    const score = scoreEntry(entry, wanted);
    if (score > 0) scored.push({ entry, score, order });
  });
  scored.sort((a, b) => b.score - a.score || a.order - b.order);
  return scored.map(({ entry }) => entry);
}

/** The page a listing prints its controls into, and the elements `wire` reads inside and beside it. */
const CONTROLS = '[data-search]';
const FIELD = '[data-field]';
const CHOICE = '[data-tag]';
const CARD = '[data-url]';
const COUNT = '[data-count]';
const TOTAL = '[data-total]';
const EMPTY = '[data-empty]';


/** The query string's `q` and `tag` as the two words the controls read. */
export function stateFromSearch(search = '') {
  const params = new URLSearchParams(String(search ?? ''));
  return { q: params.get('q') ?? '', tag: params.get('tag') ?? '' };
}

/** One listing address with `q` and `tag` set only when they are non-empty. */
export function urlWithState(href, { q = '', tag = '' } = {}) {
  let url;
  try {
    url = new URL(String(href ?? ''), 'http://localhost/');
  } catch {
    url = new URL('http://localhost/');
  }
  const params = new URLSearchParams(url.search);
  if (q === '') params.delete('q');
  else params.set('q', q);
  if (tag === '') params.delete('tag');
  else params.set('tag', tag);
  const query = params.toString();
  return `${url.pathname}${query === '' ? '' : `?${query}`}${url.hash}`;
}

/**
 * The listing wired to the index: `load` is asked for the path the page names, the field and the
 * radios are listened to, and every card is shown or hidden by whether its `data-url` survived the
 * rule. The count and the total are the two numbers the page prints around them, and the empty state
 * is the paragraph the page printed `hidden` - revealed only when nothing matched, so a reader with
 * results never reads a sentence about having none.
 *
 * The URL is the listing's second state: `q` and `tag` are read from the address the page arrived
 * at and written back with `history.replaceState` while typing and `history.pushState` when a tag
 * changes, so a filtered view is copyable, bookmarkable and restorable with Back/Forward. `location`,
 * `history` and `win` are arguments with the browser globals as defaults, so Node tests drive the
 * same code over fakes and a page without a URL keeps the complete list.
 *
 * It returns the entries it kept, which is what makes the wiring provable without a browser: a test
 * hands it a document and a loader and reads the answer. A page that prints no controls gets `null`
 * and no wiring at all, because the Work index is a list short enough to read and this script is not
 * loaded there either.
 */
export async function wire({
  document,
  load,
  location = globalThis.location,
  history = globalThis.history,
  win = globalThis.window,
} = {}) {
  if (typeof document?.querySelector !== 'function' || typeof load !== 'function') {
    throw new TypeError('wire: takes a document to read and a loader to ask for the index');
  }
  const page = document.querySelector(CONTROLS);
  if (page === null || page === undefined) return null;
  const { entries = [] } = (await load(page.dataset?.index)) ?? {};

  const field = page.querySelector(FIELD);
  const choices = [...page.querySelectorAll(CHOICE)];
  const cards = [...document.querySelectorAll(CARD)];
  const count = document.querySelector(COUNT);
  const total = document.querySelector(TOTAL);
  const empty = document.querySelector(EMPTY);

  const show = () => {
    const checked = choices.find((choice) => choice.checked);
    const found = findEntries(entries, {
      q: field === null || field === undefined ? '' : field.value,
      tag: checked === undefined ? '' : checked.value,
    });
    const kept = new Set(found.map(({ url }) => url));
    for (const card of cards) card.hidden = !kept.has(card.dataset?.url);
    const byUrl = new Map(cards.map((card) => [card.dataset?.url, card]));
    const parent = cards[0]?.parentNode;
    if (
      parent !== undefined &&
      parent !== null &&
      typeof parent.appendChild === 'function' &&
      cards.every((card) => card.parentNode === parent)
    ) {
      for (const card of cards) if (!kept.has(card.dataset?.url)) parent.appendChild(card);
      for (const { url } of found) {
        const card = byUrl.get(url);
        if (card !== undefined) parent.appendChild(card);
      }
    }
    if (count !== null && count !== undefined) count.textContent = String(found.length);
    if (total !== null && total !== undefined) total.textContent = String(cards.length);
    if (empty !== null && empty !== undefined) empty.hidden = found.length > 0;
    return found;
  };

  const read = () => {
    if (location === null || location === undefined) return;
    const { q, tag } = stateFromSearch(location.search);
    if (field !== null && field !== undefined) field.value = q;
    if (tag === '') return;
    let matched = false;
    for (const choice of choices) {
      const on = choice.value === tag;
      choice.checked = on;
      if (on) matched = true;
    }
    if (!matched) {
      const all = choices.find((choice) => choice.value === '');
      if (all !== undefined) all.checked = true;
    }
  };

  const write = (method) => {
    if (location === null || location === undefined) return;
    if (history === null || history === undefined || typeof history[method] !== 'function') return;
    const checked = choices.find((choice) => choice.checked);
    const href = urlWithState(
      typeof location.href === 'string' && location.href !== '' ? location.href : 'http://localhost/',
      {
        q: field === null || field === undefined ? '' : field.value,
        tag: checked === undefined ? '' : checked.value,
      },
    );
    history[method](null, '', href);
  };

  read();
  page.dataset.ready = '';
  if (field !== null && field !== undefined) {
    field.addEventListener('input', () => {
      show();
      write('replaceState');
    });
  }
  for (const choice of choices) {
    choice.addEventListener('change', () => {
      show();
      write('pushState');
    });
  }
  if (typeof win?.addEventListener === 'function') {
    win.addEventListener('popstate', () => {
      read();
      show();
    });
  }
  return show();
}

/** The loader the browser gets: one same-origin request for the file the build wrote. */
export function fromFetch(fetch, href) {
  return fetch(href).then((response) => response.json());
}

// Run in a browser, not imported - the guard `src/build.js` uses for its own command line, used here
// for the one thing that has to happen on load. A rejected request leaves the page as it was parsed:
// `data-ready` is never set, so the sheet keeps the controls hidden and the list whole.
if (typeof document === 'object' && document !== null) {
  wire({ document, load: (href) => fromFetch(fetch, href) }).catch(() => {
    // The index did not arrive. The list is still every page, and no control pretends otherwise.
  });
}
