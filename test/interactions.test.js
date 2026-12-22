// The home interaction contract: the work ledger previews the focused or hovered project, the
// article strip changes state on focus or pointer, arrow keys move between rows, and both pages
// remain complete HTML without the script. The fake document keeps the real module's seams honest:
// `src/site.js` takes the document as an argument, so a test never opens a socket or a browser.

import assert from 'node:assert/strict';
import test from 'node:test';

import { parseFrontMatter } from '../src/frontmatter.js';
import { renderHomePage } from '../src/render.js';
import {
  arrowStep,
  isCondensed,
  showArticle,
  showPreview,
  wireArticleStrip,
  wireHeader,
  wireSite,
  wireWorkIndex,
} from '../src/site.js';

function page(fields, body = '') {
  const lines = ['---', ...fields.map(([key, value]) => `${key}: ${value}`), '---'];
  if (body !== '') lines.push('', body);
  return parseFrontMatter(`${lines.join('\n')}\n`, { file: 'fixture.md' });
}

const SITE = { file: 'content/site.md', ...page([['title', 'seven-lynx'], ['summary', 'Software and articles, presented equally well.']]) };
const ABOUT = { file: 'content/about.md', ...page([['title', '"About"'], ['summary', '"One line about the person."']], '## About\n\nWords.') };

function project(slug, overrides = {}) {
  const fields = {
    title: `"${slug}"`,
    slug: `"${slug}"`,
    summary: `"One sentence about ${slug}."`,
    status: '"in-development"',
    type: '"cli"',
    featured: slug === 'calotype' ? '"true"' : '"false"',
    tags: '[cli, image-generation]',
    ...overrides,
  };
  const file = `content/projects/${slug}.md`;
  return { file, ...parseFrontMatter(`---\n${Object.entries(fields).map(([k, v]) => `${k}: ${v}`).join('\n')}\n---\n\n## Overview\n\nWords.\n`, { file }) };
}

function article(slug, overrides = {}) {
  const fields = {
    title: `"${slug}"`,
    slug: `"${slug}"`,
    summary: `"One sentence about ${slug}."`,
    published: '"2026-12-04"',
    featured: slug === 'featured-one' ? '"true"' : '"false"',
    tags: '[workflow, git]',
    reading_time: '"4"',
    table_of_contents: '"false"',
    ...overrides,
  };
  const file = `content/articles/${slug}.md`;
  return { file, ...parseFrontMatter(`---\n${Object.entries(fields).map(([k, v]) => `${k}: ${v}`).join('\n')}\n---\n\n## Overview\n\nWords.\n`, { file }) };
}

const PROJECTS = [project('calotype'), project('roam'), project('skyhook')];
const ARTICLES = [article('featured-one'), article('newer', { published: '"2026-12-05"' })];

function fakeRow(dataset = {}) {
  const handlers = new Map();
  return {
    dataset: { ...dataset },
    hidden: false,
    focused: null,
    handlers,
    addEventListener(type, handler) {
      handlers.set(type, handler);
    },
    fire(type, event = {}) {
      handlers.get(type)?.(event);
    },
    focus(options) {
      this.focused = options;
      handlers.get('focus')?.({});
    },
  };
}

test('the home renders a work ledger with preview hooks and no Signal Map', () => {
  const html = renderHomePage({ site: SITE, projects: PROJECTS, articles: ARTICLES, about: ABOUT });
  assert.ok(!html.includes('signal-map'), 'the home still prints the Signal Map');
  assert.ok(!html.includes('renderSignalMap'), 'the home still names the Signal Map renderer');
  assert.ok(html.includes('data-preview="calotype"'), 'the work ledger has no data-preview row');
  assert.ok(html.includes('data-preview="roam"'), 'the work ledger does not list every project');
  assert.ok(html.includes('data-preview-item="calotype"'), 'the preview panel has no item keyed to a project');
  assert.ok(html.includes('data-preview-panel'), 'the preview panel carries no hook');
  assert.ok(html.includes('data-article="featured-one"'), 'the article strip has no keyed row');
  assert.ok(html.includes('data-article-note'), 'the article strip has no note target');
  assert.ok(
    html.indexOf('<figure class="preview-item" data-preview-item="calotype" aria-hidden="true">') !== -1,
    'the first preview is not the visible no-script fallback',
  );
  assert.ok(
    /data-preview-item="roam"[^>]*hidden/.test(html),
    'the later previews are not hidden until a row asks for them',
  );
  assert.ok(html.includes('class="work-row" href="/work/roam/"'), 'a work row is not a normal link');
  assert.ok(html.includes('class="strip-row" href="/articles/featured-one/"'), 'a strip row is not a normal link');
  assert.ok(html.includes('aria-live="polite"'), 'the article note is not announced politely');
});

test('showPreview and focus switch the visible plate and the active row', () => {
  const rows = [fakeRow({ preview: 'a' }), fakeRow({ preview: 'b' }), fakeRow({ preview: 'c' })];
  const items = [fakeRow({ previewItem: 'a' }), fakeRow({ previewItem: 'b' }), fakeRow({ previewItem: 'c' })];
  const document = {
    querySelectorAll: (selector) => (selector === '[data-preview]' ? rows : selector === '[data-preview-item]' ? items : []),
  };
  const wired = wireWorkIndex({ document });
  assert.equal(wired.show('b'), 'b', 'showPreview returned another slug');
  assert.deepEqual(items.map((item) => item.hidden), [true, false, true], 'only the active preview is visible');
  assert.deepEqual(rows.map((row) => row.dataset.active !== undefined), [false, true, false], 'the active row is not marked');
  rows[2].fire('pointerenter');
  assert.deepEqual(items.map((item) => item.hidden), [true, true, false], 'pointer entry did not swap the preview');
  assert.equal(rows[2].dataset.active, '', 'pointer entry did not mark its row active');
});

test('arrow keys move focus through the work index without scrolling and wrap at the ends', () => {
  const rows = [fakeRow({ preview: 'a' }), fakeRow({ preview: 'b' }), fakeRow({ preview: 'c' })];
  const items = [fakeRow({ previewItem: 'a' }), fakeRow({ previewItem: 'b' }), fakeRow({ previewItem: 'c' })];
  const document = {
    querySelectorAll: (selector) => (selector === '[data-preview]' ? rows : selector === '[data-preview-item]' ? items : []),
  };
  wireWorkIndex({ document });
  let prevented = 0;
  rows[0].fire('keydown', { key: 'ArrowDown', preventDefault: () => { prevented += 1; } });
  assert.equal(prevented, 1, 'the arrow key was not claimed from scrolling');
  assert.deepEqual(rows[1].focused, { preventScroll: true }, 'ArrowDown did not focus the next row without scrolling');
  assert.equal(items[1].hidden, false, 'ArrowDown did not update the preview');
  rows[2].fire('keydown', { key: 'ArrowRight', preventDefault() {} });
  assert.equal(items[0].hidden, false, 'ArrowRight did not wrap to the first row');
  rows[0].fire('keydown', { key: 'End', preventDefault() {} });
  assert.equal(items[2].hidden, false, 'End did not jump to the last row');
  rows[2].fire('keydown', { key: 'Home', preventDefault() {} });
  assert.equal(items[0].hidden, false, 'Home did not jump to the first row');
  assert.equal(arrowStep(0, 3, 'Tab'), -1, 'a non-navigation key was claimed');
});

test('the article strip note changes with the focused or hovered row', () => {
  const rows = [
    fakeRow({ article: 'one', articleTitle: 'One', articleSummary: 'First summary', articleDate: '2026-12-04' }),
    fakeRow({ article: 'two', articleTitle: 'Two', articleSummary: 'Second summary', articleDate: '2026-12-05' }),
  ];
  const fields = {
    '[data-article-note-date]': fakeRow(),
    '[data-article-note-title]': fakeRow(),
    '[data-article-note-summary]': fakeRow(),
  };
  const note = { querySelector: (selector) => fields[selector] ?? null };
  const document = {
    querySelectorAll: (selector) => (selector === '[data-article]' ? rows : []),
    querySelector: (selector) => (selector === '[data-article-note]' ? note : null),
  };
  wireArticleStrip({ document });
  assert.equal(fields['[data-article-note-title]'].textContent, 'One', 'the first note is not the first article');
  rows[1].fire('focus');
  assert.equal(fields['[data-article-note-title]'].textContent, 'Two', 'focus did not update the note title');
  assert.equal(fields['[data-article-note-summary]'].textContent, 'Second summary', 'focus did not update the note summary');
  assert.equal(fields['[data-article-note-date]'].textContent, '2026-12-05', 'focus did not update the note date');
  assert.equal(rows[1].dataset.active, '', 'the focused row is not active');
  assert.equal(rows[0].dataset.active, undefined, 'the old row stayed active');
  rows[0].fire('pointerenter');
  assert.equal(fields['[data-article-note-title]'].textContent, 'One', 'pointer entry did not update the note');
});

test('wireSite installs the header, work index and article strip seams', () => {
  const rows = [fakeRow({ preview: 'a' })];
  const items = [fakeRow({ previewItem: 'a' })];
  const header = { dataset: {} };
  const document = {
    querySelector: (selector) => (selector === '.site-header' ? header : null),
    querySelectorAll: (selector) => (selector === '[data-preview]' ? rows : selector === '[data-preview-item]' ? items : []),
  };
  const win = { scrollY: 0, addEventListener() {} };
  const wired = wireSite({ document, win });
  assert.equal(wired.header === null, false, 'wireSite did not install the header state');
  assert.equal(isCondensed(0), false, 'the header is condensed at the top of the page');
  assert.equal(isCondensed(25), true, 'the header never condenses on scroll');
  assert.equal(showPreview([], [], ''), '', 'showPreview did not return the slug it showed');
  assert.equal(showArticle([], null, ''), '', 'showArticle returned a slug for an empty list');
  assert.equal(wireHeader({ document: { querySelector: () => null } }), null, 'wireHeader wired no header');
});
