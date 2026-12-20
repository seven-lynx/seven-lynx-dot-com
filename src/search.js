// The index search reads, and nothing that runs in a browser. `searchIndex` takes the pages the build
// read and returns `{ entries }`, one entry per page in `content/projects/` and `content/articles/`,
// because `docs/plan.md` section 12 makes search one generated JSON index of titles, summaries, tags
// and body text - no index service, and no network call at page load.
//
// An entry is `{ kind, title, url, summary, tags, text }`. The first four are what section 12 names,
// `kind` is which route the page belongs to, and `url` is the link the page's own card prints. `kind` is
// load-bearing rather than decorative: it is `work` or `articles`, the words the two routes are served
// at, and `url()` builds `url` from the same word - so a result cannot point somewhere the card beside
// it does not, and section 14's "filter by `Work` or `Articles`" is that field when `03-discovery/02`
// writes the control.
//
// `text` is the body's words with the markup gone, and it comes from `marked`'s lexer - the library
// that renders the page, at the version `package.json` pins - rather than from a regular expression
// that strips markdown. A second reader of one body is a second answer to what the page says, and the
// one that is wrong shows up as a result quoting `##` at a reader. A fenced code block and raw HTML
// contribute nothing: a result that quotes a program is a result a reader scrolls past, and the prose a
// article teaches is the part a search can match.
//
// What this is not, and which step owns it. The rule that decides which entries a query keeps, and the
// wiring that shows the cards, are `src/query.js` and `03-discovery/02`'s: they read this file's shape
// instead of inventing one beside it. `status`, `type` and `published` are still not carried, and the
// step that chose the filter is the one that decided it: the articles are filtered by `tags`, which this
// file already indexes, and the work is six cards with no filter at all, so a field with no consumer
// never arrived.

import { Marked } from 'marked';

import { RenderError, list, url, word } from './render.js';

/** The one markdown reader, so the tokens a page's text comes from are the ones its own page prints. */
const MARKED = new Marked();

/** The two routes the index carries, as the paths they are served at: `kind` and `url` are one decision. */
const WORK = 'work';
const ARTICLES = 'articles';

/** A token that is not the page's prose: whitespace, a fenced block, and raw HTML. */
const SKIPPED = new Set(['space', 'code', 'html']);

/**
 * A page's body as the words a search can match: every inline token walked to its leaves, one space
 * between them, and every run of whitespace folded to one so a line break in the file is not a result
 * that reads double-spaced.
 *
 * The walk is the same shape for every page because `marked` gives every page the same tokens: a
 * container carries `tokens`, a list carries `items`, a table carries `header` and `rows`, and a leaf
 * carries `text`. So a heading, a paragraph, a list item, a table cell, a blockquote and a code span all
 * contribute, one word at a time, and a token this file has not met contributes nothing rather than
 * throwing: an index missing one table is a gap a search can survive, and a build that stops on a token
 * type is a site nobody publishes.
 */
export function plainText(body) {
  const found = [];
  const walk = (nodes) => {
    for (const node of [].concat(nodes ?? [])) {
      if (node === null || typeof node !== 'object') continue;
      if (SKIPPED.has(node.type)) continue;
      if (Array.isArray(node.tokens) && node.tokens.length > 0) {
        walk(node.tokens);
        continue;
      }
      if (Array.isArray(node.items)) {
        walk(node.items);
        continue;
      }
      if (Array.isArray(node.header) || Array.isArray(node.rows)) {
        walk([...(node.header ?? []), ...(node.rows ?? []).flat()]);
        continue;
      }
      if (typeof node.text === 'string' && node.text !== '') found.push(node.text);
    }
  };
  walk(MARKED.lexer(String(body ?? '')));
  return found.join(' ').replace(/\s+/g, ' ').trim();
}

/**
 * One page as one entry. Every field is read through `src/render.js`'s `word` and `list`, so a page the
 * renderer would refuse is refused here in the same words - the build stops before any file is written
 * and the message names the file and the key, whether the page was refused on its way to a card or on
 * its way into the index.
 */
function entry(page, kind, base) {
  if (page?.file === undefined) {
    throw new RenderError(
      'searchIndex: the page carries no `file`, and a refusal has to say where to fix it',
    );
  }
  const slug = word(page, 'slug', 'the index links to the page by it');
  const title = word(page, 'title', 'the index looks the name up');
  const summary = word(page, 'summary', 'the index has nothing to print under the name');
  const tags = list(page, 'tags', 'the index knows the page by the tags it carries');
  return {
    kind,
    title,
    url: url(`/${kind}/${slug}/`, base),
    summary,
    tags: [...tags],
    text: plainText(page.body),
  };
}

/**
 * The whole index: the work in the order the build read it, then the articles in the order the build read
 * them. Nothing is sorted and nothing is selected here - the home page's three articles are section 6's
 * limit, the Articles index's featured-first order is section 8's, and a search that inherited either
 * would rank by a rule written for a listing. `03-discovery/02` decides the order a result list reads
 * in, from the seven fields this file carries.
 */
export function searchIndex({ projects = [], articles = [], base = '/' } = {}) {
  return {
    entries: [...projects.map((page) => entry(page, WORK, base)), ...articles.map((page) => entry(page, ARTICLES, base))],
  };
}
