---
title: "Front matter, or stop the build"
slug: "front-matter-or-stop-the-build"
summary: "A parser small enough to read: four shapes of front matter, and the thirteen lines that stop a build rather than render a page without them."
published: "2026-12-05"
featured: "false"
tags: [nodejs, markdown, content]
reading_time: "5"
table_of_contents: "true"
---

## Overview

Every page of this site is a markdown file that opens with the same small block: two `---` fences, and
between them a handful of `key: value` lines. The build reads that block before it reads a word of the
page, because the title, the summary, the tags, the date and the reading time are what the page is listed,
linked and searched by.

The obvious way to read a block like that is a YAML library. This site does not. `src/frontmatter.js` is
about a hundred and fifteen lines with its comments, it reads exactly four shapes, and it refuses
everything else by naming the file and the line. What follows is why, what it refuses, and what a writer
gives up in exchange.

## Four shapes, and nothing else

Front matter here is a flat block of `key: value` lines, and a value has one of four shapes:

- a scalar, quoted or bare: `title: "ClipSpindle"`
- an inline list, one level deep: `tags: [nodejs, ffmpeg, storyboard]`
- a dotted key naming a group: `links.repository: "https://github.com/seven-lynx/clipspindle"`
- a numbered key naming one image and one field of it: `images.1.path: "images/clipspindle-main.webp"`

A key is lowercase words joined by dots, which is one regex at `src/frontmatter.js:21`, and a dotted key
stays the literal string the page wrote. `links.repository` is never guessed into an object, so a group is
two keys that share a prefix rather than a shape the renderer has to discover.

Values stay strings. `featured: "false"` is the word the page wrote rather than the boolean, and the module
says so at `:10-12`: a page is read, not evaluated. `reading_time` is a stated number of minutes the build
may format, and it is not a measurement this parser takes. A number that meant different things in two
places would be worse than a string that means one thing in each.

That is the whole grammar. There is no nesting, no block scalar, no anchor, no merge key, no null, and no
second way to write a list.

## A line it cannot read stops the build

Thirteen lines in that module throw, and every message carries `file:line` of the line that earned it:

- a value that is nothing at all: `:43`
- a quote it never closes `:49`, or a bracket it never closes `:54`
- an empty list `:56`, an empty item inside one `:60`, or a list inside a list `:63`
- a first line that is not `---` `:82`, or no closing `---` after it `:85`
- a blank line inside the block `:92`, or an indented one `:93-97`
- a line with no colon `:99`, a key that is not a key `:101-104`, and the same key twice `:106`

The module's own sentence is the reason: a field silently dropped is a card with a blank where a word
should be, and nobody sees it until a reader does (`:7-8`). A build that stops with
`content/projects/calotype.md:12` costs somebody a minute. A page that renders without its summary costs a
reader the thing the page was for, and costs the person who wrote it nothing they will notice.

Two of those refusals are worth naming, because a permissive reader would accept both. An empty value is
refused, so a writer who means "nothing here" writes `""` and a writer who wrote `summary:` finds out
(`:42-46`). A duplicate key is refused rather than letting the last one win, because the second write is
almost always a merge that went wrong, and a page whose title is not the title it says is a defect nobody
looks for.

## The line a finding names

`parseFrontMatter` returns `{ fields, body, bodyLine }`, and `bodyLine` is the file line the body's first
sentence sits on, counted past the blank lines that `trim()` drops (`:111-114`). That is the difference
between a finding that says `:1`, which is the fence, and one that says `content/projects/calotype.md:12`,
which is a place a person can go.

`readValue` takes `where` and `key` for the same reason (`:41`): a refusal names both the place to go and
the field to look at. So the two hours this file saves are not spent finding out which line of which file
the build was talking about.

## What it costs

Every one of these is a real thing a YAML reader would have given a writer:

- **No block scalars**, so a long summary is one long line rather than a folded paragraph.
- **No anchors or merge keys**, so two pages that share a set of tags spell them out twice.
- **No typing**, so `"8"` is a string and the code that wants a minute count says what it expects.
- **No nesting**, so a group of links is a prefix rather than an object, and the renderer reads the
  prefixes it knows instead of walking a tree it did not design.

The exchange is stated at the top of the module: YAML's next feature is always the one that turns a page
into a program (`:5-6`). Content that is portable to any generator is the property this site is actually
buying, because `docs/plan.md` section 12 keeps the framework decision reachable. Four shapes and a
refusal is the subset every generator already agrees on, and a parser that small is a parser a person can
read in the time it takes to be wrong about one that is bigger.

The other half of the trade is what a page gets in return. `docs/authoring.md` lists the fields and the two
closed sets, `test/content.test.js` holds every page in the tree to them, and a status word or a type word
outside its set stops the build instead of rendering an empty badge. The parser being unforgiving is what
makes that check cheap: there is no second shape to accommodate, so every page is read the same way.

