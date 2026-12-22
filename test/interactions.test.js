// The home interaction contract: the work ledger previews the focused or hovered project, the
// article strip changes state on focus or pointer, arrow keys move between rows, and both pages
// remain complete HTML without the script. The fake document keeps the real module's seams honest:
// `src/site.js` takes the document as an argument, so a test never opens a socket or a browser.

import assert from 'node:assert/strict';
import test from 'node:test';

import { parseFrontMatter } from '../src/frontmatter.js';
import { stateFromSearch, urlWithState, wire as wireSearch } from '../src/query.js';
import { renderArticlePage, renderHomePage, renderWorkPage } from '../src/render.js';
import {
  arrowStep,
  isCondensed,
  readingProgress,
  showArticle,
  showPreview,
  wireArticleStrip,
  wireContents,
  wireDisclosure,
  wireHeader,
  wireReadingProgress,
  wireSite,
  wireWorkFilter,
  wireWorkIndex,
  workFilterMatches,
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
    attrs: {},
    hidden: false,
    focused: null,
    handlers,
    setAttribute(name, value) {
      this.attrs[name] = value;
    },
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

test('the Work filter chips set visible rows, count and pressed state', () => {
  const buttons = [
    fakeRow({ workFilter: 'all' }),
    fakeRow({ workFilter: 'released' }),
    fakeRow({ workFilter: 'in-development' }),
    fakeRow({ workFilter: 'application' }),
    fakeRow({ workFilter: 'cli' }),
  ];
  const rows = [
    fakeRow({ preview: 'a', workRow: '', status: 'released', type: 'application' }),
    fakeRow({ preview: 'b', workRow: '', status: 'in-development', type: 'cli' }),
    fakeRow({ preview: 'c', workRow: '', status: 'released', type: 'cli' }),
  ];
  const items = [fakeRow({ previewItem: 'a' }), fakeRow({ previewItem: 'b' }), fakeRow({ previewItem: 'c' })];
  const count = { textContent: '' };
  const controls = { dataset: {} };
  const document = {
    querySelectorAll: (selector) =>
      selector === '[data-work-filter]' ? buttons : selector === '[data-work-row]' ? rows : selector === '[data-preview-item]' ? items : [],
    querySelector: (selector) =>
      selector === '[data-work-controls]' ? controls : selector === '[data-work-count]' ? count : null,
  };
  const wired = wireWorkFilter({ document });
  assert.equal(controls.dataset.ready, '', 'the controls are not marked ready');
  assert.deepEqual(rows.map((row) => row.hidden), [false, false, false], 'All hid a row');
  assert.equal(count.textContent, '3', 'All printed the wrong count');
  assert.equal(buttons[0].attrs['aria-pressed'], 'true', 'All is not pressed');
  buttons[1].fire('click');
  assert.deepEqual(rows.map((row) => row.hidden), [false, true, false], 'Released kept the wrong rows');
  assert.equal(count.textContent, '2', 'Released printed the wrong count');
  assert.equal(buttons[1].attrs['aria-pressed'], 'true', 'Released is not pressed');
  assert.equal(buttons[0].attrs['aria-pressed'], 'false', 'All stayed pressed after Released');
  assert.equal(items[0].hidden, false, 'the first released preview is not visible');
  buttons[4].fire('click');
  assert.deepEqual(rows.map((row) => row.hidden), [true, false, false], 'CLI kept the wrong rows');
  assert.equal(count.textContent, '2', 'CLI printed the wrong count');
  assert.equal(items[1].hidden, false, 'the preview did not fall back to the first visible row');
  assert.equal(items[0].hidden, true, 'the filtered-out preview stayed visible');
  assert.equal(wired.rows.length, 3, 'wireWorkFilter did not return the rows it wired');
  assert.equal(workFilterMatches({ dataset: { status: 'released' } }, 'all'), true, 'all did not match');
  assert.equal(workFilterMatches({ dataset: { status: 'released' } }, 'released'), true, 'status did not match');
  assert.equal(workFilterMatches({ dataset: { status: 'released' } }, 'cli'), false, 'an unrelated chip matched');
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

test('the Articles index reads q and tag from the URL and writes them back on input and change', async () => {
  assert.deepEqual(stateFromSearch('?q=one&tag=git'), { q: 'one', tag: 'git' });
  assert.equal(
    urlWithState('https://example.test/articles/?q=old#top', { q: 'one step', tag: '' }),
    '/articles/?q=one+step#top',
    'urlWithState did not encode the query or dropped the hash',
  );
  const handlers = new Map();
  const control = (overrides = {}) => ({
    textContent: '',
    hidden: false,
    value: '',
    checked: false,
    dataset: {},
    handlers: new Map(),
    addEventListener(type, handler) {
      this.handlers.set(type, handler);
    },
    fire(type) {
      this.handlers.get(type)?.();
    },
    ...overrides,
  });
  const field = control();
  const all = control({ value: '', checked: true });
  const workflow = control({ value: 'workflow' });
  const count = control();
  const total = control();
  const empty = control({ hidden: true });
  const cards = [
    control({ dataset: { url: '/articles/one-step/' } }),
    control({ dataset: { url: '/articles/other/' } }),
  ];
  const page = {
    dataset: { index: '/search-index.json' },
    querySelector: (selector) => (selector === '[data-field]' ? field : null),
    querySelectorAll: (selector) => (selector === '[data-tag]' ? [all, workflow] : []),
  };
  const singles = { '[data-search]': page, '[data-count]': count, '[data-total]': total, '[data-empty]': empty };
  const document = {
    querySelector: (selector) => singles[selector] ?? null,
    querySelectorAll: (selector) => (selector === '[data-url]' ? cards : []),
  };
  const calls = [];
  const location = { href: 'https://example.test/articles/?q=one', search: '?q=one' };
  const history = {
    replaceState: (_state, _title, href) => calls.push(['replace', href]),
    pushState: (_state, _title, href) => calls.push(['push', href]),
  };
  const win = { listeners: new Map(), addEventListener(type, handler) { this.listeners.set(type, handler); } };
  const entries = [
    { title: 'One step', url: '/articles/one-step/', tags: ['workflow'], summary: '', text: '' },
    { title: 'Other', url: '/articles/other/', tags: ['git'], summary: '', text: '' },
  ];
  await wireSearch({ document, load: async () => ({ entries }), location, history, win });
  assert.equal(field.value, 'one', 'the URL q did not reach the search field');
  assert.equal(cards[0].hidden, false, 'the matching card was hidden on arrival');
  assert.equal(cards[1].hidden, true, 'the non-matching card stayed visible on arrival');
  field.value = 'one step';
  field.fire('input');
  assert.deepEqual(calls.at(-1), ['replace', '/articles/?q=one+step'], 'typing did not write q with replaceState');
  all.checked = false;
  workflow.checked = true;
  workflow.fire('change');
  assert.deepEqual(
    calls.at(-1),
    ['push', '/articles/?q=one+step&tag=workflow'],
    'choosing a topic chip did not write q and tag with pushState',
  );
  location.search = '?q=one';
  field.value = 'wrong';
  win.listeners.get('popstate')?.();
  assert.equal(field.value, 'one', 'Back/Forward did not restore q from the URL');
});

test('the article progress rule and contents rail respond to scroll and never depend on the script', () => {
  assert.equal(readingProgress(500, 2000, 1000), 0.5, 'the progress ratio is not scrolled / scrollable distance');
  assert.equal(readingProgress(900, 500, 1000), 0, 'a page no taller than its viewport divided by zero');
  const bar = {
    dataset: {},
    style: { props: {}, setProperty(name, value) { this.props[name] = value; } },
  };
  const handlers = new Map();
  const win = {
    scrollY: 500,
    innerHeight: 1000,
    addEventListener(type, handler) {
      handlers.set(type, handler);
    },
  };
  const document = {
    documentElement: { scrollHeight: 2000 },
    querySelector: (selector) => (selector === '[data-reading-progress]' ? bar : null),
  };
  wireReadingProgress({ document, win });
  assert.equal(bar.dataset.ready, '', 'the bar was not marked ready');
  assert.equal(bar.style.props['--reading-progress'], '0.5', 'the progress bar did not take the scroll ratio');
  win.scrollY = 1000;
  handlers.get('scroll')?.();
  assert.equal(bar.style.props['--reading-progress'], '1', 'scrolling to the foot did not reach 1');

  const links = [
    { href: '#overview', dataset: {}, attrs: {}, getAttribute(name) { return name === 'href' ? this.href : null; }, setAttribute(name, value) { this.attrs[name] = value; }, removeAttribute(name) { delete this.attrs[name]; } },
    { href: '#setup', dataset: {}, attrs: {}, getAttribute(name) { return name === 'href' ? this.href : null; }, setAttribute(name, value) { this.attrs[name] = value; }, removeAttribute(name) { delete this.attrs[name]; } },
  ];
  const targets = { overview: { top: 200 }, setup: { top: 400 } };
  for (const link of links) {
    const id = link.href.slice(1);
    link.target = targets[id];
    targets[id].getBoundingClientRect = function top() {
      return { top: this.top };
    };
  }
  const tocHandlers = new Map();
  const tocWin = { addEventListener(type, handler) { tocHandlers.set(type, handler); } };
  const tocDocument = {
    querySelector: (selector) => (selector === '.toc' ? { querySelectorAll: () => links } : null),
    getElementById: (id) => targets[id] ?? null,
  };
  wireContents({ document: tocDocument, win: tocWin });
  assert.equal(links[0].dataset.active, '', 'the first section is not active at the top');
  assert.equal(links[1].dataset.active, undefined, 'the second section is active before it reaches the reading line');
  targets.overview.top = -40;
  targets.setup.top = 80;
  tocHandlers.get('scroll')?.();
  assert.equal(links[1].dataset.active, '', 'scrolling past the second heading did not activate its link');
  assert.equal(links[1].attrs['aria-current'], 'location', 'the active link carries no aria-current location');
  assert.equal(links[0].dataset.active, undefined, 'the first link stayed active after the reader passed it');
});

test('the work page carries native progressive disclosure and the article page carries its rail', () => {
  const work = renderWorkPage({ site: SITE, projects: PROJECTS });
  assert.ok(work.includes('<details class="disclosure">'), 'the Work index prints no disclosure element');
  assert.ok(work.includes('<summary>Quick look</summary>'), 'the disclosure has no summary naming it');
  assert.ok(work.includes('<dl class="facts">'), 'the disclosure prints no facts list');
  assert.equal([...work.matchAll(/<details class="disclosure">/g)].length, 3, 'not every project row carries a disclosure');
  assert.ok(work.includes('<article') === false, 'the Work index still renders cards instead of catalogue rows');

  const longArticle = {
    file: 'content/articles/rail.md',
    ...parseFrontMatter(
      ['---', 'title: "Rail"', 'slug: "rail"', 'summary: "One sentence."', 'published: "2026-12-04"', 'featured: "false"', 'tags: [workflow]', 'reading_time: "4"', 'table_of_contents: "true"', '---', '', '## Overview', '', 'Words.', '', '## Setup', '', 'More.', ''].join('\n'),
      { file: 'content/articles/rail.md' },
    ),
  };
  const page = renderArticlePage(longArticle, { site: SITE });
  assert.ok(page.includes('<div class="reading-progress" data-reading-progress aria-hidden="true"></div>'), 'the article prints no progress rule');
  assert.ok(page.includes('<div class="article-rail">'), 'the article prints no contents rail wrapper');
  assert.ok(page.includes('<nav class="toc" aria-label="On this page">'), 'the rail lost the contents landmark');

  const details = { dataset: {}, open: false, handlers: new Map(), addEventListener(t, h) { this.handlers.set(t, h); } };
  const wired = wireDisclosure({ document: { querySelectorAll: () => [details] } });
  assert.equal(wired.length, 1, 'wireDisclosure did not return the details it wired');
  details.open = true;
  details.handlers.get('toggle')?.();
  assert.equal(details.dataset.open, '', 'opening the disclosure did not set data-open');
  details.open = false;
  details.handlers.get('toggle')?.();
  assert.equal(details.dataset.open, undefined, 'closing the disclosure left data-open behind');
  assert.equal(wireDisclosure({ document: { querySelectorAll: () => [] } }), null, 'no disclosure returned a value');
});
