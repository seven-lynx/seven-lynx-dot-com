# seven-lynx

Software and articles, presented equally well. A dark, static portfolio that makes it obvious
what was built, what a visitor can do with it, and where to go next.

## The tour

- [docs/user-guide.md](docs/user-guide.md) - the user guide: install, build, preview, link check, errors and limits.
- `docs/authoring.md` - adding work: the fields a project or an article carries, the two closed sets,
  the image policy and the checklist. The page to read while writing one.
- `content/site.md` - the identity and the one-line pitch, the two words every page quotes.
- `content/about.md`, `content/contact.md` - the two pages that are the site rather than the work:
  an introduction, and the ways to get in touch. Pages like any other, so the words live in a file
  and never in a template.
- `content/projects/<slug>.md`, `content/articles/<slug>.md` - the work. Front matter, a blank
  line, then the page as markdown. Adding work is adding a file.
- `content/images/` - the pictures a page names with `images.N.path` and describes with
  `images.N.alt`, copied into `dist/images/` by the build.
- `src/flagship/` - the flagship caustic bench arms: the WebGL2 three.js stage (`caustic.js`), the
  2D-canvas baseline (`baseline.js`), the shared spring, director, lifecycle and vendored ashima noise.
- `src/flagship.js` - the server renderer for `/flagship/caustic/` and `/flagship/caustic-2d/`, one
  bench DOM with one arm script each; `src/build.js` bundles both with pinned `esbuild` and `three`.
- `tools/measure-flagship.mjs` - headless-Chrome measurement of bundle bytes, frame cost, reduced
  motion, pause, visibility and network requests for both arms (`--check` gates them).
- `src/` - the build. Node 22 or newer, ESM, one runtime dependency (`marked`) pinned exactly, plus
  two pinned build-time devDependencies (`three`, `esbuild`) for the flagship bundles.
- `src/styles.css` - the one stylesheet: the dark token set, the type and spacing scales,
  the layout, the responsive rules and the motion inside its reduced-motion guard. The build writes it
  to `dist/styles.css` and every page links it through `url()`, so `--base` moves the sheet too.
- `src/query.js` - the shared shell script: the rule that decides which entries of the search index a
  reader's words keep, and the wiring that hides the cards they do not. The build copies it to
  `dist/query.js` and the Articles index is the one page that loads it.
- `src/publish.js` - the three files that tell a crawler what the site is: `dist/sitemap.xml`, the articles
  as `dist/feed.xml` (Atom, newest first), and `dist/robots.txt` naming the sitemap. Built from the pages
  the build already read, and written only when the command is told the origin the site answers at. Every
  route the site serves is a `<loc>`, the two flagship benches included, and
  `test/flagship-reachable.test.js` holds the other half: a page is reachable from a page a reader meets, or
  the suite fails naming it.
- `src/serve.js` - the preview server: `node src/serve.js` serves `dist/` on `127.0.0.1`, mapping `/` and
  `/dir/` to their `index.html` and a miss to the site's own `404.html`. `--root` names the tree, `--port`
  the port (`0` for one the machine picks), and `--base` the path it is served from, so the deployed tree
  previews where it is served. It rebuilds nothing: the tree it serves is the one the build wrote.
- `src/links.js` - the link check: `node src/links.js` resolves every `href`, every `src` and the one
  `data-index` the search is fetched from against the files beside them, and names each link that lands on
  nothing with one of four reasons. `--root` names the tree (`dist`), and `--base` and `--origin` are what
  the build was told, so a page's links are checked at the address it will be served at.
- `.github/workflows/` - the two gates. `test.yml` runs the suite on two platforms and two Node versions,
  and files an issue when `main` goes red; `pages.yml` is the deploy: a push to `main` builds `dist/` with
  both halves of the address and hands it to Pages, so `dist/` stays out of history and the artifact is
  the only copy the host receives.
- `test/` - `node --test`. Every change proves itself with a file here; checks that read a local
  design document skip with a reason when it is not in the checkout.
- `CHANGELOG.md` - the fold of the commit log: one bullet per commit, under the heading its type
  names. `.githooks/pre-commit` refuses a commit that stages no new one, and `npm run hooks` arms
  that gate in a clone.
- `.rundown/` - this clone's step record. Local only, never committed.

## Build it

```powershell
node src/build.js      # content/ -> dist/
node src/build.js --base /seven-lynx-dot-com/ --origin https://seven-lynx.github.io   # the deployed tree
npm test               # the suite
node src/links.js      # every internal link in dist/ resolves
node src/serve.js      # preview dist/ on a local port, at the base the build wrote
node tools/measure-flagship.mjs --check   # flagship bundle/frame and lifecycle gate (needs Chrome)
```

`node src/serve.js` reads the base from `dist/.base`, the line the build writes, so a tree built with
`--base /seven-lynx-dot-com/` previews at `http://127.0.0.1:8000/seven-lynx-dot-com/` and its
stylesheet and script are served instead of answering 404. The startup line prints that address, and `/` -
the one a person types first - answers 302 to it rather than the site's 404. `--base` still overrides, and
a value that disagrees with the tree, `/` included, is refused by name rather than served.

`node src/build.js` writes `dist/index.html`, `dist/work/index.html`, and `dist/work/<slug>/index.html`
for every page in `content/projects/`, then `dist/articles/index.html` and
`dist/articles/<slug>/index.html` for every page in `content/articles/`, then `dist/about/index.html` and
`dist/contact/index.html` from the two content files that are the site rather than the work, then
`dist/404.html`, then `dist/search-index.json` - one entry per article, carrying its title, its summary,
its tags, its body's words as lowercase unique tokens, and the link the card beside it prints - writes
`dist/styles.css` from `src/styles.css`, writes `dist/query.js` from `src/query.js`, copies
`content/images/` to
`dist/images/`, prints each file it wrote with the count,
and stops on a page it cannot print or a file it needs and cannot find with the path to fix. The home
page is the identity as its `h1`, the pitch, the two actions, the strip of the
one to three projects that say `featured: "true"`, the articles the page selects, the About preview -
that page's own summary and one link to it - and one next step. The Work index is a listing:
the navigation's word as its `h1`, then every project as a card and no filters, which are
`03-discovery`'s. A project page prints the words its file wrote, its pictures as figures carrying the
descriptions the file gives them, and the links it offers. The Articles index is the same
word for that route, then every article, featured first and then the newest - and above them the one
search field, the tag filter the articles' own tags become, the count the script rewrites and the sentence
a reader with no match meets, all of it wired by `dist/query.js` to `dist/search-index.json` so a match
hides the cards it did not keep and ranks the matches by field weight with the title first; a browser
that never runs the script keeps the whole list and never
sees the controls. The Work index is six cards and carries no control at all. An article page prints its date, its reading time, its tags and its body, and a
article whose file says `table_of_contents: "true"` adds a contents list whose entries land on the
headings they name - `marked` emits no `id`, so the renderer adds one to the headings of every page -
and an article whose file names a `series` prints the parts of that series above the contents list, one
link each built by `url()`, with the part a reader is on printed as text rather than as a second
`aria-current` the header navigation has already spent.
The About page is its file's title, summary and prose; the Contact page turns its `links.*` into the
actions a reader can take, `mailto:` included, which `url()` leaves alone because it is not this site's
link, and refuses a page with no way to reach anyone. `dist/404.html` is the page a host serves on a
miss: one heading, one line, and the two actions the hero already offers, every link under the base
because a miss answers at whatever depth was typed. Every page carries the shell - a skip link before the
header, the site's name and
the four links in a header, a main, and a footer holding the identity and the pitch - and the navigation
marks the route a reader is on, or the section a page belongs to, so where you are is announced rather than
only coloured. Every link in
it is built by `url()`, the stylesheet's included, so `node src/build.js --base /seven-lynx-dot-com/`
writes the same tree with
every link under that path: a GitHub project page is served from there until a `CNAME` names a domain,
and the default `/` is what a preview of `dist/` wants. That command told half an address; `--origin`
is the other half, and with it the build also writes `dist/sitemap.xml`, `dist/feed.xml` and
`dist/robots.txt` from `src/publish.js` - every route with its absolute address, the articles as Atom
newest first, and the sitemap named where a crawler looks. Without an origin it writes none of the three
and prints the line naming the flag, because a `<loc>` of a path is a file a crawler cannot use; every
page's head carries the same decision, stating its canonical and `og:` address only when there is a host
to state. A flag the command does not have is refused
with one line rather than ignored. `node src/serve.js` previews that tree on `127.0.0.1` before a push -
`--root` the tree, `--port` the port (`0` for one the machine picks), `--base` the path it is served from,
so `--base /seven-lynx-dot-com/` previews the deployed tree where it answers; it serves the tree the build
wrote and rebuilds nothing. The push itself is `.github/workflows/pages.yml`, and it runs that same line -
`npm ci`, then the build with `--base /seven-lynx-dot-com/ --origin https://seven-lynx.github.io`, then
`dist/` uploaded as the Pages artifact and deployed - so the address this paragraph types is the address
the workflow types. That push happened on 2026-12-05 at `b1da067`: run 47534086619 built and deployed in
22 seconds, and the address answers - `/work/`, `/articles/`, `sitemap.xml`, `feed.xml` and `robots.txt`
all reading 200 and a miss reading 404, which is `--origin` doing its work in the deploy as well as the
preview. `node src/links.js` checks that tree: every `href`, every `src` and the one `data-index`
the search is fetched from, resolved against the files beside them, with `--base` and `--origin` handed the
same two values the build was told - so a link written for the root, a page the build did not write and a
fragment that names no heading are caught before the host serves them, one line each, one of four reasons,
and an exit code. `npm test` is `node --test`, and it is green from the first commit.

## The record

The steps are local. `node rundown.mjs brief` prints the one step to do
now, its `Verify:` command, and the skills its words route to. `node rundown.mjs done <id>
--verify` runs that command, records the event, and lands the diff as one commit.

`.rundown/` holds that record and is excluded from git, so a clone starts with a clean tree and
an empty log. `node rundown.mjs doctor` checks the record; `node rundown.mjs guard` proves that
neither the record nor the guidance can be committed.

## Licence

MIT - the full text is in `LICENSE`.
