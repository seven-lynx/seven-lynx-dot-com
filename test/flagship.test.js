// `27-flagship-caustic-bench/01-single-ring-caustic-bench-prototype`: the pure half and the built
// half of the two bench arms. The browser measurements live in `tools/measure-flagship.mjs`; this
// file proves the spring, director, lifecycle, shader structure, build output, shared DOM, no-JS
// content, route-scoped scripts and bundle budgets without needing Chrome.

import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { brotliCompressSync } from 'node:zlib';

import { PERFORMANCE_BUDGETS, buildSite } from '../src/build.js';
import { MAX_FRAME_DELTA, createStageController } from '../src/flagship/lifecycle.js';
import { MAX_DELTA, SPRING, createSpring, stepSpring } from '../src/flagship/spring.js';
import {
  PASS_COUNT,
  PASS_NAMES,
  POSTER_AZIMUTH,
  TIERS,
  sceneFor,
  summarize,
  tierFor,
} from '../src/flagship/scene.js';
import { BACK_FRAGMENT, POST_FRAGMENT, REFRACT_FRAGMENT, VERTEX_SHADER } from '../src/flagship/shaders.js';
import { NOISE_GLSL } from '../src/flagship/noise.js';

const ROOT = fileURLToPath(new URL('../', import.meta.url));

function page(fields, body = '') {
  const lines = ['---', ...fields.map(([key, value]) => `${key}: ${value}`), '---'];
  if (body !== '') lines.push('', body);
  return `${lines.join('\n')}\n`;
}

function contentTree() {
  const root = mkdtempSync(join(tmpdir(), 'seven-lynx-flagship-'));
  const files = {
    'content/site.md': page([
      ['title', 'seven-lynx'],
      ['summary', 'Software and articles, presented equally well.'],
    ]),
    'content/about.md': page([['title', '"About"'], ['summary', '"One line about the person."']], '## About\n\nWords.'),
    'content/contact.md': page(
      [['title', '"Contact"'], ['summary', '"One line about reaching out."'], ['links.email', '"mailto:seven@example.com"']],
      '## Contact\n\nWords.',
    ),
    'content/projects/calotype.md': page(
      [
        ['title', '"calotype"'],
        ['slug', '"calotype"'],
        ['summary', '"Batch render local image models."'],
        ['status', '"in-development"'],
        ['type', '"cli"'],
        ['accent', '"pine"'],
        ['featured', '"true"'],
        ['tags', '[cli]'],
        ['version', '"0.6.1"'],
        ['stack', '[Node.js, SQLite]'],
        ['platforms', '[Windows, Linux]'],
      ],
      '## Overview\n\ncalotype is one page.\n\n## What it does\n\nWords.\n\n## How to try it\n\nWords.',
    ),
    'content/projects/roam.md': page(
      [
        ['title', '"roam"'],
        ['slug', '"roam"'],
        ['summary', '"A field notebook."'],
        ['status', '"released"'],
        ['type', '"application"'],
        ['accent', '"teal"'],
        ['featured', '"false"'],
        ['tags', '[notes]'],
      ],
      '## Overview\n\nroam is one page.\n\n## What it does\n\nWords.\n\n## How to try it\n\nWords.',
    ),
    'content/articles/one-step-one-commit.md': page(
      [
        ['title', '"One step, one commit"'],
        ['slug', '"one-step-one-commit"'],
        ['summary', '"One sentence about the loop."'],
        ['published', '"2026-12-04"'],
        ['featured', '"false"'],
        ['tags', '[workflow]'],
        ['reading_time', '"4"'],
        ['table_of_contents', '"false"'],
      ],
      '## Overview\n\nWords.',
    ),
  };
  for (const [name, text] of Object.entries(files)) {
    const path = join(root, name);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, text);
  }
  return root;
}

function built(t, base = '/') {
  const root = contentTree();
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const outRoot = join(root, 'dist');
  buildSite({ contentRoot: join(root, 'content'), outRoot, base });
  return outRoot;
}

function fakeClock() {
  let time = 0;
  let nextId = 1;
  const queue = new Map();
  return {
    now: () => time,
    advance: (ms) => {
      time += ms;
    },
    requestFrame: (callback) => {
      const id = nextId;
      nextId += 1;
      queue.set(id, callback);
      return id;
    },
    cancelFrame: (id) => queue.delete(id),
    flush: (timestamp = time) => {
      const entries = [...queue.entries()];
      queue.clear();
      for (const [, callback] of entries) callback(timestamp);
    },
    get pending() {
      return queue.size;
    },
  };
}

test('runtime dependency stays marked, and the build-time bundler pair is pinned exact', () => {
  const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));
  assert.deepEqual(Object.keys(pkg.dependencies ?? {}), ['marked']);
  assert.deepEqual(Object.keys(pkg.devDependencies ?? {}).sort(), ['esbuild', 'three']);
  assert.match(pkg.devDependencies.three, /^\d+\.\d+\.\d+$/);
  assert.match(pkg.devDependencies.esbuild, /^\d+\.\d+\.\d+$/);
  const caustic = readFileSync(join(ROOT, 'src/flagship/caustic.js'), 'utf8');
  const imports = [...caustic.matchAll(/from\s+'([^']+)'/g)].map((match) => match[1]);
  assert.deepEqual(imports.filter((name) => !name.startsWith('./')), ['three']);
  assert.ok(!/\b(gsap|theatre|lenis|rapier|babylon)\b/i.test(caustic), 'the WebGL arm imports a blocked library');
});

test('ashima 3D noise is vendored with its source commit, licence and curl wrapper', () => {
  const source = readFileSync(join(ROOT, 'src/flagship/noise.js'), 'utf8');
  assert.match(source, /6abed1e77ed1e18b181627c35f688eb30c9fe75e/);
  assert.match(source, /MIT License/);
  assert.match(source, /ashima\/webgl-noise/);
  assert.match(NOISE_GLSL, /float snoise\(vec3 v\)/);
  assert.match(NOISE_GLSL, /vec3 curlNoise\(vec3 p\)/);
});

test('the pointer spring is damped, lagging, settles and caps a long frame', () => {
  assert.deepEqual({ ...SPRING }, { stiffness: 60, damping: 18, mass: 2.4 });
  const spring = createSpring();
  let max = 0;
  for (let index = 0; index < 240; index += 1) {
    stepSpring(spring, 1 / 60, 1);
    max = Math.max(max, spring.x);
  }
  assert.ok(max > 1.0 && max < 1.08, `the spring overshoot is ${max}, not a subtle micro-oscillation`);
  assert.ok(Math.abs(spring.x - 1) < 0.02, `the spring did not settle on its target: x=${spring.x}`);
  assert.ok(Math.abs(spring.v) < 0.05, `the spring is still moving: v=${spring.v}`);

  const a = createSpring();
  const b = createSpring();
  stepSpring(a, 10, 1);
  stepSpring(b, MAX_DELTA, 1);
  assert.ok(Number.isFinite(a.x) && Math.abs(a.x - b.x) < 1e-9, 'a long frame was not capped at MAX_DELTA');
});

test('the director tiers DPR, locks the poster angle and widens spread with velocity', () => {
  assert.equal(TIERS.desktop.dprCap, 1.75);
  assert.equal(TIERS.mobile.dprCap, 1.25);
  assert.equal(tierFor(1440, 3).pixelRatio, 1.75);
  assert.equal(tierFor(390, 3).pixelRatio, 1.25);
  assert.equal(tierFor(390, 1).name, 'mobile');
  assert.equal(tierFor(1024, 1).name, 'desktop');

  const slow = sceneFor({ items: [{ id: 'a', accent: 'pine', focal: 1.4 }], selected: 0, pointer: { x: 0, y: 0 }, velocity: 0, slide: 0 });
  const fast = sceneFor({ items: [{ id: 'a', accent: 'pine', focal: 1.4 }], selected: 0, pointer: { x: 0, y: 0 }, velocity: 1, slide: 0 });
  assert.ok(Math.abs(slow.azimuth - POSTER_AZIMUTH) < 1e-9, 'the static poster is not locked at 32 degrees');
  assert.ok(fast.spread > slow.spread, 'velocity did not widen the chromatic spread');
  assert.equal(slow.focal, 1.4);
  const stats = summarize([1, 2, 3, 4, 100]);
  assert.equal(stats.p50, 3);
  assert.equal(stats.max, 100);
  assert.equal(stats.count, 5);
});

test('reduced motion draws one poster frame and exactly one more on select', () => {
  const clock = fakeClock();
  const draws = [];
  const controller = createStageController({
    reducedMotion: true,
    render: (frame) => draws.push(frame),
    requestFrame: clock.requestFrame,
    cancelFrame: clock.cancelFrame,
    now: clock.now,
  });
  assert.equal(controller.framesRendered, 1, 'reduced motion did not stop after the poster frame');
  assert.equal(clock.pending, 0, 'reduced motion scheduled a rAF loop');
  controller.select();
  assert.equal(controller.framesRendered, 2, 'one select did not draw exactly one new static frame');
  assert.equal(clock.pending, 0, 'select restarted the loop under reduced motion');

  controller.setReducedMotion(false);
  assert.equal(clock.pending, 1, 'dropping reduced motion did not start the loop');
  clock.flush(1000);
  assert.equal(controller.framesRendered, 3);
  controller.setReducedMotion(true);
  assert.equal(clock.pending, 0, 'turning reduced motion on did not stop the loop');
  assert.equal(controller.framesRendered, 4, 'turning reduced motion on did not draw the static poster');
});

test('pause, visibility and a long resume keep the frame count and delta honest', () => {
  const clock = fakeClock();
  const deltas = [];
  const controller = createStageController({
    render: ({ dt }) => deltas.push(dt),
    requestFrame: clock.requestFrame,
    cancelFrame: clock.cancelFrame,
    now: clock.now,
  });
  assert.equal(controller.framesRendered, 1);
  assert.equal(clock.pending, 1);
  clock.flush(1000);
  clock.flush(1016);
  assert.equal(controller.framesRendered, 3);

  controller.setPaused(true);
  assert.equal(clock.pending, 0, 'pause left a frame scheduled');
  const pausedAt = controller.framesRendered;
  clock.flush(2000);
  assert.equal(controller.framesRendered, pausedAt, 'frames advanced while paused');
  assert.equal(controller.select(), false, 'select painted while paused');
  controller.setPaused(false);
  assert.equal(clock.pending, 1, 'releasing pause did not resume');
  clock.flush(3000);
  assert.ok(controller.lastDelta <= MAX_FRAME_DELTA, 'resume jumped past the delta cap');

  controller.setHidden(true);
  assert.equal(clock.pending, 0, 'hiding the page left a frame scheduled');
  const hiddenAt = controller.framesRendered;
  clock.advance(60000);
  clock.flush(63000);
  assert.equal(controller.framesRendered, hiddenAt, 'frames advanced while hidden');
  controller.setHidden(false);
  assert.equal(clock.pending, 1, 'showing the page did not resume');
  clock.flush(90000);
  clock.advance(100000);
  clock.flush(190000);
  assert.ok(
    deltas.every((delta) => delta <= MAX_FRAME_DELTA),
    `a rendered delta exceeded ${MAX_FRAME_DELTA}: ${deltas.join(', ')}`,
  );
});

test('the WebGL arm has three passes, an RGB refraction pass and ashima noise in pass one', () => {
  assert.equal(PASS_COUNT, 3);
  assert.deepEqual([...PASS_NAMES], ['back', 'refraction', 'post']);
  assert.match(VERTEX_SHADER, /gl_Position/);
  assert.match(BACK_FRAGMENT, /snoise\(/);
  assert.match(BACK_FRAGMENT, /curlNoise|uAzimuth/);
  assert.match(REFRACT_FRAGMENT, /uniform sampler2D tBack/);
  const taps = [...REFRACT_FRAGMENT.matchAll(/sampleBack\(vUv \+ offUv/g)];
  assert.equal(taps.length, 3, 'the refraction pass does not take the three spectral taps');
  assert.match(REFRACT_FRAGMENT, /sampleBack\([^)]*\)\.r/);
  assert.match(REFRACT_FRAGMENT, /sampleBack\([^)]*\)\.g/);
  assert.match(REFRACT_FRAGMENT, /sampleBack\([^)]*\)\.b/);
  assert.match(POST_FRAGMENT, /uniform sampler2D tGlass/);
  assert.match(POST_FRAGMENT, /sampleScene/);

  const arm = readFileSync(join(ROOT, 'src/flagship/caustic.js'), 'utf8');
  const draws = [...arm.matchAll(/renderer\.render\(scene, camera\)/g)];
  assert.equal(draws.length, 3, 'the WebGL arm does not draw exactly three passes');
  assert.match(arm, /prefers-reduced-motion/);
  assert.match(arm, /visibilitychange/);
  assert.match(arm, /aria-pressed/);
});

test('both arms build on one bench DOM, differ only by script, and stay complete without JS', (t) => {
  const outRoot = built(t);
  const webgl = readFileSync(join(outRoot, 'flagship', 'caustic', 'index.html'), 'utf8');
  const baseline = readFileSync(join(outRoot, 'flagship', 'caustic-2d', 'index.html'), 'utf8');
  assert.ok(webgl.includes('/flagship/caustic.js'), 'the WebGL route does not load its bundle');
  assert.ok(webgl.includes('src="/site.js"'), 'the WebGL route lost the shared shell script');
  assert.ok(!webgl.includes('/flagship/caustic-2d.js'), 'the WebGL route loads the 2D bundle');
  assert.ok(baseline.includes('/flagship/caustic-2d.js'), 'the baseline route does not load its bundle');
  assert.ok(!baseline.includes('/flagship/caustic.js'), 'the baseline route loads the WebGL bundle');

  const normalise = (html) => html.replace(/\/flagship\/caustic(?:-2d)?\.js/g, 'ARM.js');
  assert.equal(normalise(webgl), normalise(baseline), 'the two arms do not share the same bench DOM');

  for (const html of [webgl, baseline]) {
    assert.ok(html.includes('data-ns-row'), 'the bench rows are missing from the HTML');
    assert.ok(html.includes('data-ns-id="calotype"'), 'the bench row carries no ns id');
    assert.ok(html.includes('data-ns-focal="1.40"'), 'the bench row carries no focal attribute');
    assert.ok(html.includes('data-accent="pine"'), 'the bench row carries no accent attribute');
    assert.ok(html.includes('<span class="ns-state" data-status="in-development">in-development</span>'), 'a project status is not in the HTML');
    assert.ok(html.includes('Batch render local image models.'), 'a project summary is not in the HTML');
    assert.ok(html.includes('roam'), 'not every project row is in the HTML');
    assert.ok(html.includes('<details class="ns-all" data-ns-all open>'), 'the complete no-script fallback list is not open in the HTML');
    assert.ok(html.includes('class="ns-all-name" href="/work/roam/"'), 'the fallback list prints no project link');
    assert.ok(html.includes('data-flagship-canvas aria-hidden="true"'), 'the canvas is not hidden from the accessibility tree');
    assert.ok(html.includes('data-freeze aria-pressed="false"'), 'the freeze control is not a labelled toggle');
    assert.ok(html.includes('Freeze optics'), 'the freeze control has no name');
    assert.ok(html.includes('href="/flagship/caustic-2d/"'), 'the arms are not linked to each other');
  }

  const article = readFileSync(join(outRoot, 'articles', 'one-step-one-commit', 'index.html'), 'utf8');
  assert.ok(!article.includes('flagship/caustic'), 'an article page imports the WebGL bundle');
  const home = readFileSync(join(outRoot, 'index.html'), 'utf8');
  assert.ok(!home.includes('flagship/caustic'), 'the home page imports the flagship bundle');
});

test('the flagship routes and bundles move under --base', (t) => {
  const outRoot = built(t, '/seven-lynx-dot-com/');
  const html = readFileSync(join(outRoot, 'flagship', 'caustic', 'index.html'), 'utf8');
  assert.ok(html.includes('src="/seven-lynx-dot-com/flagship/caustic.js"'), 'the WebGL bundle is not under --base');
  assert.ok(html.includes('href="/seven-lynx-dot-com/work/calotype/"'), 'the bench rows are not under --base');
  assert.ok(html.includes('href="/seven-lynx-dot-com/flagship/caustic-2d/"'), 'the arm link is not under --base');
  assert.ok(!html.includes('src="/flagship/caustic.js"'), 'a bundle link escaped --base');
});

test('the flagship bundles stay inside the measured budgets and only their route loads them', (t) => {
  const outRoot = built(t);
  const caustic = readFileSync(join(outRoot, 'flagship', 'caustic.js'));
  const baseline = readFileSync(join(outRoot, 'flagship', 'caustic-2d.js'));
  const site = readFileSync(join(outRoot, 'site.js'));
  const brotli = brotliCompressSync(caustic).length + brotliCompressSync(site).length;
  assert.ok(
    brotli <= PERFORMANCE_BUDGETS.flagshipJsBrotli,
    `the WebGL route loads ${brotli} bytes brotli, over ${PERFORMANCE_BUDGETS.flagshipJsBrotli}`,
  );
  assert.ok(
    baseline.length <= PERFORMANCE_BUDGETS.flagshipBaselineRaw,
    `the 2D baseline bundle weighs ${baseline.length} bytes raw, over ${PERFORMANCE_BUDGETS.flagshipBaselineRaw}`,
  );
  assert.ok(caustic.length > 100 * 1024, 'the WebGL bundle is suspiciously small, so three.js may not be bundled');
  assert.ok(!readFileSync(join(outRoot, 'flagship', 'caustic.js'), 'utf8').includes('gsap'), 'a blocked library reached the bundle');
  assert.equal(existsSync(join(outRoot, 'flagship', 'caustic.js')), true);
});

test('the shell script announces the selected bench row with ns:select', () => {
  const site = readFileSync(join(ROOT, 'src/site.js'), 'utf8');
  assert.ok(site.includes("'ns:select'"), 'src/site.js does not dispatch the ns:select event the bench listens for');
  assert.ok(site.includes('CustomEvent'), 'src/site.js does not construct the selection event');
});
