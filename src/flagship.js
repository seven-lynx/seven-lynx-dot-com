// The two arms of the flagship caustic bench as server-rendered pages. They share one bench DOM
// (project rows, readout, fallback list and data attributes); the only difference between the
// pages is the one module script each loads, which is what makes the bake-off fair and keeps the
// WebGL bundle off every route that is not its own.

import {
  RenderError,
  escapeHtml,
  projectAccent,
  renderFooter,
  renderHead,
  renderHeader,
  url,
  word,
} from './render.js';

/** The two arms: route, script and the label the shared arm links print. */
export const FLAGSHIP = Object.freeze({
  webgl: Object.freeze({
    arm: 'webgl',
    route: '/flagship/caustic/',
    script: '/flagship/caustic.js',
    label: 'WebGL',
  }),
  baseline: Object.freeze({
    arm: 'baseline',
    route: '/flagship/caustic-2d/',
    script: '/flagship/caustic-2d.js',
    label: '2D baseline',
  }),
});

const TITLE = 'Single-Ring Caustic Bench';
const DESCRIPTION =
  'A standalone optical bench: one milled ring, a sliding specimen plate, and a collimated beam rendered in three passes.';

function optionalScalar(page, key) {
  const value = page.fields?.get(key);
  return typeof value === 'string' ? value : '';
}

function optionalList(page, key) {
  const value = page.fields?.get(key);
  return Array.isArray(value) ? value.join(' / ') : '';
}

function twoDigit(value) {
  return String(value).padStart(2, '0');
}

function viewOf(project, index, total, base) {
  const slug = word(project, 'slug', 'the bench links to the page by it');
  const title = word(project, 'title', 'the bench shows the name of the work');
  const summary = word(project, 'summary', 'the bench states no description');
  const status = word(project, 'status', 'the bench says its status');
  const type = word(project, 'type', 'the bench says what kind of work it is');
  const version = optionalScalar(project, 'version');
  return {
    slug,
    id: slug,
    title,
    summary,
    status,
    type,
    accent: projectAccent(project),
    version,
    stack: optionalList(project, 'stack'),
    platforms: optionalList(project, 'platforms'),
    number: twoDigit(index + 1),
    href: url(`/work/${slug}/`, base),
    initial: title.slice(0, 1).toUpperCase(),
    azimuth: ((index * 0.5) / Math.max(1, total)).toFixed(3),
    focal: (1.4 + (index % 5) * 0.35).toFixed(2),
  };
}

function renderRow(view, index) {
  const attributes = [
    'class="ns-row"',
    `href="${escapeHtml(view.href)}"`,
    'data-ns-row',
    `data-preview="${escapeHtml(view.slug)}"`,
    `data-ns-id="${escapeHtml(view.id)}"`,
    `data-ns-number="${view.number}"`,
    `data-ns-title="${escapeHtml(view.title)}"`,
    `data-ns-summary="${escapeHtml(view.summary)}"`,
    `data-ns-status="${escapeHtml(view.status)}"`,
    `data-ns-type="${escapeHtml(view.type)}"`,
    `data-ns-version="${escapeHtml(view.version)}"`,
    `data-ns-stack="${escapeHtml(view.stack)}"`,
    `data-ns-platforms="${escapeHtml(view.platforms)}"`,
    `data-ns-href="${escapeHtml(view.href)}"`,
    'data-ns-image=""',
    `data-ns-initial="${escapeHtml(view.initial)}"`,
    `data-ns-azimuth="${view.azimuth}"`,
    `data-ns-focal="${view.focal}"`,
  ];
  if (view.accent !== '') attributes.push(`data-accent="${escapeHtml(view.accent)}"`);
  if (index === 0) attributes.push('aria-current="true"');
  return [
    '<li>',
    `<a ${attributes.join(' ')}>`,
    `<span class="ns-num" aria-hidden="true">${view.number}</span>`,
    `<span class="ns-name">${escapeHtml(view.title)}</span>`,
    `<span class="ns-state" data-status="${escapeHtml(view.status)}">${escapeHtml(view.status)}</span>`,
    `<span class="ns-version">${escapeHtml(view.version === '' ? '-' : view.version)}</span>`,
    '</a>',
    '</li>',
  ].join('\n');
}

function renderReadout(view, total) {
  const fallback = (value) => escapeHtml(value === '' ? '-' : value);
  return [
    '<aside class="ns-readout" aria-labelledby="bench-readout-title">',
    `<p class="ns-eyebrow">Specimen <span data-ns-readout-index>${view.number} / ${twoDigit(total)}</span></p>`,
    `<h2 id="bench-readout-title" class="ns-readout-title" data-ns-readout-title>${escapeHtml(view.title)}</h2>`,
    `<p class="ns-readout-summary" data-ns-readout-summary>${escapeHtml(view.summary)}</p>`,
    '<dl class="ns-readout-list">',
    `<div><dt>State</dt><dd class="ns-readout-state" data-ns-readout-state data-status="${escapeHtml(view.status)}">${escapeHtml(view.status)}</dd></div>`,
    `<div><dt>Version</dt><dd data-ns-readout-version>${fallback(view.version)}</dd></div>`,
    `<div><dt>Stack</dt><dd data-ns-readout-stack>${fallback(view.stack)}</dd></div>`,
    `<div><dt>Platforms</dt><dd data-ns-readout-platforms>${fallback(view.platforms)}</dd></div>`,
    '</dl>',
    `<a class="ns-open" data-ns-open-link href="${escapeHtml(view.href)}">Open dossier <span aria-hidden="true">-&gt;</span></a>`,
    '</aside>',
  ].join('\n');
}

function renderFallback(views) {
  const items = views
    .map((view) =>
      [
        '<li>',
        `<a class="ns-all-name" href="${escapeHtml(view.href)}">${escapeHtml(view.title)}</a>`,
        `<span class="ns-state" data-status="${escapeHtml(view.status)}">${escapeHtml(view.status)}</span>`,
        `<span class="ns-version">${escapeHtml(view.version === '' ? '-' : view.version)}</span>`,
        `<p class="ns-all-summary">${escapeHtml(view.summary)}</p>`,
        `<p class="ns-all-meta">${escapeHtml(view.type)} / ${escapeHtml(view.stack === '' ? '-' : view.stack)} / ${escapeHtml(view.platforms === '' ? '-' : view.platforms)}</p>`,
        '</li>',
      ].join('\n'),
    )
    .join('\n');
  return [
    '<details class="ns-all" data-ns-all open>',
    `<summary>All work <span>${twoDigit(views.length)} projects</span></summary>`,
    `<ol class="ns-all-list">${items}</ol>`,
    '</details>',
  ].join('\n');
}

/**
 * One arm page. `arm` is `webgl` or `baseline`, `site` and `projects` are the build's pages, and
 * `base` reaches every link. Both arms print the same bench HTML; only the script tag changes.
 */
export function renderFlagshipPage({ arm = 'webgl', site, projects = [], base = '/', origin = '' } = {}) {
  const selected = FLAGSHIP[arm];
  if (selected === undefined) {
    throw new RenderError(`renderFlagshipPage: ${arm} is not an arm this bench has`);
  }
  if (site?.file === undefined) {
    throw new RenderError('renderFlagshipPage: no site page was passed (content/site.md)');
  }
  if (projects.length === 0) {
    throw new RenderError('renderFlagshipPage: content/projects/ holds no page, and the bench lists the work');
  }
  const siteTitle = word(site, 'title', 'no page title can carry the site name');
  const views = projects.map((project, index) => viewOf(project, index, projects.length, base));
  const first = views[0];
  const count = twoDigit(views.length);
  const armLinks = [FLAGSHIP.webgl, FLAGSHIP.baseline]
    .map((entry) => `<a href="${escapeHtml(url(entry.route, base))}">${escapeHtml(entry.label)}</a>`)
    .join(' / ');

  return [
    ...renderHead({ title: `${TITLE} - ${siteTitle}`, description: DESCRIPTION, base, path: selected.route, siteName: siteTitle, origin }),
    '<body class="ns-page">',
    renderHeader({ site, base }),
    '<main id="main" class="ns-home">',
    '<div class="ns-bench ns-flagship">',
    '<nav class="ns-index" aria-label="Project index">',
    '<div class="ns-index-head">',
    '<p class="ns-eyebrow"><span class="ns-led" aria-hidden="true"></span>Seven Lynx / Optical Bench</p>',
    '<div class="ns-wordmark"><h1>Single-Ring Caustic Bench</h1></div>',
    '<p class="pitch ns-pitch">One milled ring, one sliding specimen plate, and a collimated beam proved in three passes.</p>',
    `<p class="ns-eyebrow">Index <span>${count} machines</span></p>`,
    `<ol class="ns-list">${views.map((view, index) => renderRow(view, index)).join('\n')}</ol>`,
    '<p class="ns-hint">Hover or focus a machine; arrow keys move selection.</p>',
    '</div>',
    '</nav>',
    '<section class="ns-stage" aria-label="Caustic bench stage">',
    '<canvas class="ns-stage-canvas" data-flagship-canvas aria-hidden="true" width="1440" height="810"></canvas>',
    '<p class="ns-hint" data-bench-status aria-live="polite">Bench ready.</p>',
    `<button type="button" class="ns-open ns-freeze" data-freeze aria-pressed="false">Freeze optics</button>`,
    `<p class="ns-hint">Arms: ${armLinks}</p>`,
    '</section>',
    renderReadout(first, views.length),
    '</div>',
    renderFallback(views),
    '</main>',
    renderFooter({ site }),
    `<script type="module" src="${escapeHtml(url(selected.script, base))}"></script>`,
    '</body>',
    '</html>',
    '',
  ].join('\n');
}
