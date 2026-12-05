// `03-discovery/05`: every page keyboard reachable and described. This file is what "described" means,
// and it reads the pages a build wrote rather than the templates that wrote them - one `<h1>`, no heading
// level left out, the three landmarks and a labelled navigation, every picture described, every control
// labelled, the skip link first in the tab order and landing on `main`, and the mark that says which page
// a reader is on. A template can be right and a page still wrong; the page is what a reader meets.
//
// `03-discovery/06` extends the same file with the measurements - contrast ratios from the sheet's own
// tokens, and the motion budget - because a page that reads well to a screen reader and is unreadable in
// its own colours is half a page. Two `Verify:` commands share this file because they share the question.
//
// The tree is temporary and removed again, and it holds one of every page type the build writes, so the
// checks run over the whole surface rather than over the one page the last step touched.

import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, sep } from 'node:path';
import test from 'node:test';

import { buildSite } from '../src/build.js';

/** A path as the build reports it, so an expectation and an output are compared in one alphabet. */
const slash = (path) => path.split(sep).join('/');

/** One page as the parser reads it: front matter, a blank line, the body. */
function page(fields, body = '') {
  const lines = ['---', ...fields.map(([key, value]) => `${key}: ${value}`), '---'];
  if (body !== '') lines.push('', body);
  return `${lines.join('\n')}\n`;
}

/** The guide's body: three sections, so a contents list is one a reader can use. */
const GUIDE_BODY = ['## Overview', 'The loop, and why each part of it exists.', '## A step is four lines', 'Words.', '## The commit is the record', 'Words.'];

/** One whole site in a temporary directory: every page type the build writes, and one picture. */
function tree() {
  const root = mkdtempSync(join(tmpdir(), 'seven-lynx-a11y-'));
  const content = join(root, 'content');
  const files = {
    'site.md': page([
      ['title', 'seven-lynx'],
      ['summary', 'Software and guides, presented equally well.'],
    ]),
    'about.md': page([['title', 'About'], ['summary', 'One line about the person.']], '## Background\n\nWords.'),
    'contact.md': page(
      [['title', 'Contact'], ['summary', 'One line about reaching out.'], ['links.email', '"mailto:a@example.com"']],
      '## Write\n\nWords.',
    ),
    'projects/calotype.md': page(
      [
        ['title', '"calotype"'],
        ['slug', '"calotype"'],
        ['summary', '"One sentence about calotype."'],
        ['status', '"in-development"'],
        ['type', '"cli"'],
        ['featured', '"true"'],
        ['tags', '[cli, tooling]'],
        ['links.repository', '"https://github.com/seven-lynx/calotype"'],
        ['images.1.path', '"images/preview.png"'],
        ['images.1.alt', '"The calotype window, with one edition rendering."'],
      ],
      '## Overview\n\ncalotype is one page.\n\n## What it does\n\nWords.\n\n## How to try it\n\nWords.',
    ),
    'guides/one-step-one-commit.md': page(
      [
        ['title', '"One step, one commit"'],
        ['slug', '"one-step-one-commit"'],
        ['summary', '"One sentence about the loop."'],
        ['published', '"2026-12-04"'],
        ['featured', '"false"'],
        ['tags', '[workflow, git]'],
        ['reading_time', '"4"'],
        ['table_of_contents', '"true"'],
      ],
      GUIDE_BODY.join('\n\n'),
    ),
  };
  for (const [name, text] of Object.entries(files)) {
    const path = join(content, name);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, text);
  }
  const bytes = Buffer.from('not really a png, and never decoded by anything here');
  mkdirSync(join(content, 'images'), { recursive: true });
  writeFileSync(join(content, 'images', 'preview.png'), bytes);
  return root;
}

/** Every page the build wrote under its route, as the text a reader is served. */
function pages(out) {
  return readdirSync(out, { recursive: true })
    .filter((file) => String(file).endsWith('.html'))
    .map((file) => String(file))
    .sort()
    .map((file) => ({ path: slash(file), html: readFileSync(join(out, file), 'utf8') }));
}

/** One page's headings, as the levels they are, in the order the page prints them. */
const headingLevels = (html) => [...html.matchAll(/<h([1-6])[\s>]/g)].map(([, level]) => Number(level));

/** One page's anchors, as `{ href, name }`, where the name is the text with any markup taken out. */
function anchors(html) {
  return [...html.matchAll(/<a\s([^>]*)>([\s\S]*?)<\/a>/g)].map(([, attributes, inner]) => ({
    href: /href="([^"]*)"/.exec(attributes)?.[1] ?? '',
    name: inner.replace(/<[^>]+>/g, '').trim(),
    attributes,
  }));
}

/** The build the checks read: one temporary tree, its `dist/`, and the pages it wrote. */
function built(t) {
  const root = tree();
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const out = join(root, 'dist');
  buildSite({ contentRoot: join(root, 'content'), outRoot: out });
  const found = pages(out);
  assert.ok(found.length >= 8, `the build wrote ${found.length} page(s), and the checks need every page type`);
  return found;
}

test('every page opens on a doctype, a language, a title and a description', (t) => {
  for (const { path, html } of built(t)) {
    assert.match(html, /^<!doctype html>\n<html lang="en">\n/, `${path} does not declare its doctype and language`);
    assert.match(html, /<title>[^<]+<\/title>/, `${path} carries no title, so a tab and a search result say nothing`);
    assert.match(
      html,
      /<meta name="description" content="[^"]+">/,
      `${path} carries no description, so a search result prints its address instead`,
    );
  }
});

test('every page carries the three landmarks, one labelled navigation and one h1', (t) => {
  for (const { path, html } of built(t)) {
    assert.equal(
      (html.match(/<header class="site-header">/g) ?? []).length,
      1,
      `${path} does not carry exactly one banner header, and a header inside an article is a header and not the page's`,
    );
    assert.ok(html.includes('<header class="site-header">'), `${path} prints no banner landmark`);
    assert.equal((html.match(/<main[\s>]/g) ?? []).length, 1, `${path} does not carry exactly one main landmark`);
    assert.equal((html.match(/<footer class="site-footer">/g) ?? []).length, 1, `${path} does not carry exactly one contentinfo footer`);
    assert.ok(
      html.includes('<nav class="primary-nav" aria-label="Primary">'),
      `${path} carries a navigation a screen reader cannot name`,
    );
    const levels = headingLevels(html);
    const firsts = levels.filter((level) => level === 1).length;
    assert.equal(firsts, 1, `${path} carries ${firsts} h1 headings instead of one`);
    assert.equal(levels[0], 1, `${path} opens its outline on an h${levels[0]} rather than the page's h1`);
    for (let index = 1; index < levels.length; index += 1) {
      assert.ok(
        levels[index] <= levels[index - 1] + 1,
        `${path} jumps from an h${levels[index - 1]} to an h${levels[index]}, which is a level left out of the outline`,
      );
    }
  }
});

test('every picture is described, and one marked decorative carries no description at all', (t) => {
  /**
   * Whether the page hid this picture from the accessibility tree: either the `img` itself says so, or the
   * slot it fills does - which is what a card's preview is, because the page that describes the picture
   * prints the figure below it and a second description in a decorative slot is a sentence read twice.
   */
  const decorative = (html, at, tag) => {
    if (/aria-hidden="true"/.test(tag)) return true;
    const open = html.lastIndexOf('<', at - 1);
    if (open === -1) return false;
    return /aria-hidden="true"/.test(html.slice(open, html.indexOf('>', open) + 1));
  };
  for (const { path, html } of built(t)) {
    for (const match of html.matchAll(/<img\s[^>]*>/g)) {
      const tag = match[0];
      const alt = /alt="([^"]*)"/.exec(tag)?.[1];
      assert.ok(alt !== undefined, `${path} prints a picture with no alt, so a screen reader reads its address`);
      assert.notEqual(alt.trim().toLowerCase(), 'image', `${path} describes a picture as "image", which describes nothing`);
      if (alt.trim() === '') {
        assert.ok(
          decorative(html, match.index, tag),
          `${path} prints a picture with an empty alt and nothing hiding it, so a screen reader meets an unnamed image`,
        );
        continue;
      }
      assert.ok(alt.trim().length > 0, `${path} prints a picture whose description is only whitespace`);
    }
  }
});

test('every control is labelled, and every group of choices is named', (t) => {
  const found = built(t);
  let labelled = 0;
  for (const { path, html } of found) {
    for (const match of html.matchAll(/<input\s[^>]*>/g)) {
      const tag = match[0];
      const id = /id="([^"]+)"/.exec(tag)?.[1];
      const explicit = id !== undefined && html.includes(`<label for="${id}">`);
      const open = html.lastIndexOf('<label', match.index);
      const closed = html.lastIndexOf('</label>', match.index);
      const wrapped = open !== -1 && open > closed;
      assert.ok(
        explicit || wrapped,
        `${path} prints a control a screen reader cannot name: it needs an id and a label for it, or a label around it`,
      );
      labelled += 1;
    }
    const groups = (html.match(/<fieldset/g) ?? []).length;
    const legends = (html.match(/<legend[\s>]/g) ?? []).length;
    assert.equal(
      legends,
      groups,
      `${path} prints ${groups} fieldset(s) and ${legends} legend(s), so a group of choices goes unnamed`,
    );
  }
  assert.ok(
    labelled >= 2,
    `the checks found ${labelled} labelled control(s), and the Guides index prints a field and its tags`,
  );
});

test('every link says where it goes', (t) => {
  for (const { path, html } of built(t)) {
    for (const { href, name, attributes } of anchors(html)) {
      const described =
        name !== '' || /aria-label="[^"]+"/.test(attributes) || /<img\s[^>]*alt="[^"]+"/.test(attributes);
      assert.ok(described, `${path} prints a link to \`${href}\` with no text, so a screen reader reads an address`);
    }
  }
});

test('the skip link is the first thing a keyboard reader meets, and it lands on main', (t) => {
  const sheet = readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8');
  for (const { path, html } of built(t)) {
    const first = anchors(html)[0];
    assert.equal(
      first?.href,
      '#main',
      `${path} puts something before the skip link, so the first tab stop is not the way past the header`,
    );
    assert.equal(first?.name, 'Skip to content', `${path} labels the skip link something a reader cannot act on`);
    assert.ok(html.includes('<main id="main">'), `${path} prints a skip link to \`#main\` and no element with that id`);
  }
  assert.ok(
    !/\.skip-link\s*\{[^}]*display:\s*none/.test(sheet),
    'the sheet hides the skip link with `display: none`, which is a link nobody can reach or tab to',
  );
});

test('the navigation says which page a reader is on, and which section they are in', (t) => {
  const expected = {
    'index.html': ['', ''],
    '404.html': ['', ''],
    'work/index.html': ['Work', 'page'],
    'work/calotype/index.html': ['Work', 'true'],
    'guides/index.html': ['Guides', 'page'],
    'guides/one-step-one-commit/index.html': ['Guides', 'true'],
    'about/index.html': ['About', 'page'],
    'contact/index.html': ['Contact', 'page'],
  };
  const markOf = (html, label) => {
    const at = html.indexOf(`>${label}</a>`);
    assert.notEqual(at, -1, `the navigation prints no ${label} link`);
    return /aria-current="([^"]+)"/.exec(html.slice(Math.max(0, at - 120), at))?.[1] ?? '';
  };
  for (const { path, html } of built(t)) {
    const want = expected[path];
    assert.notEqual(want, undefined, `${path} is a page this check does not know, so its mark is unproven`);
    const [label, mark] = want;
    const marks = (html.match(/aria-current=/g) ?? []).length;
    if (mark === '') {
      assert.equal(marks, 0, `${path} marks a link current, and its route is not one of the four the navigation prints`);
      continue;
    }
    assert.equal(markOf(html, label), mark, `${path} marks ${label} \`${markOf(html, label)}\` rather than \`${mark}\``);
    assert.equal(marks, 1, `${path} marks ${marks} links current, so the mark says nothing about where a reader is`);
  }
});
