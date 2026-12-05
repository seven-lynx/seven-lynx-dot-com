# Changelog

The fold of `git log`: one bullet per commit, under the heading the commit's own type names - `feat`
is Added, `fix` is Fixed, `docs` is Docs, `test` is Tests, and anything else is Changed. Newest
first, one line each, so a reader can hold a bullet against the commit it names.

The line ships in the commit that makes the change. A line written then cites no sha, because the
sha does not exist until the commit does. The two commits that predate this file are not folded
here: they landed before the rule, and a bullet invented for them would cite a commit nobody wrote
it in.

`.githooks/pre-commit` refuses a commit that stages no new bullet, and `npm run hooks` arms that
gate in a clone. `test/changelog.test.js` holds the shape and the descending versions.

Headings are [Keep a Changelog](https://keepachangelog.com/1.1.0/) 1.1.0, and versions are SemVer.
The site has not shipped, so there is no dated section yet and `package.json` still reads `0.0.0`:
the first `## [x.y.z] - <date>` lands with the first release, and the suite requires it to match
that field from then on.

## [Unreleased]

### Added

- set the dark visual system and the responsive rules: `src/styles.css` is the one sheet - plain CSS with custom properties, the ten colour tokens section 9 states in `:root` beside a type scale, a spacing scale, a radius scale and the two widths a page and a long-form column are measured by - and `src/build.js` copies it to `dist/styles.css` so the file a reader downloads is the file this repository holds, refusing a tree without it by name instead of building a site that arrives plain; `src/render.js` grows `renderHead`, which prints the document's opening and its head for all eight pages, so the `<link rel="stylesheet">` is written once and built by `url()` - the sheet moves with `--base` instead of 404ing from a project path - where before each page inlined its own head; the sheet dresses every class name the pages print, one rule per word for the four statuses on `data-status` and the four types on `data-type` and no fifth, the card's preview slot as one grid and one hairline drawn in the type's accent, a prose column that a code block and a table scroll inside rather than widen, a `:focus-visible` ring in the accent that is never removed, and every transition inside `@media (prefers-reduced-motion: no-preference)`; `test/styles.test.js` holds it - the tokens read from the plan rather than restated, every class the pages print dressed, no hex outside `:root`, the four closed words honoured, the guard holding every transition, the two breakpoints in order, and the sheet written and linked from every page under the base.
- build About, Contact and the not-found page: `src/render.js` grows `renderAboutPage`, `renderContactPage` and `renderAboutPreview`, so `node src/build.js` writes `dist/about/index.html` and `dist/contact/index.html` from `content/about.md` and `content/contact.md` - the two pages that are the site rather than the work, each a title, a summary and a body `renderBody` renders with an `id` on every heading, and the contact page turning its `links.email` and `links.github` into actions in section 11's order and refusing a page that offers neither - and the home page printing section 6's fourth part at last: the about page's own summary under the navigation's word for the route, and one link to the page; `renderNotFound` writes `dist/404.html` as the page a host serves on a miss, one `h1`, one line and section 6's two actions, every link built under `--base` because a miss answers at whatever depth was typed; `content/about.md` and `content/contact.md` are required by the build the way the two directories are, since the navigation links both routes on every page.
- build the Guides index and the guide page: `src/render.js` grows `renderGuidesPage`, which writes `dist/guides/index.html` as section 8's listing - the navigation's own word as the page's `h1`, then every guide as a card at `h2`, featured ones first and the newest after them, and no search field or filter, because those are `03-discovery/01`-`02`'s - `renderGuidePage`, which writes `dist/guides/<slug>/index.html` with the title, the summary, the tags, the reading time, the date and `updated` beside it when the file carries one, and `renderTableOfContents`, which prints the `##` sections as one labelled landmark; `renderBody` renders every page's markdown through one `Marked` instance that adds each heading an `id` of its own words, so a contents entry lands on the heading it names and two headings that read the same take a suffix instead of one anchor, and the pass that adds the `id` is the pass that collects the list; `content/guides/` is required like `content/projects/`, because the navigation links both routes on every page.
- build the Work index and the project page: `src/render.js` grows `renderWorkPage`, which writes `dist/work/index.html` as section 7's listing - the navigation's own word as the page's `h1`, then every page in `content/projects/` as a card at `h2`, in the order the build read them and with no filters, because `renderFilterControls` is `03-discovery/02`'s - and `renderImageFigure`, which prints a page's `images.N` pair as a figure with its `alt` on the `img` and its `src` built by `url()`, refusing a path with no description and a description with no path by `file` and key; a card fills its `card-preview` from `images.1` and keeps the placeholder when the page has no picture, a project page prints its `links.*` as actions in section 11's order, and `src/build.js` copies `content/images/` into `dist/images/` so a figure's `src` names a file the site serves.
- build the home page and the featured strip: `src/render.js` grows `renderHero`, `renderProjectCard`, `renderGuideCard`, one shared `renderStatusBadge` and `renderTagList`, and `renderHomePage`, so `node src/build.js` writes `dist/index.html` - the identity as the page's `h1`, the pitch, the two actions section 6 names, the one to three projects that say `featured: "true"` as cards linking `/work/<slug>/`, the featured guides and then the newest, three at most, and one closing action to `/contact/` - and refuses a tree with nothing featured instead of building a strip with nothing in it.
- set the header, the navigation and the footer: `src/render.js` grows `url()`, `renderHeader`, `renderPrimaryNav` and `renderFooter`, so every page is the shell - the site's name linking home and the four links section 5 names in a header, a main, and a footer restating the identity and the pitch - and `url()` is the only place an `href` is built, joining the base to the path so `node src/build.js --base /seven-lynx-dot-com/` writes every link under that path and refuses a flag it does not take, with `test/pages.test.js` as the page suite the rest of the phase appends to.
- build the whole tree into `dist/`: `src/build.js` reads `content/site.md` and every page in `content/projects/`, renders each with `renderProjectPage`, writes `dist/work/<slug>/index.html`, prints every file it wrote with the count, refuses a tree with no site page or no work by the path that is missing, and renders every page before writing any of them, so a page it cannot print leaves `dist/` exactly as it was instead of half a site.
- render one project page with `marked`: `src/render.js` turns the page `src/frontmatter.js` returns into one HTML document - a head carrying the title and the summary, and an article carrying the words the file wrote and the body as marked renders it - and refuses a field it prints by `file:key` instead of leaving a blank where a word should be, so writing the whole tree into `dist/` is one loop and a file per page.
- parse front matter from calotype's shape: `src/frontmatter.js` reads the flat `key: value` block, an inline list, a dotted key and a numbered key, strips the quoting and refuses a line it cannot read with `file:line`, `test/frontmatter.test.js` proves each shape and each refusal, and `test/content.test.js` reads that one module instead of a second copy of the grammar.
- settle the content schema: the fields a page carries and the keys it may leave out are read from section 11 of the plan, `type` is a closed set beside `status`, the dotted key is decided as a named group or a numbered image pair, and `content/guides/one-step-one-commit.md` is the first guide, so the guide half is held by a file instead of a sentence.
- pin `marked` at an exact version and commit the lockfile with it, because the plan promises one dependency and a range is a version nobody pinned.
- refuse a commit that stages no changelog line, with a hook armed by `npm run hooks` and a test that runs it in a throwaway repository.
- file findings as issues by default, with a template that asks for the command and its output and a ladder written into the plan so a clone without the rules still knows what to do.
- run the suite on Ubuntu and Windows at node 22 and 24 on every push and pull request, and file one issue naming the run when `main` goes red.
- inventory the work as six project pages under `content/projects/`, and settle one closed set of status words, so a card and the page it links to cannot disagree about which release exists.

### Changed

- create the GitHub repository and its `origin` remote, so issues, pushes and the Pages workflow have somewhere to land.
- name the site in `content/site.md` - the identity and the pitch line the README already used - so the header, the hero and the tour quote one source instead of three.

### Docs

- repair the plan doc: the double-encoded dashes it was adopted with, the trailing slash section 5 and section 12 disagreed about, Phase 0 in the roadmap, and the changelog and licence rules in a working-agreements section.
- name the template functions in section 13 the way section 12 builds them, so the design doc stops describing components this repository does not have.

- keep a changelog, one bullet per commit, so the history reads without git.
- add the `LICENSE` the README and `package.json` already claimed, and hold the three places together with a test.
