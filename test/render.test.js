// `01-foundation/07`: a project page is one document. This file holds that - the head, the words the
// file wrote, the body as `marked` renders it - because a page that prints and a page that prints a
// blank where a word should be look the same from a browser tab.
//
// Every fixture is a string built here and handed to `src/frontmatter.js`, so this file proves the
// two modules joined rather than a `Map` written by hand: the parser the build will use returns what
// the renderer will take. Nothing here reads `content/`, so a page added under it cannot turn this
// file red - `test/content.test.js` is where the real pages are swept.

import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import test from 'node:test';

import { parseFrontMatter } from '../src/frontmatter.js';
import { RenderError, escapeHtml, renderArticleCard, renderArticlePage, renderHead, renderProjectPage } from '../src/render.js';

/** The plan as one line: a sentence it states is wrapped where the page wraps, and this reads the words. */
const PLAN_URL = new URL('../docs/plan.md', import.meta.url);
const PLAN_PRESENT = existsSync(PLAN_URL);
const PLAN = PLAN_PRESENT ? readFileSync(PLAN_URL, 'utf8').replace(/\s+/g, ' ') : '';
const SKIP = PLAN_PRESENT ? false : 'docs/plan.md is local-only and not present in this checkout';

/** The path the site is served under until a `CNAME` names a domain. */
const BASE = '/seven-lynx-dot-com/';

/** The site's own page: the identity a page title carries beside the page's name. */
const SITE = {
  file: 'content/site.md',
  ...parseFrontMatter(
    ['---', 'title: seven-lynx', 'summary: Software and articles, presented equally well.', '---', ''].join('\n'),
    { file: 'content/site.md' },
  ),
};

/** One project page carrying every shape the renderer prints: the scalars, the list, and a body. */
const PROJECT = {
  file: 'content/projects/calotype.md',
  ...parseFrontMatter(
    [
      '---',
      'title: "calotype"',
      'slug: "calotype"',
      'summary: "Batch render local image models from prompt templates."',
      'status: "in-development"',
      'type: "cli"',
      'featured: "false"',
      'tags: [cli, image-generation]',
      'links.repository: "https://github.com/seven-lynx/calotype"',
      '---',
      '',
      '## Overview',
      '',
      'calotype renders local image models in batches.',
      '',
      '- Expands a prompt template across a grid.',
      '',
    ].join('\n'),
    { file: 'content/projects/calotype.md' },
  ),
};

/** The page under test, rendered once: a test that reads a string says what it holds. */
const PAGE = renderProjectPage(PROJECT, { site: SITE });

/**
 * The fixture with one field removed, emptied or replaced, so a refusal is one word away. The fields
 * stay a `Map`, because that is what the parser hands the renderer.
 */
function edited(key, value) {
  const fields = new Map(PROJECT.fields);
  if (value === undefined) fields.delete(key);
  else fields.set(key, value);
  return { ...PROJECT, fields };
}

/** The refusal a page earns, as the words it is refused in. */
function refusal(project, options = { site: SITE }) {
  let thrown;
  try {
    renderProjectPage(project, options);
  } catch (error) {
    thrown = error;
  }
  assert.ok(
    thrown instanceof RenderError,
    'the page rendered, and this renderer prints no blank where a word should be',
  );
  return thrown.message;
}

test('a page is one document, and its title names the page and the site', () => {
  assert.match(PAGE, /^<!doctype html>\n<html lang="en">\n/, 'a page opens on its doctype and its language');
  for (const line of [
    '<meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    '<title>calotype - seven-lynx</title>',
    '<meta name="description" content="Batch render local image models from prompt templates.">',
    '<link rel="stylesheet" href="/styles.css">',
  ]) {
    assert.ok(PAGE.includes(line), `the head does not carry \`${line}\``);
  }
  assert.match(PAGE, /<\/html>\n$/, 'a page ends after its closing html, so the file a build writes is whole');
});

test('the plan states the title a page prints, so the format is a decision and not a habit', { skip: SKIP }, () => {
  assert.ok(
    PLAN.includes('the title a page prints is its own name and the site name'),
    'docs/plan.md never states the shape of a page title, so the next template decides it again',
  );
});

test('the body is markdown, and marked renders it', () => {
  assert.ok(
    PAGE.includes('<h2 id="overview">Overview</h2>'),
    'the first heading in the body is markdown, and the page prints its element with the id a contents entry links',
  );
  assert.ok(PAGE.includes('<li>Expands a prompt template across a grid.</li>'), 'a list in the body is a list on the page');
  assert.ok(PAGE.includes('<div class="body">'), 'the body is wrapped, so the prose can be styled and the chrome not');
  assert.ok(!PAGE.includes('## Overview'), 'the body was printed rather than rendered');
});

test('the words the file carries are the words the page prints', () => {
  assert.ok(PAGE.includes('<h1>calotype</h1>'), 'the title is the page heading');
  assert.ok(PAGE.includes('<p class="summary">Batch render local image models from prompt templates.</p>'));
  assert.ok(
    PAGE.includes('<span class="status" data-status="in-development">in-development</span>'),
    'the status is the word the file wrote, and the attribute is the hook a colour is written against',
  );
  assert.ok(PAGE.includes('<span class="type">cli</span>'), 'the type is printed beside the status');
  assert.ok(
    PAGE.includes('<ul class="tags"><li>cli</li><li>image-generation</li></ul>'),
    'the tags are one list, in the order the file wrote them',
  );
  assert.ok(!PAGE.includes('In development'), 'the page prettified the status, so a card and its page can disagree');
});

test('the dossier masthead carries the stamp and accent rule, and the status strip mirrors the quick facts', () => {
  const fields = new Map(PROJECT.fields);
  fields.set('accent', 'pine');
  fields.set('version', '0.6.1');
  fields.set('platforms', ['Windows', 'Linux']);
  const page = renderProjectPage({ ...PROJECT, fields }, { site: SITE });
  assert.ok(page.includes('<article class="project" data-accent="pine">'), 'the dossier carries no accent ink');
  assert.ok(page.includes('<header>\n<span class="dossier-rule" aria-hidden="true"></span>\n<p class="dossier-stamp"><span class="status-stamp"'), 'the masthead carries no accent rule and stamp');
  assert.ok(page.indexOf('class="dossier-rule"') < page.indexOf('<h1>'), 'the accent rule is not above the title');
  assert.ok(page.includes('<dl class="status-strip">'), 'the dossier prints no status strip');
  for (const piece of [
    '<div><dt>Status</dt><dd>in-development</dd></div>',
    '<div><dt>Version</dt><dd>0.6.1</dd></div>',
    '<div><dt>Type</dt><dd><span class="type">cli</span></dd></div>',
    '<div><dt>Platforms</dt><dd>Windows, Linux</dd></div>',
  ]) {
    assert.ok(page.includes(piece), `the status strip is missing ${piece}`);
  }
  assert.ok(!page.includes('<p class="meta">'), 'the old meta repeats a second stamp beside the title');
});

test('a word that is markup is printed as text, and the body is escaped once', () => {
  const fields = new Map(PROJECT.fields);
  fields.set('title', 'less < than & more');
  fields.set('summary', "Don't blink.");
  const page = renderProjectPage({ ...PROJECT, fields, body: 'text & more' }, { site: SITE });
  assert.ok(page.includes('<h1>less &lt; than &amp; more</h1>'), 'a field is text, so a `<` in it is printed and not parsed');
  assert.ok(page.includes('<title>less &lt; than &amp; more - seven-lynx</title>'), 'the title is escaped in the head too');
  assert.ok(page.includes('content="Don&#39;t blink."'), 'an apostrophe inside an attribute is escaped, or the attribute ends early');
  assert.ok(page.includes('<p>text &amp; more</p>'), 'marked escapes the body it renders');
  assert.ok(
    !page.includes('&amp;amp;'),
    'the rendered body was escaped a second time, so the page says &amp;amp; where the writer wrote &',
  );
});

test('a page with no body is still a page', () => {
  const page = renderProjectPage({ ...PROJECT, body: '' }, { site: SITE });
  assert.ok(page.includes('<h1>calotype</h1>'), 'the fields are the page, so a page with no prose still renders');
  assert.ok(!page.includes('<div class="body">'), 'an empty body block is an empty box a reader scrolls past');
});

test('the page prints the shell, and every link in it is built under the base', () => {
  const base = '/seven-lynx-dot-com/';
  const page = renderProjectPage(PROJECT, { site: SITE, base });
  assert.ok(page.includes('<header class="site-header">'), 'the page lost its header, so its landmarks are not here');
  assert.ok(page.includes('<footer class="site-footer">'), 'the page lost its footer, so it ends mid-thought');
  assert.deepEqual(
    [...page.matchAll(/href="([^"]*)"/g)].map((match) => match[1]),
    [
      `${base}styles.css`,
      '#main',
      `${base}`,
      `${base}work/`,
      `${base}articles/`,
      `${base}about/`,
      `${base}contact/`,
      'https://github.com/seven-lynx/calotype',
      '#overview',
    ],
    'a link on the page is not the one url() builds under the base, so it is a path that breaks on the first deploy - the first is the stylesheet, the next is the skip link and the fragments on it, and the last is the page\'s own `links.repository`, which url() leaves alone because it is not this site\'s',
  );
  assert.ok(PAGE.includes('href="/work/"'), 'with no base the same links are written from `/`, which is what dist/ is previewed at');
});

test('a field the page prints and the file does not carry is refused by file and key', () => {
  const reasons = [
    ['title', 'the page has no name to print at its top'],
    ['summary', 'the page states no description'],
    ['status', 'a card and its page print that word'],
    ['type', 'the Work index filters by it'],
    ['tags', 'the page lists the tags it is found by'],
  ];
  for (const [key, what] of reasons) {
    assert.equal(
      refusal(edited(key)),
      `content/projects/calotype.md: carries no \`${key}:\`, and ${what}`,
      `${key} is printed by the page, so a page without it stops here with the place to fix`,
    );
  }
  assert.equal(
    refusal(edited('title', '')),
    'content/projects/calotype.md: carries no `title:`, and the page has no name to print at its top',
    'a key present and empty is a key with no word in it',
  );
});

test('a page with no file, no site, or a site with no name is refused before it prints', () => {
  assert.equal(
    refusal({ fields: PROJECT.fields }, { site: SITE }),
    'renderProjectPage: the project page carries no `file`, and a refusal has to say where to fix it',
    'a page the renderer cannot name is a refusal nobody can act on',
  );
  assert.equal(
    refusal(PROJECT, {}),
    'renderProjectPage: no site page was passed (content/site.md), and the title carries the site name',
  );
  assert.equal(
    refusal(PROJECT, { site: { file: 'content/site.md', fields: new Map() } }),
    'content/site.md: carries no `title:`, and no page title can carry the site name',
  );
});

test('the escape is one helper, so every template that prints a word agrees', () => {
  assert.equal(
    escapeHtml(`<a href="x">Tom & Jerry's</a>`),
    '&lt;a href=&quot;x&quot;&gt;Tom &amp; Jerry&#39;s&lt;/a&gt;',
    'all five characters that end a text node or an attribute are escaped',
  );
  assert.equal(escapeHtml(undefined), '', 'a missing value escapes to nothing, not to the word undefined');
});

/** One article page the body rules run through, with its front matter parsed by the real parser. */
const ARTICLE = {
  file: 'content/articles/one-step-one-commit.md',
  ...parseFrontMatter(
    [
      '---',
      'title: "One step, one commit"',
      'slug: "one-step-one-commit"',
      'summary: "One sentence about the loop."',
      'published: "2026-12-04"',
      'featured: "false"',
      'tags: [workflow, git]',
      'reading_time: "4"',
      'table_of_contents: "false"',
      '---',
      '',
      '## Overview',
      '',
      'Words.',
    ].join('\n'),
    { file: 'content/articles/one-step-one-commit.md' },
  ),
};

/** The article fixture with a different body. */
function articleWithBody(body) {
  return { ...ARTICLE, body };
}

/** The refusal an article body earns, as the message it names the file with. */
function articleRefusal(body, options = { site: SITE }) {
  let thrown;
  try {
    renderArticlePage(articleWithBody(body), options);
  } catch (error) {
    thrown = error;
  }
  assert.ok(
    thrown instanceof RenderError,
    'the article body rendered, and a body the rules refuse must stop before it ships',
  );
  return thrown.message;
}

test('an article body renders an image through url(), and requires alt text and the image policy', () => {
  const body = [
    '## Overview',
    '',
    'Words.',
    '',
    '![The loop, drawn](images/loop.webp)',
    '',
    '| Key | Value |',
    '| --- | --- |',
    '| a | b |',
    '',
    '> **Note.** A callout is a blockquote whose first line is bold.',
  ].join('\n');
  const page = renderArticlePage(articleWithBody(body), { site: SITE });
  assert.ok(
    page.includes('<img src="/images/loop.webp" alt="The loop, drawn" width="1280" height="720" loading="lazy" decoding="async">'),
    'a markdown image in the body is not an img with its alt text and a src built at the root',
  );
  assert.ok(page.includes('<table>'), 'a markdown table in the body is not rendered as a table');
  assert.ok(page.includes('<blockquote>'), 'a blockquote callout in the body is not rendered as a blockquote');
  assert.ok(page.includes('<strong>Note.</strong>'), 'a bold first line in a callout lost its emphasis');

  const served = renderArticlePage(articleWithBody(body), { site: SITE, base: '/seven-lynx-dot-com/' });
  assert.ok(
    served.includes('<img src="/seven-lynx-dot-com/images/loop.webp" alt="The loop, drawn" width="1280" height="720" loading="lazy" decoding="async">'),
    'a body image did not move under --base with the rest of the page',
  );
  assert.equal(
    articleRefusal('## Overview\n\n![](images/loop.webp)'),
    'content/articles/one-step-one-commit.md: body image "images/loop.webp" carries no alt text, and a picture with no description is one a screen reader reads as "image"',
  );
  assert.match(
    articleRefusal('## Overview\n\n![Alt](../outside.png)'),
    /body image "\.\.\/outside\.png" does not name a file under content\/images\//,
  );
  assert.match(
    articleRefusal('## Overview\n\n![Alt](https://example.com/outside.png)'),
    /body image "https:\/\/example\.com\/outside\.png" is externally hosted/,
  );
  assert.match(
    articleRefusal('## Overview\n\n![Alt](images/banner.gif)'),
    /body image "images\/banner.gif" is not a picture the policy allows/,
  );
});

test('a body video block renders through url() with controls, poster, alt text and the video policy', () => {
  const body = [
    '## Overview',
    '',
    '<video controls src="video/clip.mp4" poster="images/poster.webp" alt="The dog walking."></video>',
  ].join('\n');
  const page = renderArticlePage(articleWithBody(body), { site: SITE });
  assert.ok(
    page.includes(
      '<video controls src="/video/clip.mp4" poster="/images/poster.webp" alt="The dog walking." aria-label="The dog walking.">',
    ),
    'a body video block is not a video element with controls, a poster, alt text and a src built at the root',
  );

  const served = renderArticlePage(articleWithBody(body), { site: SITE, base: '/seven-lynx-dot-com/' });
  assert.ok(
    served.includes(
      '<video controls src="/seven-lynx-dot-com/video/clip.mp4" poster="/seven-lynx-dot-com/images/poster.webp" alt="The dog walking." aria-label="The dog walking.">',
    ),
    'a body video block did not move its src and poster under --base',
  );

  assert.equal(
    articleRefusal('## Overview\n\n<video src="video/clip.mp4" poster="images/poster.webp" aria-label="Clip"></video>'),
    'content/articles/one-step-one-commit.md: a body <video> carries no controls attribute, and a video without controls is one a keyboard cannot pause or mute',
  );
  assert.match(
    articleRefusal('## Overview\n\n<video controls src="video/clip.mp4" aria-label="Clip"></video>'),
    /body video "video\/clip\.mp4" carries no poster under content\/images\//,
  );
  assert.match(
    articleRefusal('## Overview\n\n<video controls src="video/clip.mp4" poster="images/poster.webp"></video>'),
    /body video "video\/clip\.mp4" carries no alt text/,
  );
  assert.match(
    articleRefusal(
      '## Overview\n\n<video controls src="https://example.com/clip.mp4" poster="images/poster.webp" aria-label="Clip"></video>',
    ),
    /body video "https:\/\/example\.com\/clip\.mp4" is externally hosted, and an external video is a link in the body rather than an embed/,
  );
  assert.match(
    articleRefusal('## Overview\n\n<video controls src="media/clip.mp4" poster="images/poster.webp" aria-label="Clip"></video>'),
    /body video "media\/clip\.mp4" does not name a file under content\/video\//,
  );
  assert.match(
    articleRefusal('## Overview\n\n<video controls src="video/clip.ogg" poster="images/poster.webp" aria-label="Clip"></video>'),
    /body video "video\/clip\.ogg" is not a video the policy allows/,
  );
  assert.match(
    articleRefusal('## Overview\n\n<video controls src="video/clip.mp4" poster="images/poster.gif" aria-label="Clip"></video>'),
    /body video poster "images\/poster\.gif" is not a picture the policy allows/,
  );
});

// `30-og-image/01`: a head carries the picture a page owns, or no `og:image` line at all. The card is
// the one place a reader meets a page before the page loads, and a card with no picture is a claim the
// tree backs - so the tag is printed only when an absolute address was handed in, which is what a
// crawler can fetch. A call that passes none prints the head it printed before, byte for byte.
test('a head carries the picture a page owns, and prints no og:image without one', () => {
  const head = renderHead({
    title: 'calotype - seven-lynx',
    description: 'Batch render local image models.',
    base: BASE,
    path: '/work/calotype/',
    siteName: 'seven-lynx',
    origin: 'https://seven-lynx.github.io',
    image: 'https://seven-lynx.github.io/seven-lynx-dot-com/images/calotype/hero.webp',
  }).join('\n');
  assert.match(
    head,
    /<meta property="og:image" content="https:\/\/seven-lynx\.github\.io\/seven-lynx-dot-com\/images\/calotype\/hero\.webp">/,
    'the head prints the picture at the address the page was given',
  );
  assert.equal(
    head.match(/og:image/g).length,
    1,
    'a card names one picture, so the tag is written once rather than once per `og:` line',
  );

  const bare = renderHead({
    title: 'calotype - seven-lynx',
    description: 'Batch render local image models.',
    base: BASE,
    path: '/work/calotype/',
    siteName: 'seven-lynx',
    origin: 'https://seven-lynx.github.io',
  }).join('\n');
  assert.ok(!bare.includes('og:image'), 'a page with no picture prints no og:image, because a card with none is its summary');
});
// Section 11 says the reading time is measured rather than stated, so the two renderers that print it take
// the measurement and read the field only when no build handed them one. The fixture states `reading_time:
// "4"` and a body of one word, which is one minute: a card or a page that printed four is a page printing a
// number the text does not earn, and a suite that passed it would be a suite holding the old contract.
test('a card prints the measured reading time, and the field only when no measurement was handed over', () => {
  const measured = renderArticleCard(ARTICLE, { readingTime: 1 });
  assert.ok(measured.includes('<span class="reading-time">1 min read</span>'), 'the card prints the number it was handed');
  assert.ok(!measured.includes('4 min read'), 'the card prints the field the page states rather than the number the text earns');

  const bare = renderArticleCard(ARTICLE);
  assert.ok(bare.includes('<span class="reading-time">4 min read</span>'), 'a caller with no build behind it falls back to the field');
});

test('an article page prints the measured reading time, and the field only when no measurement was handed over', () => {
  const measured = renderArticlePage(ARTICLE, { site: SITE, readingTime: 1 });
  assert.ok(measured.includes('<span class="reading-time">1 min read</span>'), 'the page prints the number it was handed');
  assert.ok(!measured.includes('4 min read'), 'the page and the card print one number for one article');

  const bare = renderArticlePage(ARTICLE, { site: SITE });
  assert.ok(bare.includes('<span class="reading-time">4 min read</span>'), 'a caller with no build behind it falls back to the field');
});

