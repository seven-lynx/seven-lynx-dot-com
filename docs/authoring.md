# Adding work

A project is a file in `content/projects/`, an article is a file in `content/articles/`, and the build
reads both. This is the page to read while writing one, and the reference a field is checked against,
so a page cannot render with a blank in it.

Front matter is a flat `key: value` block between two `---` fences, with exactly three shapes
beyond a scalar: an inline list (`tags: [a, b]`), a dotted key naming a group (`links.repository`),
and a numbered key naming one image and one field of it (`images.1.path`). A line the parser cannot
read stops the build with `file:line`.

## A project

```yaml
---
title: "ClipSpindle"
slug: "clipspindle"
summary: "One sentence saying what it is and who it is for."
status: "in-development"
type: "application"
featured: "false"
tags: [automation, media]
links.repository: "https://github.com/seven-lynx/clipspindle"
images.1.path: "images/clipspindle-main.webp"
images.1.alt: "The job list, with one clip being cut."
---
```

| Field | What it is |
|---|---|
| `title` | the name the card and the page's `h1` print |
| `slug` | the route, `/work/<slug>/`, and it matches the file's name |
| `summary` | one sentence, printed on the card and in the page's `description` |
| `published` | the day the page was written, as `YYYY-MM-DD` |
| `updated` | optional, the day the summary or the body was changed after that; add it on the edit that earns it, and leave it out of a page written once |
| `status` | one of the four words below |
| `type` | one of the four words below |
| `featured` | `"true"` puts the page in the home page's strip; any other value leaves it out |
| `tags` | lowercase words, dashes for spaces; they decide the related block as well as the filter |
| `links.demo`, `links.repository`, `links.documentation`, `links.download` | optional, printed as actions in that order; a page with none prints no block |
| `version` | optional, the release these notes describe, printed in the quick-facts strip |
| `stack` | optional inline list of the main tools, printed in the quick-facts strip |
| `platforms` | optional inline list of operating systems, printed in the quick-facts strip |
| `accent` | optional ink for the project's rule and masthead: vermilion, pine, cobalt, plum, ochre, teal, moss or brick |
| `images.N.path` | optional, and a path from the site root - `images/preview.webp`, never a path beside the file |
| `images.N.alt` | required beside every path: the description a screen reader reads |

### The two closed sets

`status` is `released`, `in-development`, `experimental` or `archived`, and a fifth word stops the
build. The four are not synonyms: `released` says a published, non-prerelease release exists, so a
version tagged as a prerelease is `in-development`; `experimental` is work that exists to find out
whether an idea works; `archived` is work kept and read rather than maintained. A card and its page
print the word the file carries, so a label cannot drift from the page it summarises.

`type` is `application`, `library`, `cli` or `experiment`, and a fifth word stops the build the same
way. It is printed beside the status on a card and on the page, so the kind of thing a project is is
a word rather than only the colour of its preview.

### The body

Open on `## Overview`, `## Status`, `## What it does` and `## How to try it`; `## Design and
implementation` and `## What I learned` follow where the work has something to say. The contents
list and the related block are derived from whichever of them are there and from `tags`, so a
section is written once.

## An article

```yaml
---
title: "Article title"
slug: "article-title"
summary: "What the reader will learn."
published: "2026-12-05"
featured: "false"
tags: [tutorial, tooling]
reading_time: "8"
table_of_contents: "true"
---
```

| Field | What it is |
|---|---|
| `title`, `slug`, `summary` | as on a project |
| `published` | the day it went up, as `YYYY-MM-DD`, the one format a comparison sorts |
| `updated` | optional, the day it was revised, printed beside the first date when it is there |
| `featured` | `"true"` sorts it first on the Articles index and in the home page's selection |
| `tags` | as on a project |
| `reading_time` | measured, not written by hand: the build counts the body at 238 words a minute, leaves listings, pictures and players out, and stamps the number in the same edit, so a page that grows carries the minutes the new text earns |
| `table_of_contents` | `"true"` prints the contents list, and is refused on an article with fewer than two `##` sections, because a list of one entry is not a list |
| `series` | optional: the `slug` of the page the set starts at, so two articles print as one tree |
| `series.part` | required beside every `series`: the page's place in the order, a whole number from `1` |

An article opens on `## Overview` and carries at least two more `##` headings. A tag is one lowercase
word with dashes for spaces.

### An article in parts

A set of pages can be one article, and then every page of it prints the tree at its top:

```yaml
---
title: "HoundMind: proving it works"
slug: "houndmind-proving-it-works"
summary: "What the ladder proves, and what only the dog can."
published: "2026-12-05"
featured: "false"
tags: [houndmind, pidog]
reading_time: "8"
table_of_contents: "true"
series: "a-complete-guide-to-houndmind"
series.part: "3"
---
```

`series` is the `slug` of the page the set starts at, and that page carries its own slug there, so the
tree has a root without a second field naming it. `series.part` is the page's place in the order: a
whole number from `1`, no gap and no duplicate, at least two pages in the set. An article carrying neither
line belongs to no series and prints no tree - which is the right shape for one page that is one page.

The block is built by the renderer, not by the file: a body cannot link another page, because every
internal `href` is built by `url()` so it survives `--base`. That is why there is no field for a
hand-written "next" link, and why a series is two lines of front matter rather than eight links.

### Article body

Project pages carry the dossier contract in `docs/project-pages.md`: the section order, the `version`, `stack` and `platforms` fields, `images.1` as the hero, the media sizes and captions, and the no-media fallback.

The body under the front matter is markdown through `marked`, and may carry, in addition to prose:

- code blocks - fenced with an optional language name - and inline code; a fenced block contributes
  no words to the search index
- images and diagrams as markdown images with non-empty alt text, their `src` naming a file under
  `content/images/` and built through `url()`; the image policy above applies (`webp`, `avif`, `png`,
  `jpeg`, `jpg`; 400 KiB, 409600 bytes)
- a `<video controls>` element whose `src` names a file under `content/video/`, with a poster and alt
  text; `mp4` and `webm` at the same 400 KiB ceiling, and an externally hosted video is a link, not
  an embed
- tables, lists, blockquotes and callouts - a callout is a blockquote whose first line is bold
- external links only in the body

## Pictures

`content/images/` is the one directory the build copies, into `dist/images/`, so
`images.1.path: "images/one.webp"` names `content/images/one.webp`. What the policy allows:

- `webp`, `avif`, `png`, `jpeg` and `jpg`, and no other extension
- 400 KiB (409600 bytes) a file

A picture of another format, or one over the ceiling, stops the build naming the file and the
number, rather than shipping bytes nobody measures. Size it for the width it is displayed at: a
2400-pixel screenshot shown at 640 is bytes a reader pays for and never sees.

`content/video/` is the one directory video is read from: a `<video controls>` element's `src` names a
file there, with a poster and alt text. `mp4` and `webm` are the allowed formats, at the same 400 KiB
(409600 bytes) ceiling. An externally hosted video is a link in the body, not an embed.

## Before it lands

- Is the title specific?
- Does the opening explain what the reader will get?
- Are the prerequisites clear?
- Are screenshots and diagrams described?
- Are links and instructions still current?
- Is the status or the updated date accurate, rather than the one it shipped with?
