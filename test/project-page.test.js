// `26-night-shift-dossier/01`: a project page is the Night Shift machine dossier - a dark stage,
// a lit bone sheet with an oversized masthead, and a steel instrument rail holding state, version,
// stack, platforms and the file's links. `images.1` is the break-out hero and the later images are
// the gallery. A page with no image or optional fields still prints the shell with `-` in the rail.

import assert from 'node:assert/strict';
import test from 'node:test';

import { parseFrontMatter } from '../src/frontmatter.js';
import { renderProjectPage } from '../src/render.js';

const SITE = {
  file: 'content/site.md',
  ...parseFrontMatter(
    ['---', 'title: seven-lynx', 'summary: Software and articles, presented equally well.', '---', ''].join('\n'),
    { file: 'content/site.md' },
  ),
};

function projectPage(slug, fields = {}, body = `## Overview\n\nWhat ${slug} is.\n`) {
  const file = `content/projects/${slug}.md`;
  const lines = [
    '---',
    `title: "${slug}"`,
    `slug: "${slug}"`,
    `summary: "One sentence about ${slug}."`,
    'status: "released"',
    'type: "application"',
    'featured: "false"',
    'tags: [tool, self-hosted]',
    ...Object.entries(fields).map(([key, value]) => `${key}: ${value}`),
    '---',
    '',
    body,
  ];
  return { file, ...parseFrontMatter(lines.join('\n'), { file }) };
}

const DOSSIER = projectPage('dossier', {
  version: '"0.6.1"',
  stack: '[Node.js, SQLite]',
  platforms: '[Windows, Linux]',
  'images.1.path': '"images/dossier/hero.webp"',
  'images.1.alt': '"The main dossier screen with one active result."',
  'images.2.path': '"images/dossier/flow.webp"',
  'images.2.alt': '"The flow screen showing one completed run."',
  'links.repository': '"https://github.com/seven-lynx/dossier"',
});

const BARE = projectPage('bare');

test('images.1 is the full-width 16:9 hero, and images.2 and later are the gallery', () => {
  const html = renderProjectPage(DOSSIER, { site: SITE });
  assert.ok(
    html.includes(
      '<figure class="project-hero">\n<img src="/images/dossier/hero.webp" alt="The main dossier screen with one active result." width="1600" height="900" decoding="async">\n<figcaption>The main dossier screen with one active result.</figcaption>\n</figure>',
    ),
    'the first image is not printed as the project hero',
  );
  assert.ok(
    html.includes(
      '<div class="gallery">\n<figure class="figure">\n<img src="/images/dossier/flow.webp" alt="The flow screen showing one completed run." width="1280" height="720" loading="lazy" decoding="async">\n</figure>',
    ),
    'the second image is not printed in the gallery',
  );
  assert.ok(
    !html.includes('<div class="gallery">\n<figure class="figure">\n<img src="/images/dossier/hero.webp"'),
    'the hero was printed a second time in the gallery',
  );
});

test('the Night Shift dossier shell wraps the masthead, sheet and instrument rail', () => {
  const html = renderProjectPage(DOSSIER, { site: SITE });
  assert.ok(html.includes('<body class="ns-page">'), 'the page is not on the dark stage');
  assert.ok(html.includes('<div class="ns-home ns-dossier">'), 'the page prints no dossier stage');
  assert.ok(html.includes('<article class="project"'), 'the dossier sheet is not the project article');
  assert.ok(
    html.includes('<header>\n<span class="dossier-rule" aria-hidden="true"></span>\n<p class="dossier-stamp">'),
    'the masthead lost its accent rule and status stamp',
  );
});

test('the instrument rail prints state, version, stack, platforms and the repository link', () => {
  const html = renderProjectPage(DOSSIER, { site: SITE });
  assert.ok(
    html.includes('<aside class="ns-rail" aria-label="Project instruments">'),
    'the dossier prints no instrument rail',
  );
  for (const piece of [
    '<div><dt>State</dt><dd class="ns-state" data-status="released">released</dd></div>',
    '<div><dt>Version</dt><dd>0.6.1</dd></div>',
    '<div><dt>Stack</dt><dd>Node.js / SQLite</dd></div>',
    '<div><dt>Platforms</dt><dd>Windows / Linux</dd></div>',
    '<p class="links"><a class="link" href="https://github.com/seven-lynx/dossier">Repository</a></p>',
  ]) {
    assert.ok(html.includes(piece), `the instrument rail is missing ${piece}`);
  }
});

test('a page with no image or optional fields still prints the dossier shell', () => {
  const html = renderProjectPage(BARE, { site: SITE });
  assert.ok(!html.includes('project-hero'), 'a page with no image printed a hero frame');
  assert.ok(html.includes('<h1>bare</h1>'), 'the page lost its masthead');
  assert.ok(html.includes('<div class="body">'), 'the page lost its prose body');
  assert.ok(html.includes('<aside class="ns-rail" aria-label="Project instruments">'), 'the rail left the page');
  for (const piece of [
    '<div><dt>Version</dt><dd>-</dd></div>',
    '<div><dt>Stack</dt><dd>-</dd></div>',
    '<div><dt>Platforms</dt><dd>-</dd></div>',
  ]) {
    assert.ok(html.includes(piece), `a page without the field is missing ${piece}`);
  }
});

test('the hero src is built by url() under the base the site is served from', () => {
  const base = '/seven-lynx-dot-com/';
  const html = renderProjectPage(DOSSIER, { site: SITE, base });
  assert.ok(
    html.includes(`src="${base}images/dossier/hero.webp"`),
    'the hero src is not built by url(), so it breaks on the first deploy',
  );
});

test('the contents rail links every h2 id the body derived', () => {
  const page = projectPage(
    'railed',
    {},
    '## Overview\n\nWhat it is.\n\n## Walkthrough\n\nHow it runs.\n',
  );
  const html = renderProjectPage(page, { site: SITE });
  assert.ok(
    html.includes('<nav class="contents-rail" aria-label="Contents">'),
    'the project page prints no contents rail',
  );
  for (const id of ['overview', 'walkthrough']) {
    assert.ok(
      html.includes(`<h2 id="${id}">`),
      `the body does not print the heading id \`${id}\``,
    );
    assert.ok(
      html.includes(`<li><a href="#${id}">`),
      `the contents rail links no heading with id \`${id}\``,
    );
  }
  assert.ok(
    !renderProjectPage(projectPage('empty', {}, ''), { site: SITE }).includes('contents-rail'),
    'a project page with no h2 section printed an empty contents rail',
  );
});
