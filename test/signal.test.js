// The Signal Map is one deterministic inline SVG built from the same two arrays the home page
// already holds. These tests hold the three claims the map makes: a node's place comes from its
// slug's hash rather than the array order, a link exists only where two pages share a tag, and the
// output is one decorative, byte-stable document that names no clock or random source.

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { renderSignalMap, signalGraph, signalHash } from '../src/signal.js';

/** One page as the parser hands the renderer: a `file` and the fields map the arrays carry. */
function page(slug, tags = []) {
  return { file: `content/example/${slug}.md`, fields: new Map([['slug', slug], ['tags', tags]]) };
}

const SOURCE = readFileSync(new URL('../src/signal.js', import.meta.url), 'utf8');

test('the graph is deterministic and places each slug from its own hash', () => {
  const projects = [page('calotype', ['cli']), page('clipspindle', ['nodejs'])];
  const articles = [page('article-one', ['cli'])];
  const first = signalGraph({ projects, articles });
  const second = signalGraph({ projects, articles });
  assert.deepEqual(second, first, 'two calls on the same arrays printed different graphs');
  assert.equal(first.nodes.length, 3, 'one page in the arrays lost its node');

  const reversed = signalGraph({ projects: [...projects].reverse(), articles });
  const places = (graph) => Object.fromEntries(graph.nodes.map((node) => [node.slug, [node.x, node.y, node.ring]]));
  assert.deepEqual(
    places(reversed),
    places(first),
    'a node moved when the array order changed, so its place is not the hash of its slug',
  );

  for (const node of first.nodes) {
    const hash = signalHash(node.slug);
    assert.equal(node.ring, hash % 3, `${node.slug} is not on the ring its hash picks`);
    assert.ok(node.x >= 0 && node.x <= 420 && node.y >= 0 && node.y <= 420, `${node.slug} is outside the viewBox`);
    assert.equal(typeof node.x, 'number', `${node.slug} has no numeric x coordinate`);
  }
  assert.notDeepEqual(
    places(first).calotype,
    places(first).clipspindle,
    'two different slugs landed on one point, so the hash is not placing nodes',
  );
});

test('a link exists only where two pages share a tag', () => {
  const projects = [
    page('alpha', ['shared', 'only']),
    page('beta', ['shared', 'other']),
    page('gamma', ['solo']),
  ];
  const articles = [page('delta', ['other', 'shared']), page('epsilon', ['quiet'])];
  const { links } = signalGraph({ projects, articles });
  const pairs = links.map(({ from, to }) => [from, to].sort().join('|')).sort();
  assert.deepEqual(
    pairs,
    ['alpha|beta', 'alpha|delta', 'beta|delta'],
    'a link appeared where no tag was shared, or a shared tag printed no link',
  );
  for (const link of links) {
    assert.ok(link.tags.length > 0, `${link.from} and ${link.to} are linked with no shared tag`);
  }
});

test('the map is one aria-hidden inline SVG with rings, dashed links and a stagger index', () => {
  const projects = [page('alpha', ['shared', 'only']), page('beta', ['shared', 'other'])];
  const articles = [page('delta', ['other', 'shared'])];
  const svg = renderSignalMap({ projects, articles });
  assert.match(
    svg,
    /^<svg class="signal-map" viewBox="0 0 420 420" aria-hidden="true" focusable="false">/,
    'the map is not one decorative inline SVG at the viewBox it draws in',
  );
  assert.equal((svg.match(/class="signal-ring"/g) ?? []).length, 3, 'the radial orbit lost a ring');
  assert.equal((svg.match(/class="signal-node"/g) ?? []).length, 3, 'one page in the arrays lost its dot');
  assert.equal((svg.match(/class="signal-link"/g) ?? []).length, 3, 'the shared-tag pairs lost a dashed link');
  assert.equal(
    (svg.match(/stroke-dasharray="4 6"/g) ?? []).length,
    3,
    'a link is solid rather than a dashed possibility',
  );
  assert.deepEqual(
    [...svg.matchAll(/style="--i:(\d+)"/g)].map(([, index]) => Number(index)),
    [0, 1, 2],
    'the links carry no consecutive stagger indexes for the sheet to turn into a draw order',
  );
  assert.ok(!svg.includes('<a '), 'the decorative map prints a link a keyboard reader can tab to');
  assert.ok(!svg.includes('<img'), 'the decorative map prints a picture a screen reader has to describe');
});

test('the map is byte-stable and uses no clock or random source', () => {
  const projects = [page('alpha', ['shared'])];
  const articles = [page('delta', ['shared'])];
  assert.equal(
    renderSignalMap({ projects, articles }),
    renderSignalMap({ projects, articles }),
    'the same arrays printed different map bytes on two calls',
  );
  assert.ok(
    !/Math\.random|Date\b|performance\.now|crypto\./.test(SOURCE),
    'src/signal.js reaches for a clock or a random source, so the map is not deterministic',
  );
});

test('an empty tree still prints the decorative orbit, with no dots or links', () => {
  const svg = renderSignalMap({});
  assert.match(svg, /^<svg class="signal-map"/, 'an empty library printed no decorative map at all');
  assert.equal((svg.match(/class="signal-ring"/g) ?? []).length, 3, 'the empty map lost its rings');
  assert.equal((svg.match(/class="signal-node"/g) ?? []).length, 0, 'an empty library invented a node');
  assert.equal((svg.match(/class="signal-link"/g) ?? []).length, 0, 'an empty library invented a link');
});

test('a full library map stays under the 8 KB hero SVG budget', () => {
  const projects = [
    page('p1', ['cli', 'local-first']),
    page('p2', ['nodejs', 'local-first']),
    page('p3', ['pidog', 'raspberry-pi', 'hardware']),
    page('p4', ['web', 'android']),
    page('p5', ['self-hosted', 'llm']),
    page('p6', ['self-hosted', 'media']),
  ];
  const articles = [
    page('g0', ['nodejs', 'build']),
    page('g1', ['pidog', 'raspberry-pi']),
    page('g2', ['web', 'accessibility']),
    page('g3', ['nodejs', 'markdown']),
    ...['g4', 'g5', 'g6', 'g7', 'g8'].map((slug) => page(slug, ['houndmind', 'pidog', 'raspberry-pi'])),
    page('g9', ['workflow', 'git']),
    page('g10', ['self-hosted', 'nodejs', 'workflow']),
    page('g11', ['web', 'search']),
    page('g12', ['self-hosted', 'local-first']),
  ];
  const svg = renderSignalMap({ projects, articles });
  const bytes = Buffer.byteLength(svg, 'utf8');
  assert.ok(bytes < 8 * 1024, `a full library map is ${bytes} bytes, over the 8 KB hero SVG budget`);
});
