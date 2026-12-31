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
// copy of the schema: `docs/authoring.md` states which fields a page carries, and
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
// articles (`renderArticleCard` over the featured ones and then the most recent), the about preview
// (`renderAboutPreview`, quoting `content/about.md`) and one closing action.
//
// The Work index is `renderWorkPage`, and section 7 is what it prints: the route's own word as its one
// `h1`, then every page in `content/projects/` as a card. The project page carries the frame section 7
// asks for beside the prose the file wrote: the words it was read from, then `images.N` as figures
// (`renderImageFigure`) and `links.*` as the actions that file offers.
//
// The Articles index is `renderArticlesPage`, and section 8 is what it prints: the route's own word as its
// one `h1`, then every article as a card, the featured ones first and the newest after them. The article
// page is `renderArticlePage`: the title and the introduction, the date and the reading time, the tags,
// the body, and the contents list section 8 asks a longer article for - `renderTableOfContents`, over the
// `##` headings `renderBody` collected while it rendered them, so a link in the list and the `id` on
// the heading it names are one decision rather than two.
//
// The two pages that are the site rather than the work are `renderAboutPage` and `renderContactPage`,
// and they read `content/about.md` and `content/contact.md` the way every other page is read: a title,
// a summary, and a body that `renderBody` turns into the page's own prose, so its headings carry the
// ids a shared link needs and no page invents a second renderer for markdown. `renderAboutPreview` is
// section 6's fourth part - the about page's summary under the navigation's own word for the route,
// and one link to it - so the home page introduces that page instead of printing the pitch twice.
// `renderNotFound` is the one page with no file behind it, because a miss has none, and the two actions
// it offers are section 6's own. A 404 is served from the depth of the address that missed, which is
// why every link in it is built by `url()` like the rest, and nothing in it is written from the root.
//
// The stylesheet is one file, and one function links it. `renderHead` prints the document's opening and
// its head, `src/styles.css` is the sheet, `src/build.js` copies it to `dist/styles.css`, and the link is
// built by `url()` like every other one - so `--base` moves the sheet with the links around it instead of
// leaving the page dressed by a file the host does not serve. The class names the chrome and the cards
// carry are what the sheet is written against, and `test/styles.test.js` holds every one of them dressed.
//
// What is absent on purpose, and which step brings it. The Work index carries no control at all: six
// cards are a list a reader scans, and section 7's own sentence about a filter system that costs more
// than the list it orders is why `03-discovery/02` put the field on the articles instead. The block at the
// foot of a project page and an article page is `renderRelatedContent`, which `03-discovery/03` wrote from
// the tags every page already carries, and the skip link and the mark on the current page are
// `03-discovery/05`'s, so what is here is the smallest shell that is a shell.

import { Marked } from 'marked';

import { FLAGSHIP } from './flagship.js';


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

/**
 * One scalar a page carries, read by everything that prints a page or indexes one. `what` says what
 * would be blank without it, so the fix is obvious; `src/search.js` reads the fields section 12 indexes
 * through this, so a page with no `summary` reads as one refusal rather than two that disagree.
 */
export function word(page, key, what) {
  const value = page.fields?.get(key);
  if (typeof value !== 'string' || value === '') {
    throw new RenderError(`${page.file}: carries no \`${key}:\`, and ${what}`);
  }
  return value;
}

/** One inline list, refused the same way a scalar is, and read by the same two modules. */
export function list(page, key, what) {
  const value = page.fields?.get(key);
  if (!Array.isArray(value) || value.length === 0) {
    throw new RenderError(`${page.file}: carries no \`${key}:\`, and ${what}`);
  }
  return value;
}

/** The base a site is served from when nothing says otherwise: the tree's own root, which is `dist/`. */
const ROOT = '/';

/**
 * The extensions the media policy allows, mirrored by `src/build.js`'s `IMAGE_POLICY` and
 * `VIDEO_POLICY`: the renderer refuses a body that names anything else before the build ever sees
 * the file, and the build refuses a file in `content/images/` or `content/video/` the policy does
 * not allow.
 */
export const IMAGE_TYPES = ['.webp', '.avif', '.png', '.jpeg', '.jpg'];
export const VIDEO_TYPES = ['.mp4', '.webm'];

/**
 * The four links every page prints, in the order section 5 sets them - the reading order is the tab
 * order. One table, so the navigation and anything else that names a route cannot drift apart.
 */
export const PRIMARY = [
  { label: 'Work', path: '/work/' },
  { label: 'Articles', path: '/articles/' },
  { label: 'About', path: '/about/' },
  { label: 'Contact', path: '/contact/' },
];

/**
 * The index's own row: section 5's first link, read from the table above so the page's `h1` is the
 * word the navigation already prints for the route instead of a second word for one place.
 */
const WORK = PRIMARY.find(({ path }) => path === '/work/');

/** The articles' own row, read the same way, so their index prints the word the navigation does. */
const ARTICLES = PRIMARY.find(({ path }) => path === '/articles/');

/** The about page's row: its heading, its preview's heading and the preview's link all read it here. */
const ABOUT = PRIMARY.find(({ path }) => path === '/about/');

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
 * One absolute address: `url()` with the origin the build was told in front of it, for the three things
 * that cannot take a path - a `canonical` link, a sitemap `<loc>` and a feed `<id>`. It is `url()` and
 * nothing else when no origin was given, and `src/build.js` writes those three only when one was, so this
 * adds a scheme and a host rather than a second way to join a base. The trailing slash a person types
 * after a host is folded away here, because `url()` starts every link with one.
 */
export function absoluteUrl(path, base = ROOT, origin = '') {
  const link = url(path, base);
  if (origin === '') return link;
  return `${String(origin).replace(/\/+$/, '')}${link}`;
}

/** The one file the sheet is served as, from the site root: `src/styles.css` written to `dist/styles.css`. */
const STYLE = '/styles.css';

/** The index the search reads, from the site root: `dist/search-index.json`, written by the build. */
const INDEX = '/search-index.json';

/** The shared shell script: `src/site.js` written to `dist/site.js`, loaded by every page. */
const SITE_SCRIPT = '/site.js';

/** The Articles search script: `src/query.js` written to `dist/query.js`, linked by one page. */
const SCRIPT = '/query.js';

/** The one feed the site publishes: `dist/feed.xml`, written by the build and named in every head. */
const FEED = '/feed.xml';

/**
 * The document's opening: the doctype, the language, the head, the stylesheet link and the shared shell
 * script. Every page is this block and then the shell, so the head is written once instead of eight
 * times - a link one page forgot would be a page dressed by nothing, and that failure is invisible in
 * a terminal. The shell script is a module, so it defers without blocking the first paint and every
 * page can enhance the same header, previews and reading rail.
 *
 * `title` is the whole title, because section 12 joins a page's own name to the site name and the home
 * page's own name is the site name; `description` is the line a search result prints. The href is
 * `url()`'s, so `--base` reaches the sheet the way it reaches every other link in the document.
 *
 * `path`, `siteName` and `origin` are `03-discovery/04`'s and they are one decision: with an origin the
 * head states where the page canonically lives (`canonical`), what it is when it is shared (`og:*`) and
 * where the feed is, all of them absolute; with no origin it prints exactly the head it printed before,
 * because a `canonical` under a base and no host names nothing a crawler can fetch. `type` is `article`
 * for an article and a project page and `website` for the rest - a page that is one piece of writing says
 * so. `image` is the one picture the page owns, already absolute, and it is printed as `og:image` only
 * when it is not empty and only beside the rest of the card: a card naming a picture a crawler cannot
 * fetch is the same claim as a canonical under no host. A page with no picture prints no line, and the
 * card is its `summary`.
 */
export function renderHead({ title, description, base = ROOT, path = '', siteName = '', origin = '', type = 'website', image = '' } = {}) {
  const canonical = path === '' || origin === '' ? '' : absoluteUrl(path, base, origin);
  const head = [
    '<!doctype html>',
    '<html lang="en">',
    '<head>',
    '<meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    `<title>${escapeHtml(title)}</title>`,
    `<meta name="description" content="${escapeHtml(description)}">`,
  ];
  if (canonical !== '') {
    head.push(
      `<link rel="canonical" href="${escapeHtml(canonical)}">`,
      `<meta property="og:type" content="${escapeHtml(type)}">`,
      `<meta property="og:title" content="${escapeHtml(title)}">`,
      `<meta property="og:description" content="${escapeHtml(description)}">`,
      `<meta property="og:url" content="${escapeHtml(canonical)}">`,
    );
    if (image !== '') head.push(`<meta property="og:image" content="${escapeHtml(image)}">`);
    if (siteName !== '') head.push(`<meta property="og:site_name" content="${escapeHtml(siteName)}">`);
    head.push(
      `<link rel="alternate" type="application/atom+xml" href="${escapeHtml(url(FEED, base))}" title="${escapeHtml(title)}">`,
    );
  }
  head.push(
    `<link rel="stylesheet" href="${escapeHtml(url(STYLE, base))}">`,
    `<script type="module" src="${escapeHtml(url(SITE_SCRIPT, base))}"></script>`,
    '</head>',
  );
  return head;
}

/**
 * The four links as a navigation landmark. `aria-label` is what tells a screen reader which of the
 * page's lists this one is, and section 10 asks for the landmark rather than a marked-up list.
 *
 * `current` is the route this page is served at and `section` the route it lives under, both `''` by
 * default so a caller that knows neither gets the navigation it got before. The mark they print is
 * section 10's "the current page": `aria-current="page"` on the link that is the page, and
 * `aria-current="true"` on the link of the section a detail page belongs to, which is what a reader
 * deep in the work needs to know about where they are. The home page marks nothing, because the home
 * link is the site's name in the header rather than one of these four.
 */
export function renderPrimaryNav({ base = ROOT, current = '', section = '' } = {}) {
  const items = PRIMARY.map(({ label, path }) => {
    const mark =
      path === current ? ' aria-current="page"' : path === section ? ' aria-current="true"' : '';
    return `<li><a href="${url(path, base)}"${mark}>${escapeHtml(label)}</a></li>`;
  });
  return [
    '<nav class="primary-nav" aria-label="Primary">',
    `<ul>${items.join('')}</ul>`,
    '</nav>',
  ].join('\n');
}

/** The id the page's `main` carries, and the fragment the skip link is the only link to. */
const MAIN = 'main';

/**
 * The way past the header, which is section 10's first requirement a page can fail: a keyboard reader who
 * has to tab through four links before the words begin is a reader the chrome is standing in front of. It
 * is the first element in `<body>` (the header prints it), it is hidden by the sheet until it has focus
 * rather than by `display: none` - a link nobody can reach is not a link - and its `href` is the one in
 * this tree that is a fragment rather than a route, because `#main` is on the page it came from and no
 * base moves it.
 */
export function renderSkipLink() {
  return `<a class="skip-link" href="#${MAIN}">Skip to content</a>`;
}

/**
 * The header: the site's name, linking home, the current section label the condensed scroll state
 * reveals, and the four links beside them. It prints no heading, so the `h1` inside `main` still
 * opens the page's outline - a header that took the first heading would give every page of the site
 * the same outline.
 */
export function renderHeader({ site, base = ROOT, current = '', section = '' } = {}) {
  if (site?.file === undefined) {
    throw new RenderError('renderHeader: no site page was passed (content/site.md), and the site name is what the header prints');
  }
  const name = word(site, 'title', 'every page header prints the site name');
  const route = current !== '' ? current : section;
  const found = PRIMARY.find(({ path }) => path === route);
  const label = found === undefined ? '' : found.label;
  return [
    renderSkipLink(),
    '<header class="site-header">',
    `<a class="site-name" href="${url('/', base)}">${escapeHtml(name)}</a>`,
    `<span class="header-section" data-header-section aria-hidden="true">${escapeHtml(label)}</span>`,
    renderPrimaryNav({ base, current, section }),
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

/** The eight fixed accent inks a project may name in front matter. */
export const PROJECT_ACCENTS = ['vermilion', 'pine', 'cobalt', 'plum', 'ochre', 'teal', 'moss', 'brick'];

/** The accent ink a project carries, or empty when the page names none the palette knows. */
export function projectAccent(project) {
  const accent = project?.fields?.get('accent');
  return typeof accent === 'string' && PROJECT_ACCENTS.includes(accent) ? accent : '';
}

/**
 * One status word as a printed stamp: a shape and the word beside it, never colour alone. The same
 * word and `data-status` hook the badge prints, so a stamp cannot disagree with the page it names.
 */
export function renderStatusStamp(status) {
  return `<span class="status-stamp" data-status="${escapeHtml(status)}"><span class="status-mark" aria-hidden="true"></span><span class="status" data-status="${escapeHtml(status)}">${escapeHtml(status)}</span></span>`;
}

/** The tags as one list, in the order the file wrote them, because that order is a choice a person made. */
export function renderTagList(tags) {
  return `<ul class="tags">${tags.map((tag) => `<li>${escapeHtml(tag)}</li>`).join('')}</ul>`;
}

/** The two actions the hero offers, in the order section 6 states them. */
const ACTIONS = [
  { label: 'Explore my work', path: '/work/' },
  { label: 'Read the articles', path: '/articles/' },
];

/** The one next step section 6 ends the page with: the route the hero does not already offer. */
const CLOSING = { label: 'Get in touch', path: '/contact/' };

/**
 * The home masthead: the identity as the page's one `h1`, the pitch, the two actions section 6
 * names, and the counts strip derived from the same arrays the home page already holds. It prints no
 * Signal Map and no decorative SVG; the work ledger below it is the page's feature, and the masthead
 * is type, paper and space.
 */
export function renderHero({ site, base = ROOT, projects = [], articles = [] } = {}) {
  if (site?.file === undefined) {
    throw new RenderError('renderHero: no site page was passed (content/site.md), and the hero prints the identity and the pitch');
  }
  const name = word(site, 'title', 'the hero prints the identity, and content/site.md is where it lives');
  const pitch = word(site, 'summary', 'the hero states the one line the site is');
  const actions = ACTIONS.map(
    ({ label, path }) => `<a class="action" href="${escapeHtml(url(path, base))}">${escapeHtml(label)}</a>`,
  );
  const topics = new Set();
  for (const page of [...projects, ...articles]) {
    const carried = page?.fields?.get('tags');
    if (Array.isArray(carried)) for (const tag of carried) topics.add(tag);
  }
  return [
    '<section class="hero" aria-labelledby="hero-title">',
    '<div class="hero-copy">',
    '<p class="kicker">Field Manual / Vol. 01</p>',
    `<h1 id="hero-title">${escapeHtml(name)}</h1>`,
    `<p class="pitch">${escapeHtml(pitch)}</p>`,
    `<p class="actions">${actions.join('')}</p>`,
    '</div>',
    '<dl class="hero-counts">',
    `<div><dt>Projects</dt><dd>${projects.length}</dd></div>`,
    `<div><dt>Articles</dt><dd>${articles.length}</dd></div>`,
    `<div><dt>Topics</dt><dd>${topics.size}</dd></div>`,
    '</dl>',
    '</section>',
  ].join('\n');
}

/**
 * The home work index: a numbered ledger of every project, each row a normal link, beside one large
 * preview panel. The first project's preview is printed visible; the rest are hidden in the HTML and
 * `src/site.js` swaps them on focus, pointer hover or arrow-key movement. The panel is decorative
 * (`aria-hidden`), because every row already carries its title, type, status and summary, so a
 * reader without the script loses nothing.
 */
/**
 * The preview plate items for a ledger: one figure per project, the first visible and the rest hidden
 * until `src/site.js` swaps them. Decorative, because every row carries its own words.
 */
function renderPreviewItems(projects, base) {
  return projects
    .map((project, index) => {
      const slug = word(project, 'slug', 'the preview is keyed by the slug its file carries');
      const title = word(project, 'title', 'the preview shows the name of the work');
      const summary = word(project, 'summary', 'the preview states no description');
      const type = word(project, 'type', 'the preview says what kind of work it is');
      const status = word(project, 'status', 'the preview says its status');
      const accent = projectAccent(project);
      const [picture] = imagesOf(project);
      const number = String(index + 1).padStart(2, '0');
      const media =
        picture === undefined
          ? `<div class="preview-plate" data-type="${escapeHtml(type)}"><span class="preview-initial">${escapeHtml(title.slice(0, 1).toUpperCase())}</span></div>`
          : `<img class="preview-image" src="${escapeHtml(url(picture.path, base))}" alt="" width="1200" height="675" loading="lazy" decoding="async">`;
      return [
        `<figure class="preview-item" data-preview-item="${escapeHtml(slug)}" aria-hidden="true"${accent === '' ? '' : ` data-accent="${escapeHtml(accent)}"`}${index === 0 ? '' : ' hidden'}>`,
        media,
        '<figcaption class="preview-caption">',
        `<span class="preview-kicker">${number} / ${escapeHtml(type)} / ${escapeHtml(status)}</span>`,
        `<span class="preview-name">${escapeHtml(title)}</span>`,
        `<span class="preview-summary">${escapeHtml(summary)}</span>`,
        '</figcaption>',
        '</figure>',
      ].join('\n');
    })
    .join('\n');
}

export function renderWorkLedger({ projects = [], base = ROOT } = {}) {
  const rows = projects
    .map((project, index) => {
      const slug = word(project, 'slug', 'the ledger links to the page by it');
      const title = word(project, 'title', 'the ledger shows the name of the work');
      const summary = word(project, 'summary', 'the ledger states no description');
      const type = word(project, 'type', 'the ledger says what kind of work it is');
      const status = word(project, 'status', 'the ledger says its status');
      const number = String(index + 1).padStart(2, '0');
      return [
        '<li>',
        `<a class="work-row" href="${escapeHtml(url(`/work/${slug}/`, base))}" data-preview="${escapeHtml(slug)}">`,
        `<span class="work-num" aria-hidden="true">${number}</span>`,
        `<span class="work-name">${escapeHtml(title)}</span>`,
        `<span class="work-summary">${escapeHtml(summary)}</span>`,
        `<span class="work-meta">${escapeHtml(type)} / ${escapeHtml(status)}</span>`,
        '<span class="work-arrow" aria-hidden="true">-&gt;</span>',
        '</a>',
        '</li>',
      ].join('\n');
    })
    .join('\n');
  const items = renderPreviewItems(projects, base);
  const count = String(projects.length).padStart(2, '0');
  return [
    '<section class="home-ledger" aria-labelledby="work-title">',
    '<header class="section-head">',
    '<h2 id="work-title">Work</h2>',
    `<p class="section-meta">01-${count}</p>`,
    '</header>',
    '<div class="ledger-grid">',
    `<ol class="work-index" data-work-index>${rows}</ol>`,
    `<aside class="preview-panel" data-preview-panel aria-hidden="true">${items}</aside>`,
    '</div>',
    '</section>',
  ].join('\n');
}

/**
 * The home article strip: the selected articles as compact numbered rows with the focused one's
 * note shown beside them. The first note is printed complete; `src/site.js` changes the active row
 * and its note on focus or pointer hover. Every row is a normal link with its date, title and
 * reading time, so the strip remains a readable list with no script.
 */
export function renderArticleStrip({ articles = [], base = ROOT } = {}) {
  const selected = selectedArticles(articles);
  if (selected.length === 0) return '';
  const rows = selected
    .map((article, index) => {
      const slug = word(article, 'slug', 'the strip links to the article by it');
      const title = word(article, 'title', 'the strip shows the name of the article');
      const summary = word(article, 'summary', 'the strip states no description');
      const published = word(article, 'published', 'the strip says when the article was published');
      const minutes = word(article, 'reading_time', 'the strip says how long the article takes to read');
      return [
        '<li>',
        `<a class="strip-row" href="${escapeHtml(url(`/articles/${slug}/`, base))}" data-article="${escapeHtml(slug)}" data-article-title="${escapeHtml(title)}" data-article-summary="${escapeHtml(summary)}" data-article-date="${escapeHtml(published)}" data-article-time="${escapeHtml(minutes)}"${index === 0 ? ' data-active' : ''}>`,
        `<span class="strip-date">${escapeHtml(published)}</span>`,
        `<span class="strip-name">${escapeHtml(title)}</span>`,
        `<span class="strip-time">${escapeHtml(minutes)} min</span>`,
        '</a>',
        '</li>',
      ].join('\n');
    })
    .join('\n');
  const first = selected[0];
  const firstSlug = word(first, 'slug', 'the strip links to the article by it');
  void firstSlug;
  const firstTitle = word(first, 'title', 'the strip shows the name of the article');
  const firstSummary = word(first, 'summary', 'the strip states no description');
  const firstPublished = word(first, 'published', 'the strip says when the article was published');
  const firstMinutes = word(first, 'reading_time', 'the strip says how long the article takes to read');
  return [
    '<section class="article-strip" aria-labelledby="articles-title" data-article-strip>',
    '<header class="section-head">',
    '<h2 id="articles-title">Selected articles</h2>',
    '<p class="section-meta">Reading</p>',
    '</header>',
    '<div class="strip-grid">',
    `<ol class="strip-list">${rows}</ol>`,
    '<aside class="strip-note" data-article-note aria-live="polite">',
    `<p class="strip-note-date" data-article-note-date>${escapeHtml(firstPublished)} / ${escapeHtml(firstMinutes)} min</p>`,
    `<p class="strip-note-title" data-article-note-title>${escapeHtml(firstTitle)}</p>`,
    `<p class="strip-note-summary" data-article-note-summary>${escapeHtml(firstSummary)}</p>`,
    '</aside>',
    '</div>',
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
  const accent = projectAccent(project);
  const tags = list(project, 'tags', 'the card lists the tags the work is found by');
  const [picture] = imagesOf(project);
  const preview =
    picture === undefined
      ? `<div class="card-preview" data-type="${escapeHtml(type)}" aria-hidden="true"></div>`
      : `<div class="card-preview" data-type="${escapeHtml(type)}" aria-hidden="true"><img src="${escapeHtml(url(picture.path, base))}" alt="" width="1200" height="675" loading="lazy" decoding="async"></div>`;
  return [
    `<article class="project-card"${accent === '' ? '' : ` data-accent="${escapeHtml(accent)}"`}>`,
    preview,
    `<h${heading}><a href="${escapeHtml(url(`/work/${slug}/`, base))}">${escapeHtml(title)}</a></h${heading}>`,
    `<p class="summary">${escapeHtml(summary)}</p>`,
    `<p class="meta">${renderStatusStamp(status)} <span class="type">${escapeHtml(type)}</span></p>`,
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
    .map((picture) => figureOf(picture, base))
    .join('\n');
}

/** One picture as the figure the gallery prints, with its description on the `img`. */
function figureOf(picture, base) {
  return [
    '<figure class="figure">',
    `<img src="${escapeHtml(url(picture.path, base))}" alt="${escapeHtml(picture.alt)}" width="1280" height="720" loading="lazy" decoding="async">`,
    '</figure>',
  ].join('\n');
}

/**
 * The hero a project page opens its proof with: `images.1` as one full-width 16:9 frame. The `alt`
 * text is the description a screen reader reads and the caption a sighted reader sees, because the
 * front matter carries one description per picture rather than two fields for the same sentence.
 */
function renderProjectHero(picture, { base = ROOT } = {}) {
  return [
    '<figure class="project-hero">',
    `<img src="${escapeHtml(url(picture.path, base))}" alt="${escapeHtml(picture.alt)}" width="1600" height="900" decoding="async">`,
    `<figcaption>${escapeHtml(picture.alt)}</figcaption>`,
    '</figure>',
  ].join('\n');
}

/**
 * The sticky contents rail a project page prints beside its body: one link per `##` section, built
 * from the same heading ids `renderBody` added. A page with no `##` section prints nothing.
 */
function renderProjectContentsRail(sections = []) {
  if (sections.length === 0) return '';
  const items = sections.map(({ id, label }) => `<li><a href="#${escapeHtml(id)}">${label}</a></li>`);
  return [
    '<nav class="contents-rail" aria-label="Contents">',
    '<p class="contents-rail-title">Contents</p>',
    `<ol>${items.join('')}</ol>`,
    '</nav>',
  ].join('\n');
}

/**
 * The status strip: status word, version, type and platforms, from front matter only. Mirrors the
 * quick-facts strip under the dossier summary.
 */
function renderStatusStrip(project, status, type) {
  const facts = [['Status', escapeHtml(status)]];
  const version = project.fields?.get('version');
  if (typeof version === 'string' && version !== '') facts.push(['Version', escapeHtml(version)]);
  facts.push(['Type', `<span class="type">${escapeHtml(type)}</span>`]);
  const platforms = project.fields?.get('platforms');
  if (Array.isArray(platforms) && platforms.length > 0) facts.push(['Platforms', escapeHtml(platforms.join(', '))]);
  return [
    '<dl class="status-strip">',
    ...facts.map(([label, value]) => `<div><dt>${escapeHtml(label)}</dt><dd>${value}</dd></div>`),
    '</dl>',
  ].join('\n');
}

/**
 * The instrument rail beside the dossier sheet: state, version, stack and platforms from the page's own
 * front matter, then the links the file carries. An optional field the page leaves out reads as `-` so
 * the rail keeps its shape without inventing a value; the repository link is one of the file's links.
 */
function renderProjectRail(project, status, actions) {
  const fallback = (value) => escapeHtml(value === '' ? '-' : value);
  const version = optionalScalar(project, 'version');
  const stack = optionalList(project, 'stack');
  const platforms = optionalList(project, 'platforms');
  const lines = [
    '<aside class="ns-rail" aria-label="Project instruments">',
    '<p class="ns-eyebrow"><span class="ns-led" aria-hidden="true"></span>Instruments</p>',
    '<dl class="ns-instruments">',
    `<div><dt>State</dt><dd class="ns-state" data-status="${escapeHtml(status)}">${escapeHtml(status)}</dd></div>`,
    `<div><dt>Version</dt><dd>${fallback(version)}</dd></div>`,
    `<div><dt>Stack</dt><dd>${fallback(stack)}</dd></div>`,
    `<div><dt>Platforms</dt><dd>${fallback(platforms)}</dd></div>`,
    '</dl>',
  ];
  if (actions.length > 0) {
    lines.push('<p class="ns-eyebrow">Links</p>', `<p class="links">${actions.join('')}</p>`);
  }
  lines.push('</aside>');
  return lines.join('\n');
}

/**
 * One article as the card the home page and the Articles index print. Section 9 asks an article card to
 * emphasise the title and the summary rather than a picture, so it carries the date the article was
 * published and its reading time - the minutes the build measured from the article's own body, which is
 * what section 11 says the number is, and not a measurement this function takes.
 *
 * `readingTime` is the number the build measured; the `reading_time` field is read only as a fallback, for
 * a caller that renders one page without a build behind it (a test, or a preview of one file). A card that
 * took the field when a measurement was in hand would print a number the page it labels contradicts.
 *
 * `heading` is the level the page nests the card at, for the reason `renderProjectCard` takes it: the
 * home page's articles block sits under an `h2` and prints `h3`, and the Articles index opens on its `h1`
 * and prints `h2`.
 */
export function renderArticleCard(article, { base = ROOT, heading = 3, readingTime } = {}) {
  if (article?.file === undefined) {
    throw new RenderError('renderArticleCard: the article page carries no `file`, and a refusal has to say where to fix it');
  }
  if (!Number.isInteger(heading) || heading < 2 || heading > 6) {
    throw new RenderError(`renderArticleCard: ${heading} is not a heading level, and a card prints h2 to h6`);
  }
  const slug = word(article, 'slug', 'the card links to the article by it');
  const title = word(article, 'title', 'the card shows the name of the article');
  const summary = word(article, 'summary', 'the card states no description');
  const published = word(article, 'published', 'the card says when the article was published');
  const minutes = readingTime ?? word(article, 'reading_time', 'the card says how long the article takes to read');  const tags = list(article, 'tags', 'the card lists the topics the article is found by');
  return [
    '<article class="article-card">',
    `<h${heading}><a href="${escapeHtml(url(`/articles/${slug}/`, base))}">${escapeHtml(title)}</a></h${heading}>`,
    `<p class="summary">${escapeHtml(summary)}</p>`,
    `<p class="meta"><time datetime="${escapeHtml(published)}">${escapeHtml(published)}</time> <span class="reading-time">${escapeHtml(minutes)} min read</span></p>`,
    renderTagList(tags),
    '</article>',
  ].join('\n');
}

/** How many articles the home page shows: section 6 calls it "a small set", and three is the small set. */
const SELECTED = 3;

/** When an article was published. `YYYY-MM-DD` sorts as a string, so it is compared as one. */
function published(article) {
  return String(article.fields?.get('published') ?? '');
}

/**
 * The order the articles are read in: the ones the file marks `featured: "true"` first, then the most
 * recent. Section 8 calls the listing "recent and featured articles", so the Articles index prints this
 * order too and only the limit below is the home page's.
 */
function orderedArticles(articles = []) {
  const recent = [...articles].sort((a, b) => published(b).localeCompare(published(a)));
  const featured = recent.filter((article) => article.fields?.get('featured') === 'true');
  const rest = recent.filter((article) => article.fields?.get('featured') !== 'true');
  return [...featured, ...rest];
}

/** The home page's small set: the order above, three at most, which is section 6's limit and not a rule. */
function selectedArticles(articles = []) {
  return orderedArticles(articles).slice(0, SELECTED);
}

/** The one link section 6's fourth part offers: the page the preview is a preview of. */
const ABOUT_ACTION = 'More about me';

/**
 * Section 6's fourth part: a short introduction and a way to the full page. The introduction is
 * `content/about.md`'s `summary`, so the preview and the page it previews cannot drift apart, and the
 * heading is the word the navigation already prints for the route, which is the rule the two indexes
 * follow for their `h1`. It prints no picture and no second link, because a preview that repeats the
 * page is the page.
 */
export function renderAboutPreview({ about, base = ROOT } = {}) {
  if (about?.file === undefined) {
    throw new RenderError(
      'renderAboutPreview: no about page was passed (content/about.md), and the preview quotes the line that page carries',
    );
  }
  if (ABOUT === undefined) {
    throw new RenderError('renderAboutPreview: PRIMARY no longer names /about/, and the preview links that route');
  }
  const summary = word(about, 'summary', 'the preview states the one line the page it previews does');
  return [
    '<section class="about-preview" aria-labelledby="about-title">',
    `<h2 id="about-title">${escapeHtml(ABOUT.label)}</h2>`,
    `<p class="summary">${escapeHtml(summary)}</p>`,
    `<p class="actions"><a class="action" href="${escapeHtml(url(ABOUT.path, base))}">${escapeHtml(ABOUT_ACTION)}</a></p>`,
    '</section>',
  ].join('\n');
}

/**
 * The home page as one document, or a `RenderError` naming what it could not print. `projects`,
 * `articles` and `about` are the pages the build read - the work in the order it read it, the articles
 * the page selects from, and the page section 6 ends on a preview of; which of the work is featured is
 * section 6's rule, so the selection happens here instead of in a directory listing.
 *
 * The title is the site's one word: section 12 joins a page's own name and the site name, and this
 * page's own name is the site name, so `seven-lynx - seven-lynx` would be that rule applied to a page
 * that has no other name.
 */
/** A field a project may omit, printed as the empty string instead of a refusal. */
function optionalScalar(page, key) {
  const value = page.fields?.get(key);
  return typeof value === 'string' ? value : '';
}

/** A list a project may omit, joined the way the readout prints it. */
function optionalList(page, key) {
  const value = page.fields?.get(key);
  return Array.isArray(value) ? value.join(' / ') : '';
}

/** Two-digit index a row and its plate print. */
function twoDigit(value) {
  return String(value).padStart(2, '0');
}

/** One project as the bench reads it: required fields refused by word(), optional fields blank. */
function nsView(project, index, base) {
  const slug = word(project, 'slug', 'the ledger links to the page by it');
  const title = word(project, 'title', 'the ledger shows the name of the work');
  const summary = word(project, 'summary', 'the ledger states no description');
  const status = word(project, 'status', 'the ledger says its status');
  const type = word(project, 'type', 'the ledger says what kind of work it is');
  const accent = projectAccent(project);
  const [picture] = imagesOf(project);
  const version = optionalScalar(project, 'version');
  const stack = optionalList(project, 'stack');
  const platforms = optionalList(project, 'platforms');
  return {
    slug,
    title,
    summary,
    status,
    type,
    accent,
    version,
    stack,
    platforms,
    number: twoDigit(index + 1),
    href: url(`/work/${slug}/`, base),
    image: picture === undefined ? '' : url(picture.path, base),
    initial: title.slice(0, 1).toUpperCase(),
  };
}

/** One numbered project row: a normal link carrying everything the bench swaps without a server. */
function renderNsRow(view, index) {
  const attributes = [
    'class="ns-row"',
    `href="${escapeHtml(view.href)}"`,
    'data-ns-row',
    `data-preview="${escapeHtml(view.slug)}"`,
    `data-ns-number="${view.number}"`,
    `data-ns-title="${escapeHtml(view.title)}"`,
    `data-ns-summary="${escapeHtml(view.summary)}"`,
    `data-ns-status="${escapeHtml(view.status)}"`,
    `data-ns-type="${escapeHtml(view.type)}"`,
    `data-ns-version="${escapeHtml(view.version)}"`,
    `data-ns-stack="${escapeHtml(view.stack)}"`,
    `data-ns-platforms="${escapeHtml(view.platforms)}"`,
    `data-ns-href="${escapeHtml(view.href)}"`,
    `data-ns-image="${escapeHtml(view.image)}"`,
    `data-ns-initial="${escapeHtml(view.initial)}"`,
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

/** The selected plate: the first project's hero frame, with its initial when the page has no picture. */
function renderNsPlate(view) {
  const image =
    view.image === ''
      ? `<img class="ns-plate-img" data-ns-plate-img alt="" width="1200" height="675" decoding="async" aria-hidden="true" hidden>`
      : `<img class="ns-plate-img" data-ns-plate-img src="${escapeHtml(view.image)}" alt="" width="1200" height="675" decoding="async" aria-hidden="true">`;
  const initial = `<span class="ns-plate-initial" data-ns-plate-initial${view.image === '' ? '' : ' hidden'}>${escapeHtml(view.initial)}</span>`;
  return [
    '<div class="ns-plate-shell" data-ns-plate-shell>',
    `<a class="ns-plate" data-ns-plate-link href="${escapeHtml(view.href)}" aria-label="Open ${escapeHtml(view.title)}">`,
    `<span class="ns-plate-corner ns-plate-num">NO. <span data-ns-plate-number>${view.number}</span></span>`,
    `<span class="ns-plate-corner ns-plate-state" data-ns-plate-status data-status="${escapeHtml(view.status)}">${escapeHtml(view.status)}</span>`,
    `<span class="ns-plate-media">${image}${initial}</span>`,
    `<span class="ns-plate-foot"><span data-ns-plate-version>${escapeHtml(view.version === '' ? '-' : view.version)}</span><span data-ns-plate-type>${escapeHtml(view.type)}</span></span>`,
    '</a>',
    '</div>',
  ].join('\n');
}

/** The specimen readout beside the plate, printed from the first project. */
function renderNsReadout(view, total) {
  const fallback = (value) => escapeHtml(value === '' ? '-' : value);
  return [
    '<aside class="ns-readout" aria-labelledby="ns-readout-title">',
    `<p class="ns-eyebrow">Specimen <span data-ns-readout-index>${view.number} / ${twoDigit(total)}</span></p>`,
    `<h2 id="ns-readout-title" class="ns-readout-title" data-ns-readout-title>${escapeHtml(view.title)}</h2>`,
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

/** The complete list a reader keeps with no script: every project and its facts in plain HTML. */
function renderNsAll(views) {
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
    '<details class="ns-all" data-ns-all>',
    `<summary>All work <span>${twoDigit(views.length)} projects</span></summary>`,
    `<ol class="ns-all-list">${items}</ol>`,
    '</details>',
  ].join('\n');
}

/** The thin ticker at the foot of the stage: real counts from the arrays the build read, and the newest note. */
function renderNsTicker(projects, views, articles, base) {
  const released = projects.filter((project) => project.fields?.get('status') === 'released').length;
  const development = projects.length - released;
  const newest = [...articles].sort((left, right) => published(right).localeCompare(published(left)))[0];
  const parts = [
    `<span><b>${twoDigit(views.length)}</b> projects</span>`,
    `<span><b>${twoDigit(released)}</b> released</span>`,
    `<span><b>${twoDigit(development)}</b> in development</span>`,
    `<span><b>${twoDigit(articles.length)}</b> field notes</span>`,
  ];
  if (newest !== undefined) {
    const slug = word(newest, 'slug', 'the ticker links the newest note by it');
    const title = word(newest, 'title', 'the ticker names the newest note');
    parts.push(`<span class="ns-latest">Latest note <a href="${escapeHtml(url(`/articles/${slug}/`, base))}">${escapeHtml(title)}</a></span>`);
  }
  return `<div class="ns-ticker" aria-label="Site totals">${parts.join('')}</div>`;
}

/** The Night Shift bench: numbered index, one selected plate and readout, complete fallback list. */
function renderNightShiftHome({ siteTitle, pitch, projects, articles, base }) {
  const views = projects.map((project, index) => nsView(project, index, base));
  const first = views[0];
  return [
    '<div class="ns-scan" aria-hidden="true"></div>',
    '<div class="ns-bench">',
    '<nav class="ns-index" aria-label="Project index">',
    '<div class="ns-index-head">',
    '<p class="ns-eyebrow"><span class="ns-led" aria-hidden="true"></span>Seven Lynx / Workshop</p>',
    `<div class="ns-wordmark"><h1 id="hero-title">${escapeHtml(siteTitle)}</h1></div>`,
    `<p class="pitch ns-pitch">${escapeHtml(pitch)}</p>`,
    '</div>',
    `<p class="ns-eyebrow">Index <span>${twoDigit(views.length)} machines</span></p>`,
    `<ol class="ns-list">${views.map((view, index) => renderNsRow(view, index)).join('\n')}</ol>`,
    '<p class="ns-hint">Hover or focus a machine; arrow keys move selection.</p>',
    '</nav>',
    '<section class="ns-stage" aria-label="Selected machine">',
    `<span class="ns-ghost" data-ns-ghost aria-hidden="true">${escapeHtml(first.title.toUpperCase())}</span>`,
    renderNsPlate(first),
    `<p class="ns-caption" data-ns-caption>Specimen ${first.number} / ${escapeHtml(first.summary)}</p>`,
    '</section>',
    renderNsReadout(first, views.length),
    '</div>',
    renderNsTicker(projects, views, articles, base),
    renderNsAll(views),
  ].join('\n');
}

export function renderHomePage({ site, projects = [], articles = [], about, base = ROOT, origin = '' } = {}) {
  if (site?.file === undefined) {
    throw new RenderError('renderHomePage: no site page was passed (content/site.md), and the home page prints the identity');
  }
  if (about?.file === undefined) {
    throw new RenderError(
      'renderHomePage: no about page was passed (content/about.md), and section 6 ends on a preview of it',
    );
  }
  const siteTitle = word(site, 'title', 'no page title can carry the site name');
  const pitch = word(site, 'summary', 'the home page states the one line the site is');

  const featured = projects.filter((project) => project.fields?.get('featured') === 'true');
  if (featured.length === 0) {
    throw new RenderError(
      'renderHomePage: no page in content/projects/ carries `featured: "true"`, and section 6 shows one to three of them',
    );
  }

  const bench = renderNightShiftHome({ siteTitle, pitch, projects, articles, base });

  return [
    ...renderHead({ title: siteTitle, description: pitch, base, path: '/', siteName: siteTitle, origin }),
    '<body class="ns-page">',
    renderHeader({ site, base }),
    '<main id="main" class="ns-home">',
    bench,
    renderAboutPreview({ about, base }),
    '<section class="closing">',
    `<p><a class="action" href="${escapeHtml(url(CLOSING.path, base))}">${escapeHtml(CLOSING.label)}</a></p>`,
    '</section>',
    '</main>',
    renderFooter({ site }),
    '</body>',
    '</html>',
    '',
  ].join('\n');
}

/**
 * A heading's anchor: its words, lowercased, with every run of anything else becoming one dash. It is
 * ASCII on purpose - an `id` is the fragment of a URL, and a fragment a browser or a chat window
 * rewrites is a link that lands somewhere else.
 */
function anchor(text) {
  return String(text ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/**
 * A body media path as the file it names, or why it is not one: `external` for anything with a scheme
 * or a host, `path` for an empty value or one that climbs, and `''` for a relative path under the
 * content directory. Leading `/` and `./` are folded away; a query or fragment is dropped because a
 * body cannot name a file through one.
 */
function mediaPath(value) {
  const raw = String(value ?? '').trim();
  if (raw === '') return { path: '', why: 'path' };
  if (/^[a-z][a-z0-9+.-]*:/i.test(raw) || raw.startsWith('//')) return { path: '', why: 'external' };
  const bare = raw.split('#')[0].split('?')[0];
  const clean = bare.replace(/^\.\//, '').replace(/^\/+/, '');
  if (
    clean === '' ||
    clean.split('/').some((part) => part === '' || part === '.' || part === '..' || part.includes('\\'))
  ) {
    return { path: '', why: 'path' };
  }
  return { path: clean, why: '' };
}

/** The lowercase extension of a media path, or `''` when it has none. */
function extensionOf(path) {
  const name = String(path).slice(String(path).lastIndexOf('/') + 1);
  const dot = name.lastIndexOf('.');
  return dot === -1 ? '' : name.slice(dot).toLowerCase();
}

/** The attributes of one raw HTML tag as a lowercased map, booleans becoming the empty string. */
function attributesOf(text) {
  const found = new Map();
  const pattern = /([a-zA-Z_:][-a-zA-Z0-9_:.]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
  for (const match of String(text).matchAll(pattern)) {
    found.set(match[1].toLowerCase(), match[2] ?? match[3] ?? match[4] ?? '');
  }
  return found;
}

/** One attribute replaced in a raw HTML tag, or added before its closing bracket. */
function setAttribute(tag, name, value) {
  const escaped = escapeHtml(value);
  const pattern = new RegExp(`(\\s${name}\\s*=\\s*)("[^"]*"|'[^']*'|[^\\s"'>]+)`, 'i');
  if (pattern.test(tag)) return tag.replace(pattern, (_, lead) => `${lead}"${escaped}"`);
  return tag.replace(/\s*(\/?>)$/, (_, close) => ` ${name}="${escaped}"${close}`);
}

/**
 * One `<video controls>` opening tag rewritten to this site's paths: its `src` names a file under
 * `content/video/` in one of the policy's formats, its `poster` names a file under `content/images/`,
 * and it carries alt text as `alt` or `aria-label`; an external video is a link in the body, not an
 * embed, so a scheme or host is refused in the file's own words.
 */
function renderVideoTag(tag, page, base) {
  const inside = tag.replace(/^<video\b/i, '').replace(/\/?>$/, '');
  const attributes = attributesOf(inside);
  if (!attributes.has('controls')) {
    throw new RenderError(
      `${page.file}: a body <video> carries no controls attribute, and a video without controls is one a keyboard cannot pause or mute`,
    );
  }
  const src = attributes.get('src') ?? '';
  const source = mediaPath(src);
  if (source.why === 'external') {
    throw new RenderError(
      `${page.file}: body video "${src}" is externally hosted, and an external video is a link in the body rather than an embed`,
    );
  }
  if (source.why !== '' || !source.path.startsWith('video/')) {
    throw new RenderError(
      `${page.file}: body video "${src}" does not name a file under content/video/, and url() moves that file under --base`,
    );
  }
  const sourceExtension = extensionOf(source.path);
  if (!VIDEO_TYPES.includes(sourceExtension)) {
    throw new RenderError(
      `${page.file}: body video "${src}" is not a video the policy allows (${VIDEO_TYPES.join(', ')})`,
    );
  }
  const poster = attributes.get('poster') ?? '';
  const image = mediaPath(poster);
  if (image.why === 'external') {
    throw new RenderError(
      `${page.file}: body video poster "${poster}" is externally hosted, and a poster names a file under content/images/`,
    );
  }
  if (image.why !== '' || !image.path.startsWith('images/')) {
    throw new RenderError(
      `${page.file}: body video "${src}" carries no poster under content/images/, and a poster is a picture the image policy holds`,
    );
  }
  if (!IMAGE_TYPES.includes(extensionOf(image.path))) {
    throw new RenderError(
      `${page.file}: body video poster "${poster}" is not a picture the policy allows (${IMAGE_TYPES.join(', ')})`,
    );
  }
  const alt = String(attributes.get('alt') ?? attributes.get('aria-label') ?? '').trim();
  if (alt === '') {
    throw new RenderError(
      `${page.file}: body video "${src}" carries no alt text, and a video with no description is one a screen reader reads as "video"`,
    );
  }
  let rendered = setAttribute(tag, 'src', url(source.path, base));
  rendered = setAttribute(rendered, 'poster', url(image.path, base));
  if (!attributes.has('aria-label')) rendered = setAttribute(rendered, 'aria-label', alt);
  return rendered;
}

/**
 * The body a page wrote, rendered once: the HTML printed under the page's header, and the `##` sections
 * a contents list names. `marked` emits no `id` on a heading and a contents list is a list of links, so
 * the `id` is added here - in the same pass that collects the list, because two passes are two chances
 * to disagree about what a section is called. A heading whose words repeat takes a suffix: an anchor
 * that names two sections names neither, and a link is only as good as the one place it lands.
 */
function renderBody(page, { base = ROOT } = {}) {
  const seen = new Map();
  const sections = [];
  let failure = null;
  const refuse = (error) => {
    if (failure === null) failure = error;
    return '';
  };
  const renderer = {
    heading({ tokens, depth, text }) {
      const base = anchor(text) || 'section';
      const count = (seen.get(base) ?? 0) + 1;
      seen.set(base, count);
      const id = count === 1 ? base : `${base}-${count}`;
      const label = this.parser.parseInline(tokens);
      if (depth === 2) sections.push({ id, label });
      return `<h${depth} id="${id}">${label}</h${depth}>\n`;
    },
    image({ href, title, text }) {
      try {
        const found = mediaPath(href);
        if (found.why === 'external') {
          throw new RenderError(
            `${page.file}: body image "${href}" is externally hosted, and an image names a file under content/images/ instead`,
          );
        }
        if (found.why !== '' || !found.path.startsWith('images/')) {
          throw new RenderError(
            `${page.file}: body image "${href ?? ''}" does not name a file under content/images/, and url() moves that file under --base`,
          );
        }
        const extension = extensionOf(found.path);
        if (!IMAGE_TYPES.includes(extension)) {
          throw new RenderError(
            `${page.file}: body image "${href}" is not a picture the policy allows (${IMAGE_TYPES.join(', ')})`,
          );
        }
        const alt = String(text ?? '').trim();
        if (alt === '') {
          throw new RenderError(
            `${page.file}: body image "${href}" carries no alt text, and a picture with no description is one a screen reader reads as "image"`,
          );
        }
        const attributes = [
          `src="${escapeHtml(url(found.path, base))}"`,
          `alt="${escapeHtml(alt)}"`,
        ];
        if (typeof title === 'string' && title !== '') attributes.push(`title="${escapeHtml(title)}"`);
        attributes.push('width="1280"', 'height="720"', 'loading="lazy"', 'decoding="async"');
        return `<img ${attributes.join(' ')}>`;
      } catch (error) {
        if (error instanceof RenderError) return refuse(error);
        throw error;
      }
    },
    html(token) {
      const raw = String(token.text ?? '');
      if (!/<video\b/i.test(raw)) return raw;
      try {
        return raw.replace(/<video\b[^>]*>/gi, (tag) => renderVideoTag(tag, page, base));
      } catch (error) {
        if (error instanceof RenderError) return refuse(error);
        throw error;
      }
    },
  };
  const html = new Marked({ renderer }).parse(String(page.body ?? '')).trim();
  if (failure !== null) throw failure;
  return { html, sections };
}

/**
 * Section 8's contents list: one link per `##` section, in the order the page meets them, inside the
 * landmark a screen reader announces by name. It refuses a list of nothing, because an empty box is
 * what a reader scrolls past; how many sections an article needs is the article page's own sentence, and
 * that one can name the file, so this one states only what it was handed.
 */
export function renderTableOfContents(sections = []) {
  if (sections.length === 0) {
    throw new RenderError(
      'renderTableOfContents: no section was passed, and a contents list of nothing is an empty box a reader scrolls past',
    );
  }
  const items = sections.map(({ id, label }) => `<li><a href="#${escapeHtml(id)}">${label}</a></li>`);
  return ['<nav class="toc" aria-label="On this page">', `<ol>${items.join('')}</ol>`, '</nav>'].join('\n');
}

/**
 * Section 8's series: the tree a set of articles is, printed above the contents list of every page in it.
 * It exists because a body cannot link another page - `renderBody` adds a heading `id` and nothing else,
 * and every internal `href` is `url()`'s - so the one link that crosses from one part of an article to
 * another is a link a renderer builds.
 *
 * The root is the page whose `series` names its own slug, so the set is found from that field rather
 * than from a second field saying which page is first, and `series.part` is the place in the order. The
 * parts are held to 1..N with no gap and no duplicate, and a set of one page is refused in the words
 * section 11 uses about a contents list of one entry. The page a reader is on is text rather than a link
 * and carries no `aria-current`: section 10 holds a page to one mark and the header navigation spends
 * it, so the words "Part 3 of 6" are what tells a reader where they are.
 */
export function renderSeries(page, { articles = [], base = ROOT } = {}) {
  const named = page?.fields?.get('series');
  const placed = page?.fields?.get('series.part');
  if (named === undefined && placed === undefined) return '';
  if (named === undefined) {
    throw new RenderError(
      `${page.file}: carries \`series.part:\` and no \`series:\`, and a part with no series is a page with no article around it`,
    );
  }
  if (placed === undefined) {
    throw new RenderError(
      `${page.file}: carries \`series: ${named}\` and no \`series.part:\`, and a page with no place in the order is one the tree cannot place`,
    );
  }
  const root = articles.find((candidate) => candidate.fields?.get('slug') === named);
  if (root === undefined) {
    throw new RenderError(
      `${page.file}: says \`series: ${named}\`, and no article carries \`slug: ${named}\` - a series is named for the page it starts at`,
    );
  }
  const members = [...new Set([...articles, page])].filter(
    (candidate) => candidate.fields?.get('series') === named,
  );
  if (members.length < 2) {
    throw new RenderError(
      `${page.file}: is the only page of \`series: ${named}\`, and a tree of one entry is not a tree - add a second part or drop the two fields`,
    );
  }
  const parts = members.map((candidate) => {
    const value = candidate.fields?.get('series.part');
    if (typeof value !== 'string' || !/^[1-9]\d*$/.test(value)) {
      throw new RenderError(
        `${candidate.file}: says \`series.part: ${value ?? ''}\`, and a part is a whole number from 1`,
      );
    }
    return { page: candidate, part: Number(value) };
  });
  parts.sort((left, right) => left.part - right.part);
  parts.forEach(({ page: member, part }, index) => {
    if (part !== index + 1) {
      throw new RenderError(
        `${member.file}: \`series: ${named}\` reads the parts ${parts.map((entry) => entry.part).join(', ')}, and a series is numbered from 1 with no gap and no duplicate`,
      );
    }
  });
  const label = word(root, 'title', 'the tree is named after the page it starts at');
  const items = parts.map(({ page: member }) => {
    const title = escapeHtml(word(member, 'title', 'a part of a series has no name to print'));
    if (member === page) return `<li class="current"><span>${title}</span></li>`;
    const slug = word(member, 'slug', 'a part is linked by the slug its file carries');
    return `<li><a href="${escapeHtml(url(`/articles/${slug}/`, base))}">${title}</a></li>`;
  });
  const here = parts.findIndex(({ page: member }) => member === page) + 1;
  return [
    `<nav class="series" aria-label="Parts of ${escapeHtml(label)}">`,
    `<p class="series-part">Part ${here} of ${parts.length}</p>`,
    `<ol>${items.join('')}</ol>`,
    '</nav>',
  ].join('\n');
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
 * The two ways a contact page offers to be reached, in the order section 11 names the fields. One
 * table, so the word a page prints for `links.email` is decided once, and a key the file leaves out
 * prints nothing rather than an action with no destination.
 */
const CONTACT_LINKS = [
  { key: 'links.email', label: 'Email' },
  { key: 'links.github', label: 'GitHub' },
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
 * How many pages one related section lists. Section 7's eighth part and section 8's last are "other
 * projects or articles" and "related articles and relevant software projects", and three is the small set
 * `SELECTED` already holds the home page to: a block that listed everything sharing a tag would be a
 * second index at the foot of every page.
 */
const RELATED = 3;

/**
 * The two groups a page belongs to, as the section each prints: the `id` its heading carries, the words
 * that heading reads, and the card this file already renders for that kind. `work` and `articles` are the
 * route words `src/search.js` carries as `kind`, so a page's own group and its entry in the index are one
 * word rather than two - a third vocabulary for the same pair is how a heading and a link drift apart.
 */
const RELATED_GROUPS = {
  work: { id: 'related-projects-title', label: 'Related projects', card: renderProjectCard },
  articles: { id: 'related-articles-title', label: 'Related articles', card: renderArticleCard },
};

/**
 * The pages related to one, in the order the block prints them: a candidate is related when it shares a
 * tag with the page, ranked by how many it shares and then by the order the build read them, which is what
 * the array's own order already is - a page that shares three tags tells a reader more than one that
 * shares one, and two that share one are ordered by nothing this file invented.
 *
 * The page is never one of them, compared by identity and by `slug`, so a page that shares every tag with
 * itself cannot link to itself. Tags are compared as the files spell them, because section 11 makes a tag
 * one lowercase word with dashes for spaces, and two spellings of one topic are two topics.
 *
 * A page carrying no `tags:` is refused by `list` in the words the renderer already uses: the block is
 * picked by that field, so a page without it has nothing to pick from.
 */
function relatedPages(page, candidates = []) {
  const tags = new Set(list(page, 'tags', 'the related block is picked by the tags two pages share'));
  const slug = page.fields?.get('slug');
  const itself = (candidate) =>
    candidate === page || (typeof slug === 'string' && candidate?.fields?.get('slug') === slug);
  const series = page.fields?.get('series');
  // A part of an article is not related to its own siblings: the tree above the contents list already lists
  // them, and the foot of a part page is where a reader wants the project page instead.
  const sibling = (candidate) =>
    typeof series === 'string' && series !== '' && candidate?.fields?.get('series') === series;
  return candidates
    .filter((candidate) => !itself(candidate) && !sibling(candidate))
    .map((candidate) => {
      const carried = candidate?.fields?.get('tags');
      return { candidate, shared: Array.isArray(carried) ? carried.filter((tag) => tags.has(tag)).length : 0 };
    })
    .filter(({ shared }) => shared > 0)
    .sort((left, right) => right.shared - left.shared)
    .slice(0, RELATED)
    .map(({ candidate }) => candidate);
}

/**
 * The block section 7 calls "related work" and section 8 calls "related articles and relevant software
 * projects": the pages that share a tag with this one, as the cards this site already prints - one card
 * rendering placed once, so a related project and a project in the Work index cannot read differently -
 * under a heading that says which kind a reader is looking at, because a card whose preview slot appears
 * without a word above it is a card a reader has to identify.
 *
 * `kind` is the group the page itself belongs to, and it decides the order: a project page prints the
 * other projects before the articles, because section 7 asks it for "other projects or articles", and an article
 * page prints the articles first, because section 8 asks it for "related articles and relevant software
 * projects at the end". Each group is one `section` named by its heading, the page's own `h1` is their
 * parent, and the cards print at `h3` so the outline never skips a level.
 *
 * A page that shares a tag with nothing prints nothing, which is `renderImageFigure`'s rule rather than
 * `renderTableOfContents`'s: a contents list of nothing is a field the file set to `"true"` and did not
 * fill, while "no page shares this tag" is a fact about the library, and refusing it would stop the build
 * on a tree with two unrelated articles.
 */
export function renderRelatedContent(page, { kind = 'work', projects = [], articles = [], heading = 3, base = ROOT } = {}) {
  if (page?.file === undefined) {
    throw new RenderError('renderRelatedContent: the page carries no `file`, and a refusal has to say where to fix it');
  }
  if (RELATED_GROUPS[kind] === undefined) {
    throw new RenderError(
      `renderRelatedContent: ${kind} is not a group this site has, and a page is \`work\` or \`articles\``,
    );
  }
  if (!Number.isInteger(heading) || heading < 2 || heading > 6) {
    throw new RenderError(`renderRelatedContent: ${heading} is not a heading level, and a card prints h2 to h6`);
  }
  const listed = { work: relatedPages(page, projects), articles: relatedPages(page, articles) };
  const order = kind === 'work' ? ['work', 'articles'] : ['articles', 'work'];
  return order
    .filter((group) => listed[group].length > 0)
    .map((group) => {
      const { id, label, card } = RELATED_GROUPS[group];
      const cards = listed[group]
        .map((related) => `<li>${card(related, { base, heading, readingTime: related.readingTime })}</li>`)
        .join('');
      return [
        `<section class="related" aria-labelledby="${id}">`,
        `<h2 id="${id}">${escapeHtml(label)}</h2>`,
        `<ul class="related-list">${cards}</ul>`,
        '</section>',
      ].join('\n');
    })
    .join('\n');
}

/**
 * One project page as one document, or a `RenderError` naming the file and the key it is missing.
 * `project` and `site` are both pages in the parser's shape, and both have to say which file they
 * were read from - a refusal that cannot name the file is a refusal nobody can act on. `base` is the
 * path the site is served under, defaulted to the root, and every link in the document carries it.
 * `projects` and `articles` are the other pages the build read, which is what the related block at the
 * foot is picked from; a caller that passes neither gets no block, so a page rendered on its own is the
 * page it was before that block arrived.
 */
export function renderProjectPage(project, { site, base = ROOT, projects = [], articles = [], origin = '' } = {}) {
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
  const accent = projectAccent(project);
  const tags = list(project, 'tags', 'the page lists the tags it is found by');
  const siteTitle = word(site, 'title', 'no page title can carry the site name');

  const { html: rendered, sections } = renderBody(project, { base });
  const pictures = imagesOf(project);
  const [heroPicture, ...galleryPictures] = pictures;
  const hero = heroPicture === undefined ? '' : renderProjectHero(heroPicture, { base });
  const contents = renderProjectContentsRail(sections);
  const statusStrip = renderStatusStrip(project, status, type);
  const figures = galleryPictures.map((picture) => figureOf(picture, base)).join('\n');
  const actions = linkActions(project, base);
  const instruments = renderProjectRail(project, status, actions);
  const article = [
    `<article class="project"${accent === '' ? '' : ` data-accent="${escapeHtml(accent)}"`}>`,
    '<header>',
    '<span class="dossier-rule" aria-hidden="true"></span>',
    `<p class="dossier-stamp">${renderStatusStamp(status)}</p>`,
    `<h1>${escapeHtml(title)}</h1>`,
    `<p class="summary">${escapeHtml(summary)}</p>`,
    statusStrip,
    renderTagList(tags),
    '</header>',
  ];
  if (hero !== '') article.push(hero);
  article.push('<div class="ns-dossier-grid">', instruments, '<div class="ns-dossier-main">');
  if (figures !== '') article.push('<div class="gallery">', figures, '</div>');
  if (contents !== '') {
    article.push('<div class="project-layout">', contents, '<div class="body">', rendered, '</div>', '</div>');
  } else if (rendered !== '') {
    article.push('<div class="body">', rendered, '</div>');
  }
  article.push('</div>', '</div>', '</article>');

  const related = renderRelatedContent(project, { kind: 'work', projects, articles, base });
  // Which address this page is canonical at. Read only when the build was told an origin, so a caller
  // that passes none gets the page it got before rather than a new refusal from the head.
  const path =
    origin === '' ? '' : `/work/${word(project, 'slug', 'the page is served at the slug its file carries')}/`;
  // The picture the card names is the hero this page already prints: one file, read once, so a card and
  // a hero cannot disagree. Absolute for the reason the canonical is - a crawler fetches the picture from
  // a host, and a build told none has no host to name.
  const image = heroPicture === undefined || origin === '' ? '' : absoluteUrl(heroPicture.path, base, origin);

  return [
    ...renderHead({ title: `${title} - ${siteTitle}`, description: summary, base, path, siteName: siteTitle, origin, type: 'article', image }),
    '<body class="ns-page">',
    renderHeader({ site, base, section: '/work/' }),
    '<main id="main">',
    '<div class="ns-home ns-dossier">',
    '<div class="ns-scan" aria-hidden="true"></div>',
    ...article,
    ...(related === '' ? [] : [related]),
    '</div>',
    '</main>',
    renderFooter({ site }),
    '</body>',
    '</html>',
    '',
  ].join('\n');
}

/**
 * The field a listing prints above itself when the list is long enough that a reader would rather type
 * than scan. It is a `label` bound to its input by `id` - a placeholder is not a label, because it
 * vanishes the moment a reader types and a screen reader may never announce it - and the `id` is
 * supplied by the page rather than derived here, so two fields on two pages cannot collide by accident.
 *
 * It reads no index and prints no path. What the field searches is the page's `data-search` block and
 * the path it fetches is that block's `data-index`, printed once by the page that knows its own base.
 */
export function renderSearchInput({ label, id = 'search-field' } = {}) {
  if (typeof label !== 'string' || label === '') {
    throw new RenderError(
      'renderSearchInput: no label was passed, and a field with no label is a control a screen reader reads as nothing',
    );
  }
  return [
    '<div class="search">',
    `<label for="${escapeHtml(id)}">${escapeHtml(label)}</label>`,
    `<input type="search" id="${escapeHtml(id)}" data-field autocomplete="off" spellcheck="false">`,
    '</div>',
  ].join('\n');
}

/**
 * The filter a listing offers: one group of radios, one per value, and the first one is every value.
 * Radios rather than a select, because a select hides its choices behind a click and section 10 asks a
 * filter to work without a mouse; a `fieldset` with a `legend`, because a screen reader then announces
 * what the group is for instead of one unlabelled choice after another. `''` is the value of All, which
 * is the abbreviation `src/query.js` reads as "no filter".
 *
 * It refuses a group with nothing to choose between, the way `renderTableOfContents` refuses a list of
 * nothing: a filter with one option costs a reader more than the list it orders.
 */
export function renderFilterControls({ legend, name, options = [], all = 'All' } = {}) {
  if (typeof legend !== 'string' || legend === '') {
    throw new RenderError(
      'renderFilterControls: no legend was passed, and a group of radios with no name is a set of choices a screen reader cannot describe',
    );
  }
  if (typeof name !== 'string' || name === '') {
    throw new RenderError(
      'renderFilterControls: no name was passed, and radios with no name are not one group - every one of them is its own choice',
    );
  }
  if (!Array.isArray(options) || options.length === 0) {
    throw new RenderError(
      'renderFilterControls: no option was passed, and a filter with nothing to choose between costs a reader more than the list it orders',
    );
  }
  const choices = [{ value: '', label: all }, ...options.map((option) => ({ value: option, label: option }))];
  const radios = choices.map(
    ({ value, label }, at) =>
      `<label class="filter"><input type="radio" name="${escapeHtml(name)}" value="${escapeHtml(value)}" data-tag${at === 0 ? ' checked' : ''}> ${escapeHtml(label)}</label>`,
  );
  return ['<fieldset class="filters">', `<legend>${escapeHtml(legend)}</legend>`, radios.join('\n'), '</fieldset>'].join(
    '\n',
  );
}

/** The one way back to browsing a listing prints when nothing matched: the route the listing is. */
const EMPTY_ACTION = 'Show every article';

/**
 * Section 14's empty state: one sentence and the one way back, printed `hidden` because the script is
 * what decides there is nothing left to show. A reader whose browser never runs it keeps every card,
 * so the sentence stays out of their way; a reader with results never reads it either. Its link is
 * built by `url()` like every other, even though it points at the page it sits on, because the page it
 * sits on is served under a base.
 */
export function renderEmptyState({ path = ARTICLES.path, label = EMPTY_ACTION, base = ROOT } = {}) {
  return [
    '<p class="empty" data-empty hidden>Nothing here matches that.',
    `<a class="action" href="${escapeHtml(url(path, base))}">${escapeHtml(label)}</a>`,
    '</p>',
  ].join('\n');
}


/**
 * The Work index as section 9's Night Shift floor: a dark specimen hall of numbered bays. Each bay is
 * a server-rendered link to `/work/<slug>/` carrying the project name, status stamp, version, type
 * and a narrow hero slice, with the quick-look facts underneath. The order is the one the build read
 * and nothing is sorted. Filter chips keep the real status and type values and sit in a script-ready
 * `work-controls` block, which stays hidden until `src/site.js` arms it. A complete fallback list is
 * printed beside the floor, and the shared shell script is loaded on every page.
 */
function renderWorkBay(view, project, base) {
  const tags = list(project, 'tags', 'the Work index lists the tags the work is found by');
  const version = view.version === '' ? '-' : view.version;
  const actions = linkActions(project, base);
  const slice =
    view.image === ''
      ? `<span class="ns-bay-slice" aria-hidden="true"><span class="ns-plate-initial">${escapeHtml(view.initial)}</span></span>`
      : `<span class="ns-bay-slice" aria-hidden="true"><img class="ns-plate-img" src="${escapeHtml(view.image)}" alt="" width="1200" height="675" loading="lazy" decoding="async"></span>`;
  return [
    `<li class="work-entry"${view.accent === '' ? '' : ` data-accent="${escapeHtml(view.accent)}"`}>`,
    `<a class="ns-bay" href="${escapeHtml(view.href)}" data-ns-bay data-status="${escapeHtml(view.status)}" data-type="${escapeHtml(view.type)}" data-slug="${escapeHtml(view.slug)}">`,
    `<span class="ns-num" aria-hidden="true">${view.number}</span>`,
    `<span class="ns-all-name">${escapeHtml(view.title)}</span>`,
    slice,
    renderStatusStamp(view.status),
    `<p class="ns-all-meta">${escapeHtml(view.type)} / ${escapeHtml(version)}</p>`,
    '</a>',
    '<details class="disclosure">',
    '<summary>Quick look</summary>',
    '<dl class="facts">',
    `<div><dt>Type</dt><dd>${escapeHtml(view.type)}</dd></div>`,
    `<div><dt>Status</dt><dd>${escapeHtml(view.status)}</dd></div>`,
    `<div><dt>Topics</dt><dd>${renderTagList(tags)}</dd></div>`,
    '</dl>',
    ...(actions.length > 0 ? [`<p class="links">${actions.join('')}</p>`] : []),
    '</details>',
    '</li>',
  ].join('\n');
}

/** The complete plain list a reader keeps with no script: every project, its stamp and its words. */
function renderWorkFloorAll(views, projects, base) {
  const items = views
    .map((view, index) => {
      const tags = list(projects[index], 'tags', 'the fallback list names the topics the work is found by');
      const version = view.version === '' ? '-' : view.version;
      return [
        '<li>',
        `<a class="ns-all-name" href="${escapeHtml(view.href)}">${escapeHtml(view.title)}</a>`,
        `<span class="ns-state" data-status="${escapeHtml(view.status)}">${escapeHtml(view.status)}</span>`,
        `<span class="ns-version">${escapeHtml(version)}</span>`,
        `<p class="ns-all-summary">${escapeHtml(view.summary)}</p>`,
        `<p class="ns-all-meta">${escapeHtml(view.type)} / ${escapeHtml(tags.length === 0 ? '-' : tags.join(', '))}</p>`,
        '</li>',
      ].join('\n');
    })
    .join('\n');
  return [
    '<details class="ns-all" data-ns-all>',
    `<summary>All work <span>${twoDigit(views.length)} projects</span></summary>`,
    `<ol class="ns-all-list">${items}</ol>`,
    '</details>',
    renderFlagshipLab(base),
  ].join('\n');
}

/**
 * The two flagship benches, as the one block on the Work index that names them. A project bay links a
 * page whose work is a release; the bench is two pages that render one thing, so it is not a row in the
 * list and it is not a second project - it is a place the work is demonstrated, and a reader who reaches
 * `/work/` is told where. Two bare words would be no reason to leave the page, so the block says what the
 * two pages are. Every address is `url()`, so the block moves with `--base` like every other link.
 */
function renderFlagshipLab(base) {
  const arms = Object.values(FLAGSHIP)
    .map((arm) => `<li><a href="${escapeHtml(url(arm.route, base))}">${escapeHtml(arm.label)}</a></li>`)
    .join('');
  return [
    '<nav class="ns-lab" aria-label="Flagship">',
    '<p class="ns-lab-title">Flagship bench</p>',
    '<p class="ns-lab-note">The same single-ring caustic scene, rendered twice: once in WebGL2 and once as a 2D-canvas control. The pair is the bake-off that chose the WebGL direction.</p>',
    `<ul class="ns-lab-arms">${arms}</ul>`,
    '</nav>',
  ].join('\n');
}

export function renderWorkPage({ site, projects = [], base = ROOT, origin = '' } = {}) {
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

  const views = projects.map((project, index) => nsView(project, index, base));
  const bays = projects.map((project, index) => renderWorkBay(views[index], project, base)).join('\n');
  const filters = [
    ['all', 'All'],
    ['released', 'Released'],
    ['in-development', 'In development'],
    ['application', 'Application'],
    ['cli', 'CLI'],
  ];
  const chips = filters
    .map(
      ([value, label], at) =>
        `<button type="button" class="filter-chip" data-work-filter="${value}" aria-pressed="${at === 0 ? 'true' : 'false'}">${label}</button>`,
    )
    .join('\n');

  return [
    ...renderHead({ title: `${WORK.label} - ${siteTitle}`, description: pitch, base, path: '/work/', siteName: siteTitle, origin }),
    '<body class="ns-page">',
    renderHeader({ site, base, current: '/work/' }),
    '<main id="main" class="ns-home ns-work">',
    '<div class="ns-floor">',
    '<header class="ns-floor-head">',
    '<p class="ns-eyebrow"><span class="ns-led" aria-hidden="true"></span>Seven Lynx / Work</p>',
    `<div class="ns-wordmark"><h1>${escapeHtml(WORK.label)}</h1></div>`,
    `<p class="ns-pitch">${escapeHtml(pitch)}</p>`,
    '<div class="work-controls ns-chips" role="group" aria-label="Filter projects" data-work-controls>',
    chips,
    '</div>',
    `<p class="ns-eyebrow ns-count" aria-live="polite">projects: <span data-work-count>${projects.length}</span> of <span data-work-total>${projects.length}</span></p>`,
    '</header>',
    `<ol class="ns-list ns-bays" data-work-index>${bays}</ol>`,
    '</div>',
    renderWorkFloorAll(views, projects, base),
    '</main>',
    renderFooter({ site }),
    '</body>',
    '</html>',
    '',
  ].join('\n');
}

/**
 * The Articles index, which is section 8's listing: the route's own word as the page's one `h1`, and then
 * every article in `content/articles/` as the card the home page already prints, at `h2` for the reason the
 * Work index prints its cards there. The order is the featured articles first and the newest after them,
 * which is what section 8's "recent and featured articles" asks for and the same rule the home page
 * selects with - only the limit of three is the home page's.
 *
 * It is section 8's search too, and `03-discovery/02` wrote it: the field searches this listing by the
 * words the index already carries, the tags the articles use are the filter, the results are the cards
 * the page printed rather than a second rendering of them, and the empty state is the one sentence a
 * reader with no match meets. The controls sit in a `data-search` block carrying the index's path, so
 * `src/query.js` is told where to fetch from instead of guessing a base; the cards carry `data-url`, so
 * a match and the card it keeps are one address; and the script is loaded here and nowhere else,
 * because this is the listing long enough to need it. The Work index is six cards and stays a list,
 * which is section 7's own sentence about a project list that needs no filter system.
 *
 * The description in the head is the site's one line, because a listing with no prose of its own prints
 * its URL in a search result.
 */
export function renderArticlesPage({ site, articles = [], base = ROOT, origin = '' } = {}) {
  if (site?.file === undefined) {
    throw new RenderError('renderArticlesPage: no site page was passed (content/site.md), and the index title carries the site name');
  }
  if (ARTICLES === undefined) {
    throw new RenderError('renderArticlesPage: PRIMARY no longer names /articles/, and the index is that route');
  }
  const siteTitle = word(site, 'title', 'no page title can carry the site name');
  const pitch = word(site, 'summary', 'the index states the one line the site is');
  if (articles.length === 0) {
    throw new RenderError(
      'renderArticlesPage: content/articles/ holds no page, and the index is the articles - a listing with nothing in it is a blank a reader scrolls past',
    );
  }

  const cards = orderedArticles(articles)
    .map((article) => {
      const slug = word(article, 'slug', 'the card links to the article by it');
      return `<li data-url="${escapeHtml(url(`/articles/${slug}/`, base))}">${renderArticleCard(article, { base, heading: 2, readingTime: article.readingTime })}</li>`;
    })
    .join('');
  const tags = [...new Set(articles.flatMap((article) => list(article, 'tags', 'the filter offers the topics the articles carry')))].sort();
  const noun = ARTICLES.label.toLowerCase();

  return [
    ...renderHead({ title: `${ARTICLES.label} - ${siteTitle}`, description: pitch, base, path: '/articles/', siteName: siteTitle, origin }),
    '<body>',
    renderHeader({ site, base, current: '/articles/' }),
    '<main id="main">',
    `<h1>${escapeHtml(ARTICLES.label)}</h1>`,
    `<div class="search-controls" data-search data-index="${escapeHtml(url(INDEX, base))}">`,
    renderSearchInput({ label: `Search the ${noun}`, id: 'articles-search' }),
    renderFilterControls({ legend: 'Filter by tag', name: 'tag', options: tags }),
    '</div>',
    `<p class="result-count" aria-live="polite">${escapeHtml(noun)}: <span data-count>${articles.length}</span> of <span data-total>${articles.length}</span></p>`,
    `<ul class="article-list">${cards}</ul>`,
    renderEmptyState({ base }),
    '</main>',
    renderFooter({ site }),
    `<script type="module" src="${escapeHtml(url(SCRIPT, base))}"></script>`,
    '</body>',
    '</html>',
    '',
  ].join('\n');
}

/**
 * One article page as one document, which is section 8's reading layout: the title, the introduction, the
 * tags and the date, the body, and the contents list for an article long enough to need one. The date is
 * `published`, and when the file carries `updated` the revision is printed beside it - a revised article
 * whose page shows only the first date is a reader told the wrong one.
 *
 * `readingTime` is the number the build measured from the body under this front matter, and the page prints
 * it rather than the `reading_time` field, which is the fallback for a caller with no build behind it. The
 * card and the page take the same argument for the reason `test/pages.test.js` holds one field to one
 * rendering: a page whose minutes disagreed with the card that led to it is a reader told two numbers.
 *
 * `table_of_contents` is read here rather than trusted. The two words are `true` and `false`, and
 * `"true"` on an article with fewer than two `##` sections is refused rather than printed: section 11 says
 * the list names a page's own sections, and a list of one entry is not a list. An article that is one
 * section says `table_of_contents: "false"` and keeps its headings' `id`s anyway, because an anchor is a
 * link a person may share whether or not the page lists it.
 *
 * It takes `base` for the chrome rather than for its own words: the header's links are built under it,
 * while the contents list links fragments on the same page and no base moves those. The block at the foot
 * is `renderRelatedContent`, which `03-discovery/03` wrote: `articles` and `projects` are the other pages the
 * build read, and a caller that passes neither gets the page this function printed without them.
 */
export function renderArticlePage(article, { site, base = ROOT, projects = [], articles = [], origin = '', readingTime } = {}) {
  if (article?.file === undefined) {
    throw new RenderError('renderArticlePage: the article page carries no `file`, and a refusal has to say where to fix it');
  }
  if (site?.file === undefined) {
    throw new RenderError('renderArticlePage: no site page was passed (content/site.md), and the title carries the site name');
  }

  const title = word(article, 'title', 'the page has no name to print at its top');
  const summary = word(article, 'summary', 'the page states no description');
  const issued = word(article, 'published', 'a card and its page say when the article was published');
  const minutes = readingTime ?? word(article, 'reading_time', 'the page says how long the article takes to read');
  const tags = list(article, 'tags', 'the page lists the topics the article is found by');
  const contents = word(article, 'table_of_contents', 'the page says whether the article carries a contents list');
  if (contents !== 'true' && contents !== 'false') {
    throw new RenderError(
      `${article.file}: says \`table_of_contents: ${contents}\`, and the two words are "true" and "false"`,
    );
  }
  const siteTitle = word(site, 'title', 'no page title can carry the site name');

  const { html, sections } = renderBody(article, { base });
  if (contents === 'true' && sections.length < 2) {
    throw new RenderError(
      `${article.file}: says \`table_of_contents: "true"\` and carries ${sections.length} \`##\` heading${sections.length === 1 ? '' : 's'}, and a contents list of one entry is not a list - add a section or set it to "false"`,
    );
  }

  const meta = [`<time datetime="${escapeHtml(issued)}">${escapeHtml(issued)}</time>`];
  const updated = article.fields?.get('updated');
  if (typeof updated === 'string' && updated !== '') {
    meta.push(`<span class="updated">Updated <time datetime="${escapeHtml(updated)}">${escapeHtml(updated)}</time></span>`);
  }
  meta.push(`<span class="reading-time">${escapeHtml(minutes)} min read</span>`);

  const railParts = [];
  const tree = renderSeries(article, { articles, base });
  if (tree !== '') railParts.push(tree);
  if (contents === 'true') railParts.push(renderTableOfContents(sections));
  const withRail = railParts.length > 0;

  const lines = [
    `<article class="${withRail ? 'article article-with-rail' : 'article'}">`,
    '<header>',
    `<h1>${escapeHtml(title)}</h1>`,
    `<p class="summary">${escapeHtml(summary)}</p>`,
    `<p class="meta">${meta.join(' ')}</p>`,
    renderTagList(tags),
    '</header>',
  ];
  if (withRail) lines.push('<div class="article-rail">', ...railParts, '</div>');
  if (html !== '') lines.push('<div class="body">', html, '</div>');
  lines.push('</article>');

  const related = renderRelatedContent(article, { kind: 'articles', projects, articles, base });
  // The address this page is canonical at, read for the reason `renderProjectPage` reads its own.
  const path =
    origin === '' ? '' : `/articles/${word(article, 'slug', 'the page is served at the slug its file carries')}/`;

  return [
    ...renderHead({ title: `${title} - ${siteTitle}`, description: summary, base, path, siteName: siteTitle, origin, type: 'article' }),
    '<body>',
    renderHeader({ site, base, section: '/articles/' }),
    '<main id="main">',
    '<div class="reading-progress" data-reading-progress aria-hidden="true"></div>',
    ...lines,
    ...(related === '' ? [] : [related]),
    '</main>',
    renderFooter({ site }),
    '</body>',
    '</html>',
    '',
  ].join('\n');
}

/**
 * The About page: section 5's third link as one document, and the words `content/about.md` wrote. The
 * `h1` is the title the file carries - the same word the navigation prints for the route, which
 * `test/content.test.js` holds the two to - the summary is the line the head carries and the home
 * page's preview quotes, and the body is markdown through `renderBody`, so its `##` headings carry the
 * `id`s a shared link needs even though this page prints no contents list.
 *
 * It reads no `featured`, no `tags` and no pictures, because section 5 asks About for background,
 * interests and working principles: a page that borrowed a card's fields to look like work is a page
 * that says nothing about the person who wrote it.
 */
export function renderAboutPage(about, { site, base = ROOT, origin = '' } = {}) {
  if (about?.file === undefined) {
    throw new RenderError('renderAboutPage: the about page carries no `file`, and a refusal has to say where to fix it');
  }
  if (site?.file === undefined) {
    throw new RenderError('renderAboutPage: no site page was passed (content/site.md), and the title carries the site name');
  }
  const title = word(about, 'title', 'the page has no name to print at its top');
  const summary = word(about, 'summary', 'the page states no introduction');
  const siteTitle = word(site, 'title', 'no page title can carry the site name');
  const { html } = renderBody(about, { base });

  const article = [
    '<article class="about">',
    '<header>',
    `<h1>${escapeHtml(title)}</h1>`,
    `<p class="summary">${escapeHtml(summary)}</p>`,
    '</header>',
  ];
  if (html !== '') article.push('<div class="body">', html, '</div>');
  article.push('</article>');

  return [
    ...renderHead({ title: `${title} - ${siteTitle}`, description: summary, base, path: '/about/', siteName: siteTitle, origin }),
    '<body>',
    renderHeader({ site, base, current: '/about/' }),
    '<main id="main">',
    ...article,
    '</main>',
    renderFooter({ site }),
    '</body>',
    '</html>',
    '',
  ].join('\n');
}


/**
 * The Contact page: section 5's fourth link, and section 2's "a straightforward way to get in touch".
 * The `links.*` the file carries become the page's actions in the order section 11 names them, and a
 * page carrying neither key is refused rather than printed, because a route whose whole purpose is to
 * be reachable with nothing to reach is the placeholder the launch checklist rules out.
 *
 * The words around those actions are the file's: a template that invented a channel would offer an
 * address nobody can write to.
 */
export function renderContactPage(contact, { site, base = ROOT, origin = '' } = {}) {
  if (contact?.file === undefined) {
    throw new RenderError('renderContactPage: the contact page carries no `file`, and a refusal has to say where to fix it');
  }
  if (site?.file === undefined) {
    throw new RenderError('renderContactPage: no site page was passed (content/site.md), and the title carries the site name');
  }
  const title = word(contact, 'title', 'the page has no name to print at its top');
  const summary = word(contact, 'summary', 'the page states no introduction');
  const siteTitle = word(site, 'title', 'no page title can carry the site name');
  const actions = CONTACT_LINKS.filter(({ key }) => {
    const value = contact.fields?.get(key);
    return typeof value === 'string' && value !== '';
  }).map(
    ({ key, label }) =>
      `<a class="link" href="${escapeHtml(url(contact.fields.get(key), base))}">${escapeHtml(label)}</a>`,
  );
  if (actions.length === 0) {
    throw new RenderError(
      `${contact.file}: carries no \`links.email:\` and no \`links.github:\`, and a contact page with no way to reach anyone is a page a reader cannot act on`,
    );
  }
  const { html } = renderBody(contact, { base });

  const article = [
    '<article class="contact">',
    '<header>',
    `<h1>${escapeHtml(title)}</h1>`,
    `<p class="summary">${escapeHtml(summary)}</p>`,
    `<p class="links">${actions.join('')}</p>`,
    '</header>',
  ];
  if (html !== '') article.push('<div class="body">', html, '</div>');
  article.push('</article>');

  return [
    ...renderHead({ title: `${title} - ${siteTitle}`, description: summary, base, path: '/contact/', siteName: siteTitle, origin }),
    '<body>',
    renderHeader({ site, base, current: '/contact/' }),
    '<main id="main">',
    ...article,
    '</main>',
    renderFooter({ site }),
    '</body>',
    '</html>',
    '',
  ].join('\n');
}


/** The one line the not-found page prints, and the description its head carries: one sentence, and true. */
const NOT_FOUND =
  'That address does not match a page on this site, and the work and the articles are one click away.';

/**
 * The page a host serves on a miss (`/404.html`, section 5), which is section 15's "useful not-found
 * page". It reads no content file, because a miss has none, and the two actions it offers are section
 * 6's own - the hero's, in its order - so the words a visitor meets here are words the design already
 * named rather than a third set invented for one page.
 *
 * Every link in it is built by `url()`, which matters more here than anywhere else in the tree: a 404
 * is served from the depth of the address that missed, so a path written from the root would be
 * relative to whatever the visitor happened to type.
 */
export function renderNotFound({ site, base = ROOT } = {}) {
  if (site?.file === undefined) {
    throw new RenderError('renderNotFound: no site page was passed (content/site.md), and the title carries the site name');
  }
  const siteTitle = word(site, 'title', 'no page title can carry the site name');
  const actions = ACTIONS.map(
    ({ label, path }) => `<a class="action" href="${escapeHtml(url(path, base))}">${escapeHtml(label)}</a>`,
  );
  return [
    ...renderHead({ title: `Page not found - ${siteTitle}`, description: NOT_FOUND, base }),
    '<body>',
    renderHeader({ site, base }),
    '<main id="main">',
    '<article class="not-found">',
    '<header>',
    '<h1>Page not found</h1>',
    `<p class="summary">${escapeHtml(NOT_FOUND)}</p>`,
    `<p class="actions">${actions.join('')}</p>`,
    '</header>',
    '</article>',
    '</main>',
    renderFooter({ site }),
    '</body>',
    '</html>',
    '',
  ].join('\n');
}

