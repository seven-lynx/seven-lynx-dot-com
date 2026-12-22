// The rollout contract: every public product repository has a project page carrying the dossier
// fields (version, stack, platforms, hero image with alt text, repository link) and an Overview.
// A page added without the fields, or a public repo left without a page, fails here.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { parseFrontMatter } from '../src/frontmatter.js';
import { escapeHtml, renderProjectPage } from '../src/render.js';

const ROOT = fileURLToPath(new URL('../content/projects/', import.meta.url));
const SITE = fileURLToPath(new URL('../content/site.md', import.meta.url));
const EXPECTED = ['calotype', 'clipspindle', 'houndmind', 'roam', 'shotkit', 'skipparr', 'skyhook', 'videodyne'];


test('every public product repository has a rolled project page', () => {
  const files = readdirSync(ROOT).filter((name) => name.endsWith('.md')).map((name) => name.replace(/\.md$/, ''));
  assert.deepEqual(files.sort(), [...EXPECTED].sort(), 'the project pages do not match the eight public product repos');
  for (const slug of EXPECTED) {
    const text = readFileSync(path.join(ROOT, `${slug}.md`), 'utf8');
    for (const field of ['version:', 'stack:', 'platforms:', 'images.1.path:', 'images.1.alt:', 'links.repository:']) {
      assert.ok(text.includes(field), `${slug} is missing ${field}`);
    }
    assert.match(text, /^## Overview$/m, `${slug} has no Overview section`);
  }
});

test('all eight project pages render the Night Shift dossier with their real front matter', () => {
  const site = {
    file: 'content/site.md',
    ...parseFrontMatter(readFileSync(SITE, 'utf8'), { file: 'content/site.md' }),
  };
  for (const slug of EXPECTED) {
    const file = `content/projects/${slug}.md`;
    const text = readFileSync(path.join(ROOT, `${slug}.md`), 'utf8');
    const parsed = parseFrontMatter(text, { file });
    const fields = parsed.fields;
    const project = { file, ...parsed };
    const html = renderProjectPage(project, { site });
    const value = (key) => fields.get(key);
    const title = value('title');
    const status = value('status');
    const version = value('version');
    const stack = value('stack').map(escapeHtml).join(' / ');
    const platforms = value('platforms').map(escapeHtml).join(' / ');
    const repository = value('links.repository');
    const hero = value('images.1.path');
    assert.ok(html.includes('<body class="ns-page">'), `${slug} is not on the dark stage`);
    assert.ok(html.includes('<div class="ns-home ns-dossier">'), `${slug} prints no dossier stage`);
    assert.ok(html.includes(`<h1>${escapeHtml(title)}</h1>`), `${slug} lost its oversized masthead`);
    assert.ok(
      html.includes(`<span class="status" data-status="${escapeHtml(status)}">${escapeHtml(status)}</span>`),
      `${slug} lost its status stamp word`,
    );
    assert.ok(html.includes('<aside class="ns-rail" aria-label="Project instruments">'), `${slug} prints no instrument rail`);
    for (const piece of [
      `<div><dt>State</dt><dd class="ns-state" data-status="${escapeHtml(status)}">${escapeHtml(status)}</dd></div>`,
      `<div><dt>Version</dt><dd>${escapeHtml(version)}</dd></div>`,
      `<div><dt>Stack</dt><dd>${stack}</dd></div>`,
      `<div><dt>Platforms</dt><dd>${platforms}</dd></div>`,
      `<a class="link" href="${escapeHtml(repository)}">Repository</a>`,
    ]) {
      assert.ok(html.includes(piece), `${slug} is missing ${piece} in its instrument rail`);
    }
    assert.ok(html.includes(`src="/${escapeHtml(hero)}"`), `${slug} is missing its break-out hero`);
    assert.ok(html.includes('<h2 id="overview">Overview</h2>'), `${slug} lost its Overview section`);
    assert.ok(html.includes('<nav class="contents-rail" aria-label="Contents">'), `${slug} lost its contents rail`);
  }
});
