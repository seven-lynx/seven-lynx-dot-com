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

/**
 * The `## Status` section of a page, as text: from its heading to the next heading of the same or a
 * higher level - markdown `## `, or the `h2` the renderer prints around its own section titles. A
 * claim about a client's release belongs here, and this is the section a test reads before a build
 * and after one.
 */
/**
 * The paragraph about the Android clients, from the line that opens it to the blank line that ends
 * it: the one place the page says what those builds are. It moved between sections once already, so
 * the test finds it by the words that open it rather than by the heading above it.
 */
function androidParagraph(text) {
  const lines = text.split(/\r?\n/);
  const start = lines.findIndex((line) => /^(A build for|Android TV, Fire TV)/i.test(line.trim()));
  if (start === -1) return '';
  const end = lines.findIndex((line, index) => index > start && line.trim() === '');
  return lines.slice(start, end === -1 ? lines.length : end).join('\n');
}

// The Videodyne page claimed a store release in the paragraph on the Android clients on
// 2026-12-31 (#43), and no listing exists or is planned. A reader who saw it went looking for an app
// that was never coming, so the word is held out of that paragraph - in the source before the build,
// and in the page after it, because the two are written from different inputs.
test('the Videodyne Android paragraph claims no store release', () => {
  const file = 'content/projects/videodyne.md';
  const text = readFileSync(path.join(ROOT, 'videodyne.md'), 'utf8');
  const paragraph = androidParagraph(text);
  assert.notEqual(paragraph.trim(), '', `${file} carries no paragraph about the Android clients`);
  assert.doesNotMatch(
    paragraph,
    /\bstore\b|\bPlay\b/i,
    `${file} says "store" or "Play" about the Android clients: no listing exists and none is planned, so they are described as beta builds installed directly`,
  );
  const site = {
    file: 'content/site.md',
    ...parseFrontMatter(readFileSync(SITE, 'utf8'), { file: 'content/site.md' }),
  };
  const project = { file, ...parseFrontMatter(text, { file }) };
  const html = renderProjectPage(project, { site });
  const rendered = androidParagraph(html);
  assert.doesNotMatch(rendered, /\bstore\b|\bPlay\b/i, 'the built Videodyne page carries "store" about the Android clients');
});
