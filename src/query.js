// The one client script in this tree, and the only thing a browser runs: it takes the words a reader
// typed, keeps the entries of `dist/search-index.json` that match, and shows the cards those entries
// link to. `docs/plan.md` section 12 makes search one generated index read by one small script, and
// `.clinerules/00-core.md` section 5 makes a second script a decision for the plan rather than an
// install - so this file is the whole of the client side, and it belongs to `03-discovery/02`.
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
// What this is not. No history, no ranking and no scoring: the order a match is shown in is the order
// the page printed, because that is section 8's order and a search that re-ordered it would be a second
// listing. No excerpt is cut out of the body text: the card's own summary is the one sentence the page
// stands behind.

/** The words a query is made of: case is not a decision a reader makes, so it is folded away here. */
export function words(query) {
  return String(query ?? '')
    .toLowerCase()
    .split(/\s+/)
    .filter((word) => word !== '');
}

/**
 * One entry as the text a query is matched against - the four things section 12 indexes, joined, so a
 * word in a tag and a word in the body are the same evidence. Every part is coerced, because an entry
 * is JSON read from a file and a field that arrived as `null` is a match that must not throw.
 */
function haystack(entry) {
  const tags = Array.isArray(entry?.tags) ? entry.tags.join(' ') : '';
  return [entry?.title, entry?.summary, tags, entry?.text]
    .map((part) => String(part ?? ''))
    .join(' ')
    .toLowerCase();
}

/**
 * The entries a reader is asking for: the tag they chose, and every word they typed, each appearing
 * somewhere in the entry. Every word rather than any word, because two words are a narrowing and a
 * search that widened them is a search that answers with the list it started from.
 *
 * `tag` is the value of the radio the page prints, and `''` is the choice called All - the same
 * abbreviation `url()` uses for the root, so a control with nothing chosen filters nothing.
 */
export function findEntries(entries = [], { q = '', tag = '' } = {}) {
  const wanted = words(q);
  const chosen = String(tag ?? '');
  return [].concat(entries ?? []).filter((entry) => {
    if (entry === null || typeof entry !== 'object') return false;
    if (chosen !== '' && !(Array.isArray(entry.tags) && entry.tags.includes(chosen))) return false;
    if (wanted.length === 0) return true;
    const text = haystack(entry);
    return wanted.every((word) => text.includes(word));
  });
}

/** The page a listing prints its controls into, and the elements `wire` reads inside and beside it. */
const CONTROLS = '[data-search]';
const FIELD = '[data-field]';
const CHOICE = '[data-tag]';
const CARD = '[data-url]';
const COUNT = '[data-count]';
const TOTAL = '[data-total]';
const EMPTY = '[data-empty]';


/**
 * The listing wired to the index: `load` is asked for the path the page names, the field and the
 * radios are listened to, and every card is shown or hidden by whether its `data-url` survived the
 * rule. The count and the total are the two numbers the page prints around them, and the empty state
 * is the paragraph the page printed `hidden` - revealed only when nothing matched, so a reader with
 * results never reads a sentence about having none.
 *
 * It returns the entries it kept, which is what makes the wiring provable without a browser: a test
 * hands it a document and a loader and reads the answer. A page that prints no controls gets `null`
 * and no wiring at all, because the Work index is a list short enough to read and this script is not
 * loaded there either.
 */
export async function wire({ document, load } = {}) {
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
    if (count !== null && count !== undefined) count.textContent = String(found.length);
    if (total !== null && total !== undefined) total.textContent = String(cards.length);
    if (empty !== null && empty !== undefined) empty.hidden = found.length > 0;
    return found;
  };

  page.dataset.ready = '';
  if (field !== null && field !== undefined) field.addEventListener('input', show);
  for (const choice of choices) choice.addEventListener('change', show);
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
