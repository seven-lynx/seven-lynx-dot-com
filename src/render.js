// One page, one document. `renderProjectPage` takes the shape `src/frontmatter.js` returns - a
// `file`, the fields the page wrote and its body - and returns the HTML a browser opens: the
// document, its head, and the page. The site's own page is passed in for the title, because
// `content/site.md` is where the identity lives and a second copy of that word is the drift a reader
// meets first.
//
// The body is markdown and `marked` renders it. The words in front matter are text and are escaped,
// because a summary holding a `<` is a summary and not a tag. The body is not escaped a second time:
// marked has already done it, and an escaped escape prints `&amp;amp;` where the page wrote `&`.
//
// A field this renderer prints and the page does not carry stops here, by `file` and key, instead of
// printing a blank where a word should be. That is the renderer stating its own inputs, not a second
// copy of the schema: section 11 of `docs/plan.md` states which fields a page carries, and
// `test/content.test.js` holds every page to it. The build also has to fail on a page it cannot
// print, because a card with a blank in it is a defect only a reader sees.
//
// Every page is the same three parts, in the order section 10 asks for: a header carrying the site's
// name and the four links section 5 names, a main, and a footer holding the identity and the pitch.
// `url()` is the one place an `href` is built, because the same page serves under the path `--base`
// names - `/seven-lynx-dot-com/` until a `CNAME` names a domain - and a hard-coded path is a link
// that breaks on the first deploy.
//
// The home page is `renderHomePage`, and section 6 is what it prints: the hero (`renderHero`), the
// featured strip (`renderProjectCard` over the pages carrying `featured: "true"`), the selected
// guides (`renderGuideCard` over the featured ones and then the most recent) and one closing action.
// Its fourth part, the About preview, is not here: `content/site.md` carries no introduction for it
// and `/about/` has no words until `02-pages/05`, so the pitch is not printed twice on one page to
// fill the gap.
//
// The Work index is `renderWorkPage`, and section 7 is what it prints: the route's own word as its one
// `h1`, then every page in `content/projects/` as a card. The project page carries the frame section 7
// asks for beside the prose the file wrote: the words it was read from, then `images.N` as figures
// (`renderImageFigure`) and `links.*` as the actions that file offers.
//
// What is deliberately absent, and which step brings it. There is no stylesheet link: the CSS arrives
// with `02-pages/06`, and the class names the chrome and the cards carry are what it is written
// against. There is no filter, no search field and no empty state: `renderFilterControls`,
// `renderSearchInput` and `renderEmptyState` are `03-discovery/01`-`02`'s, because a control written
// before there is a second thing to sort costs a reader more than the list it orders. The skip link
// and the mark on the current page are `03-discovery`'s too, so what is here is the smallest shell
// that is a shell.

import { marked } from 'marked';

/** A page this renderer cannot print. The message carries `file` and the key, because that is the fix. */
export class RenderError extends Error {
  constructor(message) {
    super(message);
    this.name = 'RenderError';
  }
}

/** The five characters that end a text node or an attribute, and what each becomes. */
const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

/**
 * A word from a page, as text. Every template that prints a field needs this, so it is exported
 * rather than copied: a second escape map is a second answer to one question, and the one that is
 * wrong shows up as a broken attribute rather than as a failing test.
 */
export function escapeHtml(text) {
  return String(text ?? '').replace(/[&<>"']/g, (char) => ESCAPES[char]);
}

/** One scalar the renderer prints. `what` says what would be blank without it, so the fix is obvious. */
function word(page, key, what) {
  const value = page.fields?.get(key);
  if (typeof value !== 'string' || value === '') {
    throw new RenderError(`${page.file}: carries no \`${key}:\`, and ${what}`);
  }
  return value;
}

/** One inline list the renderer prints, refused the same way a scalar is. */
function list(page, key, what) {
  const value = page.fields?.get(key);
  if (!Array.isArray(value) || value.length === 0) {
    throw new RenderError(`${page.file}: carries no \`${key}:\`, and ${what}`);
  }
  return value;
}

/** The base a site is served from when nothing says otherwise: the tree's own root, which is `dist/`. */
const ROOT = '/';

/**
 * The four links every page prints, in the order section 5 sets them - the reading order is the tab
 * order. One table, so the navigation and anything else that names a route cannot drift apart.
 */
export const PRIMARY = [
  { label: 'Work', path: '/work/' },
  { label: 'Guides', path: '/guides/' },
  { label: 'About', path: '/about/' },
  { label: 'Contact', path: '/contact/' },
];

/**
 * The index's own row: section 5's first link, read from the table above so the page's `h1` is the
 * word the navigation already prints for the route instead of a second word for one place.
 */
const WORK = PRIMARY.find(({ path }) => path === '/work/');

/**
 * One picture is two fields, `images.N.path` and `images.N.alt`, and this is the pair read together:
 * the numbered key section 11 states, and the only two fields of it this renderer prints.
 */
const IMAGE = /^images\.(\d+)\.(path|alt)$/;

/**
 * The pictures a page carries: one `{ path, alt }` per `images.N`, in numeric order rather than the
 * order the file happens to write them, because the number is the order a person chose. A half pair
 * stops the build instead of printing a picture with no description or a caption under nothing: both
 * are what section 10 and the launch checklist ask about, and neither is visible from a browser tab.
 */
function imagesOf(page) {
  const groups = new Map();
  for (const [key, value] of page.fields ?? new Map()) {
    const matched = IMAGE.exec(key);
    if (matched === null) continue;
    const [, number, field] = matched;
    const group = groups.get(number) ?? {};
    if (typeof value === 'string' && value !== '') group[field] = value;
    groups.set(number, group);
  }
  return [...groups.entries()]
    .sort(([left], [right]) => Number(left) - Number(right))
    .map(([number, { path, alt }]) => {
      if (path === undefined || alt === undefined) {
        throw new RenderError(
          path === undefined
            ? `${page.file}: carries \`images.${number}.alt:\` and no \`images.${number}.path:\`, and a description with no picture under it is a caption for nothing`
            : `${page.file}: carries \`images.${number}.path:\` and no \`images.${number}.alt:\`, and a picture with no description is one a screen reader reads as "image"`,
        );
      }
      return { path, alt };
    });
}

/**
 * One internal link, under the base the site is served from - `/work/` at the root, and
 * `/seven-lynx-dot-com/work/` under that base. This is the only function in the tree that builds an
 * `href`, so a page cannot hold a path that survives one deploy and not the next. A value carrying a
 * scheme is not this site's link, and is returned as it was written.
 */
export function url(path, base = ROOT) {
  if (/^[a-z][a-z0-9+.-]*:/i.test(path) || path.startsWith('//')) return path;
  const prefix = `/${String(base ?? ROOT).replace(/^\/+|\/+$/g, '')}`;
  const tail = String(path).replace(/^\/+/, '');
  return prefix === ROOT ? `/${tail}` : `${prefix}/${tail}`;
}

/**
 * The four links as a navigation landmark. `aria-label` is what tells a screen reader which of the
 * page's lists this one is, and section 10 asks for the landmark rather than a marked-up list.
 */
export function renderPrimaryNav({ base = ROOT } = {}) {
  const items = PRIMARY.map(({ label, path }) => `<li><a href="${url(path, base)}">${escapeHtml(label)}</a></li>`);
  return [
    '<nav class="primary-nav" aria-label="Primary">',
    `<ul>${items.join('')}</ul>`,
    '</nav>',
  ].join('\n');
}

/**
 * The header: the site's name, linking home, and the four links beside it. It prints no heading, so
 * the `h1` inside `main` still opens the page's outline - a header that took the first heading would
 * give every page of the site the same outline.
 */
export function renderHeader({ site, base = ROOT } = {}) {
  if (site?.file === undefined) {
    throw new RenderError('renderHeader: no site page was passed (content/site.md), and the site name is what the header prints');
  }
  const name = word(site, 'title', 'every page header prints the site name');
  return [
    '<header class="site-header">',
    `<a class="site-name" href="${url('/', base)}">${escapeHtml(name)}</a>`,
    renderPrimaryNav({ base }),
    '</header>',
  ].join('\n');
}

/**
 * The footer: the identity and the pitch, printed from `content/site.md` - the same two words the
 * head and the last line of the page hold. It takes no base because it prints no link, and section 6
 * keeps a closing block short rather than a second copy of the navigation.
 */
export function renderFooter({ site } = {}) {
  if (site?.file === undefined) {
    throw new RenderError('renderFooter: no site page was passed (content/site.md), and the footer restates the identity');
  }
  const name = word(site, 'title', 'the footer carries the site name');
  const pitch = word(site, 'summary', 'the footer states the one line the site is');
  return [
    '<footer class="site-footer">',
    `<p class="site-name">${escapeHtml(name)}</p>`,
    `<p class="pitch">${escapeHtml(pitch)}</p>`,
    '</footer>',
  ].join('\n');
}

/**
 * One status word as the badge a card and a page print. It is the word the file wrote and never a
 * prettier one, so a card and the page it links to cannot disagree about which release exists;
 * `data-status` is the hook a colour is written against, and it gives the stylesheet no fifth value
 * to learn.
 */
export function renderStatusBadge(status) {
  return `<span class="status" data-status="${escapeHtml(status)}">${escapeHtml(status)}</span>`;
}

/** The tags as one list, in the order the file wrote them, because that order is a choice a person made. */
export function renderTagList(tags) {
  return `<ul class="tags">${tags.map((tag) => `<li>${escapeHtml(tag)}</li>`).join('')}</ul>`;
}

/** The two actions the hero offers, in the order section 6 states them. */
const ACTIONS = [
  { label: 'Explore my work', path: '/work/' },
  { label: 'Read the guides', path: '/guides/' },
];

/** The one next step section 6 ends the page with: the route the hero does not already offer. */
const CLOSING = { label: 'Get in touch', path: '/contact/' };

/**
 * The hero, which is section 6's first part: the identity as the page's one `h1`, the pitch, and the
 * two actions. It prints no picture and no third link, because the point of the block is that the
 * work starts below it rather than after something that has to finish first.
 */
export function renderHero({ site, base = ROOT } = {}) {
  if (site?.file === undefined) {
    throw new RenderError('renderHero: no site page was passed (content/site.md), and the hero prints the identity and the pitch');
  }
  const name = word(site, 'title', 'the hero prints the identity, and content/site.md is where it lives');
  const pitch = word(site, 'summary', 'the hero states the one line the site is');
  const actions = ACTIONS.map(
    ({ label, path }) => `<a class="action" href="${escapeHtml(url(path, base))}">${escapeHtml(label)}</a>`,
  );
  return [
    '<section class="hero" aria-labelledby="hero-title">',
    `<h1 id="hero-title">${escapeHtml(name)}</h1>`,
    `<p class="pitch">${escapeHtml(pitch)}</p>`,
    `<p class="actions">${actions.join('')}</p>`,
    '</section>',
  ].join('\n');
}

/**
 * One project as the card a strip or an index prints: the name linking its page, the one-sentence
 * description, the status word, the tags, and the slot section 6 calls "a visual preview, screenshot,
 * or carefully designed placeholder". The slot holds the page's first picture when it has one, and the
 * empty div a stylesheet dresses by `data-type` when it has not - the picture is decorative there,
 * because the card's own words carry the meaning and the page prints the same picture with its `alt`.
 *
 * `heading` is the level the page nests the card at, so a card is one rendering placed once rather
 * than two cards: the home page's strip sits under an `h2` and prints `h3`, and the Work index opens on
 * its `h1` and prints `h2`. A level a browser has no element for is refused, because `<h7>` is an
 * outline no reader can walk.
 */
export function renderProjectCard(project, { base = ROOT, heading = 3 } = {}) {
  if (project?.file === undefined) {
    throw new RenderError('renderProjectCard: the project page carries no `file`, and a refusal has to say where to fix it');
  }
  if (!Number.isInteger(heading) || heading < 2 || heading > 6) {
    throw new RenderError(`renderProjectCard: ${heading} is not a heading level, and a card prints h2 to h6`);
  }
  const slug = word(project, 'slug', 'the card links to the page by it');
  const title = word(project, 'title', 'the card shows the name of the work');
  const summary = word(project, 'summary', 'the card states no description');
  const status = word(project, 'status', 'a card and its page print that word');
  const type = word(project, 'type', 'the preview slot is dressed by it');
  const tags = list(project, 'tags', 'the card lists the tags the work is found by');
  const [picture] = imagesOf(project);
  const preview =
    picture === undefined
      ? `<div class="card-preview" data-type="${escapeHtml(type)}" aria-hidden="true"></div>`
      : `<div class="card-preview" data-type="${escapeHtml(type)}" aria-hidden="true"><img src="${escapeHtml(url(picture.path, base))}" alt="" loading="lazy" decoding="async"></div>`;
  return [
    '<article class="project-card">',
    preview,
    `<h${heading}><a href="${escapeHtml(url(`/work/${slug}/`, base))}">${escapeHtml(title)}</a></h${heading}>`,
    `<p class="summary">${escapeHtml(summary)}</p>`,
    `<p class="meta">${renderStatusBadge(status)}</p>`,
    renderTagList(tags),
    '</article>',
  ].join('\n');
}

/**
 * Every picture a page names as one figure: the `src` built by `url()` from the site root, and the
 * `alt` the file wrote printed on the `img`, because a description in the field and not on the element
 * is a description a screen reader never reads. A page that names none prints nothing - an empty
 * gallery is an empty box a reader scrolls past - and `imagesOf` is what refuses a half pair.
 */
export function renderImageFigure(page, { base = ROOT } = {}) {
  if (page?.file === undefined) {
    throw new RenderError('renderImageFigure: the page carries no `file`, and a refusal has to say where to fix it');
  }
  return imagesOf(page)
    .map(({ path, alt }) =>
      [
        '<figure class="figure">',
        `<img src="${escapeHtml(url(path, base))}" alt="${escapeHtml(alt)}" loading="lazy" decoding="async">`,
        '</figure>',
      ].join('\n'),
    )
    .join('\n');
}

/**
 * One guide as the card the home page prints. Section 9 asks a guide card to emphasise the title and
 * the summary rather than a picture, so it carries the date the guide was published and its reading
 * time - a stated number the build may format, which is what `src/frontmatter.js` says `reading_time`
 * is, and not a measurement taken here.
 */
export function renderGuideCard(guide, { base = ROOT } = {}) {
  if (guide?.file === undefined) {
    throw new RenderError('renderGuideCard: the guide page carries no `file`, and a refusal has to say where to fix it');
  }
  const slug = word(guide, 'slug', 'the card links to the guide by it');
  const title = word(guide, 'title', 'the card shows the name of the guide');
  const summary = word(guide, 'summary', 'the card states no description');
  const published = word(guide, 'published', 'the card says when the guide was published');
  const minutes = word(guide, 'reading_time', 'the card says how long the guide takes to read');
  const tags = list(guide, 'tags', 'the card lists the topics the guide is found by');
  return [
    '<article class="guide-card">',
    `<h3><a href="${escapeHtml(url(`/guides/${slug}/`, base))}">${escapeHtml(title)}</a></h3>`,
    `<p class="summary">${escapeHtml(summary)}</p>`,
    `<p class="meta"><time datetime="${escapeHtml(published)}">${escapeHtml(published)}</time> <span class="reading-time">${escapeHtml(minutes)} min read</span></p>`,
    renderTagList(tags),
    '</article>',
  ].join('\n');
}

/** How many guides the home page shows: section 6 calls it "a small set", and three is the small set. */
const SELECTED = 3;

/** When a guide was published. `YYYY-MM-DD` sorts as a string, so it is compared as one. */
function published(guide) {
  return String(guide.fields?.get('published') ?? '');
}

/**
 * The guides the home page shows: the ones the file marks `featured: "true"` first, then the most
 * recent, and never more than three. Two rules and one limit, in one function, so the selection is a
 * decision a reader can state rather than a sort that happened to happen.
 */
function selectedGuides(guides = []) {
  const recent = [...guides].sort((a, b) => published(b).localeCompare(published(a)));
  const featured = recent.filter((guide) => guide.fields?.get('featured') === 'true');
  const rest = recent.filter((guide) => guide.fields?.get('featured') !== 'true');
  return [...featured, ...rest].slice(0, SELECTED);
}

/**
 * The home page as one document, or a `RenderError` naming what it could not print. `projects` and
 * `guides` are the pages the build read, in the order it read them; which of them are featured is
 * section 6's rule, so the selection happens here instead of in a directory listing.
 *
 * The title is the site's one word: section 12 joins a page's own name and the site name, and this
 * page's own name is the site name, so `seven-lynx - seven-lynx` would be that rule applied to a page
 * that has no other name.
 */
export function renderHomePage({ site, projects = [], guides = [], base = ROOT } = {}) {
  if (site?.file === undefined) {
    throw new RenderError('renderHomePage: no site page was passed (content/site.md), and the home page prints the identity');
  }
  const siteTitle = word(site, 'title', 'no page title can carry the site name');
  const pitch = word(site, 'summary', 'the home page states the one line the site is');

  const featured = projects.filter((project) => project.fields?.get('featured') === 'true');
  if (featured.length === 0) {
    throw new RenderError(
      'renderHomePage: no page in content/projects/ carries `featured: "true"`, and section 6 shows one to three of them',
    );
  }
  const selected = selectedGuides(guides);

  const page = [
    '<!doctype html>',
    '<html lang="en">',
    '<head>',
    '<meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    `<title>${escapeHtml(siteTitle)}</title>`,
    `<meta name="description" content="${escapeHtml(pitch)}">`,
    '</head>',
    '<body>',
    renderHeader({ site, base }),
    '<main>',
    renderHero({ site, base }),
    '<section class="featured" aria-labelledby="featured-title">',
    '<h2 id="featured-title">Featured software</h2>',
    `<ul class="featured-strip">${featured.map((project) => `<li>${renderProjectCard(project, { base })}</li>`).join('')}</ul>`,
    '</section>',
  ];
  if (selected.length > 0) {
    page.push(
      '<section class="selected-guides" aria-labelledby="guides-title">',
      '<h2 id="guides-title">Selected guides</h2>',
      `<ul class="guide-list">${selected.map((guide) => `<li>${renderGuideCard(guide, { base })}</li>`).join('')}</ul>`,
      '</section>',
    );
  }
  page.push(
    '<section class="closing">',
    `<p><a class="action" href="${escapeHtml(url(CLOSING.path, base))}">${escapeHtml(CLOSING.label)}</a></p>`,
    '</section>',
    '</main>',
    renderFooter({ site }),
    '</body>',
    '</html>',
    '',
  );
  return page.join('\n');
}

/**
 * The four links a project page may carry, in the order section 11 lists the fields. One table, so the
 * word a page prints for `links.repository` is decided once and a fifth key cannot arrive as an action
 * the plan never named.
 */
const PROJECT_LINKS = [
  { key: 'links.demo', label: 'Demo' },
  { key: 'links.repository', label: 'Repository' },
  { key: 'links.documentation', label: 'Documentation' },
  { key: 'links.download', label: 'Download' },
];

/**
 * The actions a page's `links.*` become, in that order, and nothing for the keys the file left out -
 * section 7 says to use only the links that are there, and an empty `<a>` is a link to nowhere.
 */
function linkActions(page, base) {
  return PROJECT_LINKS.filter(({ key }) => {
    const value = page.fields?.get(key);
    return typeof value === 'string' && value !== '';
  }).map(({ key, label }) => `<a class="link" href="${escapeHtml(url(page.fields.get(key), base))}">${escapeHtml(label)}</a>`);
}

/**
 * One project page as one document, or a `RenderError` naming the file and the key it is missing.
 * `project` and `site` are both pages in the parser's shape, and both have to say which file they
 * were read from - a refusal that cannot name the file is a refusal nobody can act on. `base` is the
 * path the site is served under, defaulted to the root, and every link in the document carries it.
 */
export function renderProjectPage(project, { site, base = ROOT } = {}) {
  if (project?.file === undefined) {
    throw new RenderError('renderProjectPage: the project page carries no `file`, and a refusal has to say where to fix it');
  }
  if (site?.file === undefined) {
    throw new RenderError('renderProjectPage: no site page was passed (content/site.md), and the title carries the site name');
  }

  const title = word(project, 'title', 'the page has no name to print at its top');
  const summary = word(project, 'summary', 'the page states no description');
  const status = word(project, 'status', 'a card and its page print that word');
  const type = word(project, 'type', 'the Work index filters by it');
  const tags = list(project, 'tags', 'the page lists the tags it is found by');
  const siteTitle = word(site, 'title', 'no page title can carry the site name');

  const rendered = marked.parse(project.body ?? '').trim();
  const figures = renderImageFigure(project, { base });
  const actions = linkActions(project, base);
  const article = [
    '<article class="project">',
    '<header>',
    `<h1>${escapeHtml(title)}</h1>`,
    `<p class="summary">${escapeHtml(summary)}</p>`,
    `<p class="meta">${renderStatusBadge(status)} <span class="type">${escapeHtml(type)}</span></p>`,
    renderTagList(tags),
  ];
  if (actions.length > 0) article.push(`<p class="links">${actions.join('')}</p>`);
  article.push('</header>');
  if (figures !== '') article.push('<div class="gallery">', figures, '</div>');
  if (rendered !== '') article.push('<div class="body">', rendered, '</div>');
  article.push('</article>');

  return [
    '<!doctype html>',
    '<html lang="en">',
    '<head>',
    '<meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    `<title>${escapeHtml(title)} - ${escapeHtml(siteTitle)}</title>`,
    `<meta name="description" content="${escapeHtml(summary)}">`,
    '</head>',
    '<body>',
    renderHeader({ site, base }),
    '<main>',
    ...article,
    '</main>',
    renderFooter({ site }),
    '</body>',
    '</html>',
    '',
  ].join('\n');
}

/**
 * The Work index, which is section 7's listing: the route's own word as the page's one `h1`, and then
 * every page in `content/projects/` as the card section 6 already prints, at `h2` because the `h1` is
 * their parent and a card that opened at `h3` would leave a level out of the outline. The order is the
 * one the build read and nothing is sorted: a listing that re-orders the work is a second decision
 * about the same pages, and this one is the build's.
 *
 * It lists and it does not filter. The filters, the search field and the empty state are `03-discovery`'s,
 * so this page carries no control at all - a control written before there is a second thing to sort
 * costs a reader more than the list it orders. The description in the head is the site's one line,
 * because the index has no prose of its own and a page with no description prints its URL in a result.
 */
export function renderWorkPage({ site, projects = [], base = ROOT } = {}) {
  if (site?.file === undefined) {
    throw new RenderError('renderWorkPage: no site page was passed (content/site.md), and the index title carries the site name');
  }
  if (WORK === undefined) {
    throw new RenderError('renderWorkPage: PRIMARY no longer names /work/, and the index is that route');
  }
  const siteTitle = word(site, 'title', 'no page title can carry the site name');
  const pitch = word(site, 'summary', 'the index states the one line the site is');
  if (projects.length === 0) {
    throw new RenderError(
      'renderWorkPage: content/projects/ holds no page, and the index is the work - a listing with nothing in it is a blank a reader scrolls past',
    );
  }

  const cards = projects
    .map((project) => `<li>${renderProjectCard(project, { base, heading: 2 })}</li>`)
    .join('');

  return [
    '<!doctype html>',
    '<html lang="en">',
    '<head>',
    '<meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    `<title>${escapeHtml(WORK.label)} - ${escapeHtml(siteTitle)}</title>`,
    `<meta name="description" content="${escapeHtml(pitch)}">`,
    '</head>',
    '<body>',
    renderHeader({ site, base }),
    '<main>',
    `<h1>${escapeHtml(WORK.label)}</h1>`,
    `<ul class="work-list">${cards}</ul>`,
    '</main>',
    renderFooter({ site }),
    '</body>',
    '</html>',
    '',
  ].join('\n');
}
