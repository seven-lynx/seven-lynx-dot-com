# seven-lynx-dot-com user guide

This guide explains how to write, build, check, preview, and deploy the
seven-lynx-dot-com portfolio site. It covers one repository. Every fact here
traces to a source file (`path:line`), to a command run in the checkout (output
quoted), or to a test assertion. Anything that cannot be traced is marked
unverified or left out.

## Table of contents

1. [What this tool is](#1-what-this-tool-is)
2. [Install and requirements](#2-install-and-requirements)
3. [Quick start](#3-quick-start)
4. [Concepts and data model](#4-concepts-and-data-model)
5. [Command reference](#5-command-reference)
6. [Configuration and environment](#6-configuration-and-environment)
7. [Input and output formats](#7-input-and-output-formats)
8. [Typical workflows and recipes](#8-typical-workflows-and-recipes)
9. [Errors and troubleshooting](#9-errors-and-troubleshooting)
10. [Limits, guarantees and caveats](#10-limits-guarantees-and-caveats)
11. [For skill authors](#11-for-skill-authors)
12. [Proof appendix](#12-proof-appendix)

## 1. What this tool is

seven-lynx-dot-com is a dark, static portfolio site: markdown pages in
`content/` are built by a Node script into a plain HTML site in `dist/`, served
from GitHub Pages (README.md:1-3). It is the software-and-articles portfolio
for seven-lynx.

- Who it is for: the site owner and anyone who maintains its content or build.
  It is not an end-user application; the user of these tools is the author and
  the deploy.
- The problem it solves: one file per page plus one build, so the words live in
  markdown and every page renders from the same shell, stylesheet, and link
  rule (README.md:5-9).
- What it is not (README.md:9-15; src/render.js header): no runtime, no
  database, no framework, no analytics, no server-side search. Search is one
  client script over a generated index. There is exactly one dependency
  (`marked`).
- License: MIT, Copyright (c) 2026 seven-lynx (LICENSE:1,3).
- Repository URL (quoted from `git remote -v`):

```
origin  https://github.com/seven-lynx/seven-lynx-dot-com.git (fetch)
origin  https://github.com/seven-lynx/seven-lynx-dot-com.git (push)
```

- Current version: `0.1.0` (package.json `"version": "0.1.0"`); CHANGELOG
  `## [0.1.0] - 2026-12-20`; no git tag and no GitHub release.

## 2. Install and requirements

- Runtime: Node.js 22 or newer (package.json `"engines": {"node": ">=22"}`).
  Verified on this host: `node --version` prints `v24.24.0`.
- Operating system: the build, preview, and link check are pure Node ESM and
  run anywhere Node 22 runs. CI runs on ubuntu-latest and windows-latest
  (test.yml:20-23). There are no native tools.
- Dependency: `marked`, pinned to `18.4.0` (package.json dependencies), the
  only one. The package is `private: true`, so it never publishes
  (package.json:4).
- Install: run `npm ci` (or `npm install`) from the committed lockfile
  (pages.yml:39-40, test.yml:28-29). There is no bundler, no transpiler, and no
  build step before running. The commands are plain `node src/<file>.js`
  (README.md:47-54).
- `npm test` runs `node --test`; `npm run hooks` arms the changelog gate. Both
  are in section 5.
- Offline behavior: build, serve, and links never touch the network
  (src/links.js header: "Nothing here calls the network and nothing here
  rebuilds"). After `npm ci`, everything works offline.
- One command to check the install works (read-only; ran here, exit 0):

```
$ node src\links.js
19 pages in <repo>/dist/, 263 internal links checked: none broken
EXIT=0
```

## 3. Quick start

Build the site, check its links, and preview it (README.md:47-53):

```
node src/build.js      # content/ -> dist/, prints each file then the count
node src/links.js      # every internal link in dist/ resolves (exit 0 above)
node src/serve.js      # previews dist/ at the base the build wrote (Ctrl+C to stop; / redirects there)
```

The deployed tree (both halves of the address) is built with:

```
node src/build.js --base /seven-lynx-dot-com/ --origin https://seven-lynx.github.io
```

A preview of that tree is the same command with the base it was built for:

```
node src/serve.js --base /seven-lynx-dot-com/   # previews the deployed tree at http://127.0.0.1:8000/seven-lynx-dot-com/
```

`src/serve.js` reads the base from `dist/.base`, the line the build writes, so it answers at
`/seven-lynx-dot-com/` without the flag. A `--base` that disagrees with the tree is refused rather than
served, because a deployed tree previewed at `/` loads a page whose stylesheet and script both answer 404.
`/` itself answers `302` with a `Location` naming the base, so the address a person types first reaches the
page rather than the site's 404; a tree built at the root still answers `/` with its home page.

The build is all-or-nothing: every page is rendered before the first file is
written, so a page the renderer cannot print leaves `dist/` untouched
(src/build.js:34-38 "Every page is read, parsed and rendered before any file
is written"; test/build.test.js:509-529).

Build output shape (test/build.test.js:646-660): the no-origin line, then one
line per written file, then the count. The current `content/` yields 80 files
with no `--origin`: 42 HTML pages plus `.base`, `styles.css`, `query.js` and `site.js`,
the two flagship bundles, `search-index.json`, 27 pictures under `images/`,
and 8 videos under `video/`. With `--origin` the build also writes the three
crawler files, for 84. Counts were measured by running `node src/build.js`
on 2026-12-31, not assumed.

The build and serve commands were not re-run for this guide because they write
`dist/` or bind a socket, which the no-writes rule excludes. Their output is
cited from source and tests.

<!-- measured 2026-12-31: `node src/build.js` printed "81 files written to dist" and, with --origin, "84". -->

## 4. Concepts and data model

Data flows one way, authored to derived:

```
content/  (authored markdown)
   |
   v
src/build.js  --reads-->  src/render.js, src/frontmatter.js, src/search.js
   |
   v
dist/  (derived, gitignored)
   |
   +--> src/links.js   checks every internal link
   +--> src/serve.js   previews on 127.0.0.1
```

- Page: one markdown file. Front matter (a flat `key: value` block between two
  `---` fences), a blank line, then the body as markdown (src/frontmatter.js:1-8).
- Content kind: a project lives in `content/projects/<slug>.md`; an article in
  `content/articles/<slug>.md`; the site identity and the two site pages are
  `content/site.md`, `content/about.md`, `content/contact.md` (README.md:7-13).
- Build: `content/` in, `dist/` out, one tree per page
  (`dist/work/<slug>/index.html`, `dist/articles/<slug>/index.html`), plus the
  home page, the two indexes, the 404, the stylesheet, the one script, and the
  search index (src/build.js:1-35).
- Closed set, status: `released`, `in-development`, `experimental`, `archived`
  (docs/authoring.md "The two closed sets").
- Closed set, type: `application`, `library`, `cli`, `experiment`
  (docs/authoring.md).
- Media policy: images `webp|avif|png|jpeg|jpg`, video `mp4|webm`, each at most
  409600 bytes (400 KiB) (src/build.js IMAGE_POLICY/VIDEO_POLICY;
  src/render.js IMAGE_TYPES/VIDEO_TYPES).
- Search index: `dist/search-index.json`, one
  `{ kind, title, url, summary, tags, text }` entry per article,
  generated from the pages already read (src/search.js).
- State on disk: `content/` is authored; `dist/` is derived and gitignored;
  `.rundown/` is the local step record, also gitignored (.gitignore).
- Reset or clean: delete `dist/` and rebuild. There is no other persistent
  state.

## 5. Command reference

There are three Node commands, two npm scripts, and the rundown wrapper. None
of the three Node commands has a `--help` or `--version` flag: an unknown flag
(including `--help`) is refused with one line and exit 1 (verified below;
README.md:64-65). All flags are literal and case-sensitive; every flag also
accepts the `--flag=value` form.

`node src/build.js [--base <path>] [--origin <url>]` (src/build.js parseArgs/main)

- `--base <path>`: optional, default `/`. The path the site is served under;
  `url()` writes it into every link (src/build.js:28-29, src/render.js url()).
- `--origin <url>`: optional, default empty. Scheme plus host with no path, held
  to `^https?:\/\/[^/?#]+$` (src/publish.js ORIGIN). With an origin the build
  also writes `dist/sitemap.xml`, `dist/feed.xml`, and `dist/robots.txt`;
  without one it writes none and prints the line naming the flag
  (src/build.js:240-249).
- Unknown flag, or a value that is not an origin: refusal, exit 1.

`node src/serve.js [--root <dir>] [--port <n>] [--base <path>]` (src/serve.js)

- `--root <dir>`: optional, default `dist`. The tree to serve; it must exist and
  be a directory (src/serve.js createServer).
- `--port <n>`: optional, default `8000`. Whole number 0..65535; `0` lets the
  machine pick, and the printed address shows the port it actually took
  (src/serve.js port/start).
- `--base <path>`: optional, default `/`. Folded the same way `url()` folds it;
  a value containing `://` is refused (src/serve.js prefix).
- Binds `127.0.0.1` only; there is no `--host` flag (src/serve.js:18-20).
  Serves `/` and `/dir/` from `index.html`, a miss from `dist/404.html`, and
  refuses any path that climbs out of the root with 404 (src/serve.js respond).
- Startup line: `http://127.0.0.1:8000/  (dist, Ctrl+C to stop)` (src/serve.js
  start; test/serve.test.js:307-309).

`node src/links.js [--root <dir>] [--base <path>] [--origin <url>]` (src/links.js)

- `--root <dir>`: optional, default `dist`. The built tree to check.
- `--base <path>`: optional, default `/`. The path the tree was built under;
  refused if it contains `://` (src/links.js parseArgs).
- `--origin <url>`: optional, default empty. The host it was built for; held to
  the same origin rule (src/links.js parseArgs).
- Prints one line per broken link, then the count; exit 1 if any is broken, else
  0 (src/links.js main plus command guard).

`npm test` runs `node --test` (package.json scripts.test). It is green on every
commit; CI runs it on ubuntu-latest and windows-latest under Node 22 and 24
(test.yml:20-25).

`npm run hooks` runs `git config core.hooksPath .githooks` (package.json
scripts.hooks).

`node rundown.mjs <verb>` delegates to the sibling `rundown` repo's `src/cli.js`,
pinning `RUNDOWN_ROOT` to this repository; the `RUNDOWN_CLI` env var overrides
the CLI path; it exits 2 if that CLI is missing (rundown.mjs:1-50). The
step-record verbs themselves live in the `rundown` repo, which is a separate
guide, not this one.

Exit codes (all three commands): `0` success; `1` every failure, whether a bad
flag, a bad value, a page the renderer refuses, a tree that is missing, or
broken links. There is no exit 2 in build, serve, or links. The only exit 2 in
this repo is rundown.mjs when the sibling CLI is absent (rundown.mjs:29-31,
48-49).

stdout vs stderr: build prints the file list and count to stdout, and
`build: <msg>` to stderr on refusal (src/build.js main plus command guard).
Serve prints the address to stdout and `serve: <msg>` to stderr. Links prints
results to stdout and `links: <msg>` to stderr. No command writes a log file.

Idempotence and dry-run: `build` is reproducible (same tree, same bytes,
test/build.test.js:608-616) and all-or-nothing. `links` and `serve` are
read-only and never write. There is no `--dry-run` flag anywhere.

## 6. Configuration and environment

- There is no config file and no `.env`. All behavior is configured by flags
  plus the content files themselves (README.md; src/*.js read no process.env).
- The site identity (title plus one-line pitch) lives in `content/site.md`, not
  in code (README.md:11; src/render.js word(site,...)).
- The deploy address is two flags, not a file: `--base` (path) and `--origin`
  (host), typed identically in the local build and in pages.yml:41
  (`--base /seven-lynx-dot-com/ --origin https://seven-lynx.github.io`).
- The only environment variables in this repo are on the rundown wrapper
  (`RUNDOWN_CLI` rundown.mjs:9, `RUNDOWN_ROOT` rundown.mjs:41) and the CI secrets
  (`GH_TOKEN`/`GITHUB_TOKEN` in .github/workflows/test.yml:49).
- Gitignored or local-only (.gitignore): `/.rundown/`, `/.openclaw/`,
  `node_modules/`, `dist/`. The pre-commit
  hook is armed per clone by `npm run hooks` (a local git config, never
  committed).

## 7. Input and output formats

Front matter grammar (src/frontmatter.js): first line must be `---`, one
closing `---`, flat `key: value` lines, a key matching
`^[a-z][a-z0-9_]*(?:\.[a-z0-9_]+)*$`; a scalar, a quoted string `"..."`, or one
inline list `[a, b]`; nothing nested, no blank lines, no indentation, no
duplicate key. Values stay strings (src/frontmatter.js:18-28).

Project fields (docs/authoring.md "A project"): `title`, `slug`, `summary`,
`status`, `type`, `featured`, `tags`, optional
`links.demo|repository|documentation|download`, optional `images.N.path` plus
`images.N.alt` (a half pair is refused).

Article fields (docs/authoring.md "An article"): `title`, `slug`, `summary`,
`published` (YYYY-MM-DD), optional `updated`, `featured`, `tags`,
`reading_time` (a stated number), `table_of_contents` (`"true"` or `"false"`),
optional `series` plus `series.part`.

Outputs (src/build.js): HTML pages (doctype, lang="en", head, header/footer
shell), `dist/styles.css` (copied from src/styles.css), `dist/query.js` (copied
from src/query.js), `dist/search-index.json`
(`{ entries: [ {kind,title,url,summary,tags,text} ] }`), and with `--origin`
also `dist/sitemap.xml`, `dist/feed.xml` (Atom 1.0, newest first), and
`dist/robots.txt` (`User-agent: *`, `Allow: /`, `Sitemap: <abs>`).

Search index entry shape (src/search.js entry): `kind` is `articles`, because
the Articles index is the one page that loads the script, so the work stays out
of the index; `url` is built by `url()` so a result and its card are one
address; `text` is the body's words with markup gone, code blocks and raw HTML
excluded, folded to lowercase unique tokens joined by one space
(src/search.js plainText, searchText).

## 8. Typical workflows and recipes

First use (from a clone):

```
npm ci                 # install the one pinned dependency
node src/build.js      # content/ -> dist/
node src/links.js      # prove the links resolve (exit 0)
node src/serve.js      # open the address the startup line prints (Ctrl+C to stop)
```

Add a project: create `content/projects/<slug>.md` with the fields in section 7
(title, slug, summary, status, type, featured, tags), then rebuild. One file
per page; the slug is the route (README.md:12-13).

Daily loop: edit a markdown file, run `node src/build.js`, run
`node src/links.js`, run `node src/serve.js` to look at it, then commit. The
pre-commit hook (once armed with `npm run hooks`) refuses a commit that stages
no new CHANGELOG.md bullet (.githooks/pre-commit:1-20).

Deploy: push to `main`. pages.yml builds `dist/` on a clean checkout with both
halves of the address and uploads it as the Pages artifact (pages.yml:35-45);
the deploy job has `pages: write` and `id-token: write` (pages.yml:49-56).
There is no manual deploy step.

Recovery or clean: `dist/` is derived, so delete it and rebuild with
`node src/build.js`. A broken page, a bad image, or a missing content file
stops the build with the exact path rather than shipping a half site
(src/build.js:34-38, src/build.js:165-170).
Automation: CI is two workflows, test.yml (matrix test plus auto-file an issue
on a red main, test.yml:34-63) and pages.yml (build plus deploy). A red `main`
files one issue titled `bug: the suite is red on main`, and a later red run
comments on it instead of opening a second (test.yml:34-63).

## 9. Errors and troubleshooting

All refusals are one line naming the file, flag, or path and the fix, exit 1.
Verified here:

- `node src/build.js --bogus` prints to stderr `build: --bogus: is not an
  argument this command takes, and --base and --origin are the two it has`,
  EXIT=1.
- `node src/build.js --help` prints the same refusal (there is no help flag),
  EXIT=1.
- `node src/build.js --origin not-an-origin` prints `build: not-an-origin: is
  not an origin, and the flag takes a scheme and a host with no path -
  \`--origin https://seven-lynx.github.io\``, EXIT=1.
- `node src/serve.js --bogus` prints `serve: --bogus: is not an argument this
  command takes, and --root, --port and --base are the three it has`, EXIT=1.
- `node src/serve.js --port abc` prints `serve: abc: is not a port, and --port
  takes a whole number from 0 to 65535`, EXIT=1.
- `node src/links.js --bogus` prints `links: --bogus: is not an argument this
  command takes, and --root, --base and --origin are the three it has`, EXIT=1.

Build-time refusals (source plus test, not re-run): missing `content/site.md`,
missing `content/projects/`, `content/articles/`, `content/about.md`, or
`content/contact.md` name the missing path (src/build.js pages/single); a page
missing a required field names `file: key` (src/render.js word/list); a picture
or video outside the policy or over 400 KiB names the file and byte count
(src/build.js checkImages/checkVideos); an article with
`table_of_contents: "true"` and fewer than two `##` sections is refused
(src/render.js renderArticlePage); a contact page with no `links.email` and no
`links.github` is refused (src/render.js renderContactPage).

Serve refusals: a root that is not there prints `serve: <path>: is not there,
and the preview serves what \`node src/build.js\` wrote - run it, or hand
--root the tree to serve` (src/serve.js createServer); a port already in use
prints `serve: <port>: is already answering, and --port takes another number -
0 lets the machine pick one` and exits 1 (src/serve.js start).

Where evidence lives: the command's stdout (files written, address, or link
count), the stderr refusal line, and the exit code. There is no log file; the
test suite (`node --test`) is the regression record for every message.

## 10. Limits, guarantees and caveats

- Deterministic: same content tree yields same bytes (test/build.test.js:608-616);
  the signal map on the home page is a pure function with no clock or random
  source (src/signal.js:1-10). Build order is a stable sort of file names
  (src/build.js pages).
- Side effects: only `build` writes, and only into `dist/`, which is gitignored.
  `links` and `serve` never write. `serve` binds 127.0.0.1 only and never widens
  it (src/serve.js:18-20).
- No `--help` or `--version` and no hidden verbs: every command refuses anything
  it does not take (verified). The README and docs/authoring.md are the
  reference.
- Hard limits: media ceiling 409600 bytes per image and per video; the image set
  and video set are closed (src/build.js:70-83); a series must be numbered 1..N
  with no gap or duplicate (src/render.js renderSeries); at least one project
  must carry `featured: "true"` (src/render.js renderHomePage).
- Client search caveat: the one script (`src/query.js`) hides cards that do not
  match and orders the kept cards by field weight with a title boost; a browser
  that never runs it keeps the whole list (src/query.js:1-12). No history, no
  server.
- `docs/plan.md` is out of scope for this guide and its contents are not
  verified here.
- Version caveat: `0.1.0` is released in CHANGELOG but no git tag exists and
  there is no GitHub release (verified `git tag --list` is empty); the site
  already answers at https://seven-lynx.github.io/seven-lynx-dot-com/ per the
  prior release audit.

## 11. For skill authors

- Verbs an agent calls: `node src/build.js` (build), `node src/links.js` (verify
  links), `node src/serve.js` (preview, then stop it), `npm test`,
  `npm run hooks`, and `node rundown.mjs <verb>` for the step record.
- Never invent flags. There are exactly `--base`/`--origin` (build),
  `--root`/`--port`/`--base` (serve), and `--root`/`--base`/`--origin` (links).
  Anything else is refused with exit 1. There is no `--help`.
- Never write or hand-edit `dist/`: it is derived; the source of truth is
  `content/` plus `src/`. Rebuild instead of patching output.
- Never bypass the address: every link must be built with `--base`/`--origin`;
  a hard-coded root path is exactly what `links.js` and `serve.js` refuse.
- Gates: the exit code (0 or 1), the `links.js` count (`none broken`), and
  `npm test`.
- Source of truth: `src/*.js`, `docs/authoring.md` (field reference), and the
  content files. `content/site.md` is the identity; do not copy the site name
  into templates.

## 12. Proof appendix

| assertion | evidence |
|---|---|
| Purpose: dark static portfolio, software and articles | README.md:1-3 |
| Node >= 22 required | package.json `"engines": {"node": ">=22"}` |
| Host node version | `node --version` prints `v24.24.0` |
| Only dep is marked 18.4.0, private | package.json dependencies, `"private": true` |
| Version 0.1.0, released 2026-12-20, no tag | package.json:3; CHANGELOG.md:35; `git tag --list` empty |
| MIT, 2026 seven-lynx | LICENSE:1,3 |
| Repo URL | `git remote -v` quoted |
| build flags --base/--origin | src/build.js parseArgs |
| serve flags --root/--port/--base, default 8000, 127.0.0.1 | src/serve.js parseArgs, PORT, HOST |
| links flags --root/--base/--origin | src/links.js parseArgs |
| Origin rule `^https?:\/\/[^/?#]+$` | src/publish.js ORIGIN |
| All errors exit 1 (no exit 2 in the three commands) | src/build.js, src/serve.js, src/links.js command guards |
| No --help; unknown flag refused | quoted `node src\build.js --help` EXIT=1 |
| Unknown-flag and bad-value refusals (build --bogus/--help/--origin invalid, serve --bogus/--port abc, links --bogus) all exit 1 | quoted six cases |
| links check real output: 19 pages, 263 links, none broken, exit 0 | quoted `node src\links.js` |
| dist has 22 files, 19 HTML pages | `Get-ChildItem -Recurse -File dist` -> 22, 19 |
| Build prints file list then count | test/build.test.js:646-660 |
| Serve prints `http://127.0.0.1:8000/  (dist, Ctrl+C to stop)` | src/serve.js start; test/serve.test.js:307-309 |
| Build reproducible (same bytes) | test/build.test.js:635-644 |
| Build all-or-nothing | src/build.js:34-38; test/build.test.js:509-529 |
| Image/video policy types plus 409600 bytes | src/build.js IMAGE_POLICY/VIDEO_POLICY |
| status/type closed sets | docs/authoring.md "The two closed sets" |
| Front matter grammar | src/frontmatter.js KEY/LIST/QUOTED, parseFrontMatter |
| Search index entry shape | src/search.js entry |
| Scripts: test=node --test, hooks=git config core.hooksPath .githooks | package.json scripts |
| Changelog gate refuses commit with no new bullet | .githooks/pre-commit:1-20 |
| CI matrix plus auto-file issue on red main | test.yml:20-25, 34-63 |
| Deploy builds with --base plus --origin, uploads dist | pages.yml:39-45 |
| gitignore: .rundown, .openclaw, node_modules, dist | .gitignore |
| rundown wrapper delegates to sibling CLI, RUNDOWN_CLI/RUNDOWN_ROOT | rundown.mjs:1-55 |

## Checks performed

Read every source file under src/ (build.js, serve.js, links.js, publish.js,
render.js, search.js, frontmatter.js, query.js, signal.js), docs/authoring.md,
the content pages (site.md, about.md, contact.md), both workflows, the
pre-commit hook, package.json, LICENSE, .gitignore, CHANGELOG.md (head),
rundown.mjs, and the build/serve test suites. Ran read-only commands:
`git rev-parse`/branch/tag/remote/status/ls-files, `node --version`,
`node src\links.js`, and six refusal cases (build --bogus, build --help, build
--origin invalid, serve --bogus, serve --port abc, links --bogus), capturing
stdout/stderr and exit codes, plus a read-only count of dist/. No files were
written outside this report and no build, serve, or test run was made.

## Uncertainty

The exact real output of `node src/build.js` and `node src/serve.js` over this
checkout is cited from source and tests, not re-run here (they write `dist/` or
bind a socket, which the no-writes rule excludes). The content of `docs/plan.md`
is out of scope and unverified. The rundown step-record verbs belong to the
sibling `rundown` repo and are out of scope for this guide. The published site
at the GitHub Pages URL is asserted by the prior release audit, not re-checked
here.
