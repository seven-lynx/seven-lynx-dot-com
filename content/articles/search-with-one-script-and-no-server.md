---
title: "Search with one script and no server"
slug: "search-with-one-script-and-no-server"
summary: "Build the index with the site, keep the cards a reader's words match, and ship one small script."
published: "2026-12-05"
featured: "false"
tags: [search, web, progressive-enhancement]
reading_time: "4"
table_of_contents: "true"
---

## Overview

Search on a static site usually arrives as a service: an index somewhere else, a key, a request at page
load, and a script that renders results the page never had. This site does it the other way, and the
whole of the client side is one file of under two hundred lines, copied out beside the stylesheet
rather than bundled into it.

Three decisions make that possible. The index is built during the build, from the pages the build has
already read. A match decides which of the cards the page already printed a reader still sees, instead
of producing a second rendering of them. And reading the list needs no script at all.

## The index is built with the site

`src/search.js` turns the parsed pages into `dist/search-index.json`, one entry per page, of
`{ kind, title, url, summary, tags, text }`. `kind` is `work` or `articles`, `url` is the address the
page's own card links to and is built by the same helper that built that link, and `text` is the body
as words with the markup gone.

That last part is the interesting one. The words come from `marked`'s lexer - the library that renders
the page, at the version this repository pins - and not from a regular expression that strips markdown.
A second reader of one body is a second answer to what the page says, and the one that is wrong shows
up as a result quoting `##` at a reader. A fenced code block and raw HTML contribute nothing, because a
result that quotes a program is a result a reader scrolls past.

Because the index is written by the same build, it cannot lag the content. There is no step to forget
and no job to wait for. A page that fails to build takes the index down with it, which is the correct
failure: a search that offers a page the site does not serve is worse than no search.

## The results are the cards already on the page

The Articles index prints every article before any script runs, and each card carries `data-url`, the
address its own link names. `src/query.js` reads the index, asks which entries survived the words the
reader typed, and sets `hidden` on the cards whose address fell out.

That inverts the usual design, and the inversion is the point. A result cannot say something the page
does not, because a result is the page's own card. The order a match reads in is the order the page
printed - featured first, then the newest - so search cannot become a second listing with a ranking of
its own. And no excerpt is cut out of the body: the card's summary is the one sentence the page stands
behind.

The rule itself is small and takes nothing but its arguments. `findEntries(entries, { q, tag })` keeps
the entries whose tags include the one chosen and whose title, summary, tags and body all contain every
word typed. Every word rather than any: two words are a narrowing, and a search that widened them would
answer with the list the reader started from. `findEntries` reads no clock and touches no document, so
a test proves it the way it proves the modules that build the pages.

## Nothing needs the script to read the list

The controls and the results live behind one attribute. The field, the tag radios, the count and the
sentence for no match all sit inside `[data-search]`, and the sheet hides that element until `wire`
sets `data-ready` on it. A browser that never runs the script therefore keeps the whole list and never
meets a field that does nothing, because no content is inside the hidden element - only controls are.

The rest is ordinary courtesy. The count sits inside `aria-live="polite"`, so a reader who filters is
told what changed instead of being left to count cards. The field has a label and the radios have a
legend, and the tab order is the field and then the group. The empty state is a sentence and one way
back to the whole list rather than a blank region above a list of nothing.

## Where it stops

This design is honest about its ceiling. The index is one file a reader downloads, so its cost grows
with the library, and a thousand articles would be a download nobody wants behind a page that mostly does
not need it. The answer at that size is not a bigger script: it is a build that shards the index by tag
and a page that fetches one shard, or an index service, which is the thing this design exists to avoid.

What it will not do at any size is decide what a page says. The index is a copy of the pages, the cards
are the pages, and the script only chooses among them. Everything that makes a result correct is
written at build time and proved by the test suite, and the file a reader's browser runs is the same
file the repository holds, copied out rather than bundled, so the search a reader uses is the search
the tests ran.
