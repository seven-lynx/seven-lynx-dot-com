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
// What is deliberately absent, and which step brings it. There is no stylesheet link and no `href`:
// the CSS arrives with `02-pages/06`, and the chrome - the first internal link, and with it `url()`,
// the one helper section 12 names - with `02-pages/01`, because `04-publishing/03` checks every
// internal link in `dist/` and a link to a page that does not exist yet is a red gate for four
// phases. The build that writes this document into `dist/` is `01-foundation/08`, and it adds no
// link either. There is no image figure: `images.N.path` is section 13's `renderImageFigure`, and it
// lands with the designed project page in `02-pages/03`.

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

/**
 * One project page as one document, or a `RenderError` naming the file and the key it is missing.
 * `project` and `site` are both pages in the parser's shape, and both have to say which file they
 * were read from - a refusal that cannot name the file is a refusal nobody can act on.
 */
export function renderProjectPage(project, { site } = {}) {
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
  const article = [
    '<article class="project">',
    '<header>',
    `<h1>${escapeHtml(title)}</h1>`,
    `<p class="summary">${escapeHtml(summary)}</p>`,
    `<p class="meta"><span class="status" data-status="${escapeHtml(status)}">${escapeHtml(status)}</span> <span class="type">${escapeHtml(type)}</span></p>`,
    `<ul class="tags">${tags.map((tag) => `<li>${escapeHtml(tag)}</li>`).join('')}</ul>`,
    '</header>',
  ];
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
    '<main>',
    ...article,
    '</main>',
    '</body>',
    '</html>',
    '',
  ].join('\n');
}
