---
title: "A build that fails before it writes"
slug: "a-build-that-fails-before-it-writes"
summary: "Render every page before writing one, refuse with the file that stopped you, and build every link in one place."
published: "2026-12-05"
featured: "true"
tags: [build, nodejs, static-site]
reading_time: "5"
table_of_contents: "true"
---

## Overview

A static site has one dangerous moment: the seconds between the first file written and the last. A
build that dies inside them leaves half a site in `dist/`, and nothing in the output says which half.
The page a reader meets and the page this repository holds then disagree, and the disagreement looks
like a content problem rather than a build one.

This build is written against that moment, and it has three rules: render every page before writing any
of them, refuse by naming the file that stopped it in the vocabulary of the content format rather than
the shape of a stack trace, and build every internal link through one helper, so that moving the site
is one value instead of a search and replace.

All of it is `src/build.js`, under four hundred lines, and its one dependency is `marked`, which the
renderer below it needs anyway.

## Render everything, then write

`buildSite` reads the tree into pages first: `content/site.md`, `content/about.md` and
`content/contact.md`, then every file in `content/projects/` and every file in `content/articles/`, in
the order the directory lists them. It renders them all into one array of `{ out, text }` pairs and
opens the first file for writing only after the last page has been rendered. A template that throws on
the sixth project page therefore costs nothing on disk: `dist/` is whatever the last successful build
left, and the exit code is the whole of the difference.

That array is also why the indexes cannot disagree with the pages. The Work index, the Articles index and
`search-index.json` are rendered from the same parsed pages the pages themselves came from - one
reading of the tree, not four. An article that appears in the index and not in the listing is not a fault
this build can produce, which is the reason the JSON is built from the pages in hand rather than from a
second read of the directory.

The trade is real and worth stating: the build holds every page's text in memory at once. At this size
that is nothing; at sixteen thousand pages it is a different program, and a generator that claims
otherwise is selling something.

## Refuse with the file, not the stack

Every refusal this build can meet is a sentence about the tree. The pattern is the path and the
consequence, and the consequence is about the reader:

- `content/articles/: is not there, and the build writes the pages live under it`
- `content/about.md: is not there, and the navigation links its route on every page`
- `src/styles.css: is not there, and every page links it`

None of these is `ENOENT: no such file or directory`. That message is about a filesystem; these are
about a site: what is missing, what the site would have done with it, and therefore what to add.

The rule that makes it possible is that every path a message quotes is one the build already knows -
the directory it was about to list, the file it was about to read. Nothing is reconstructed from a
failure, so nothing in the message is a guess, and the line stays usable in the one place it matters: a
build log from CI, read by someone who did not run the command.

A missing picture is treated differently, on purpose. `content/images/` is copied after the pages are
written, because the pages are the refusal this build is answerable for while a picture is the one
fault a reader can see for themselves. The copy still names every file it wrote.

## One helper builds every link

Every `href` on this site comes from `url(path, base)` in `src/render.js`, and nothing else in the tree
joins a base to a path. At the root `url('/articles/')` is `/articles/`; with a base it is
`/seven-lynx-dot-com/articles/`. That one call is the whole of the difference between two builds: the
site at a domain, and the same site served from a path.

The base is a flag, and the command refuses a flag it does not take rather than ignoring it. A
misspelled `--bsae` writes links to nowhere and exits zero; a refusal writes one line and exits one.

A fragment is not one of these links. `#overview` lives on the page it came from and no base moves it,
so an article's contents list is plain anchors while every route in the page's shell is built.

`--origin` is the other half of an address: the base is the path, the origin is the scheme and the
host, and the sitemap, the feed and `robots.txt` are written only when both halves are there. A sitemap
full of paths is a file the crawler it exists for cannot use, so the build would rather write none of
the three and print the name of the flag that writes them.

## What it costs

Two costs, neither hidden.

There is no incremental build. Changing one word rebuilds every page, because the guarantee is that
everything rendered came from one reading of the tree, and a cache is exactly the part that makes a
build disagree with itself. At this size the rebuild is a second. The moment it stops being a second,
the answer is a smaller site or a different tool, not an invalidation rule.

There is no pipeline either: no minifier, no image transformation, no second content format. A picture
is copied rather than resized, and a page is served as it was written. Each of those would be a
dependency, and a dependency is a decision recorded in the plan rather than an install. The stylesheet
and the script are copied out of `src/` for the same reason - the file a reader downloads is the file
this repository holds, so what the tests prove and what the browser runs are the same bytes.

A build is worth trusting when its worst failure is a sentence and its output is either the whole site
or none of it.
