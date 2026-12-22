# Project pages

A project page is a compact technical dossier, not a README pasted into a dark page. A reader
should be able to understand what the project is, see it working, inspect the engineering, and try
it without leaving the page. This file is the contract the renderer, the stylesheet and the content
under `content/projects/` are held to.

## Page anatomy

```text
WORK / APPLICATION                          (breadcrumb)
[PROJECT NAME]                              display title
One sentence that says what it is.          summary
[status] [type]  #tag #tag #tag
[Repository] [Download] [Documentation]

┌────────────────────────────────────────────────────────────┐
│   HERO SCREENSHOT OR RECORDING POSTER (16:9)               │
└────────────────────────────────────────────────────────────┘
Figure 01. What the reader is looking at.  (caption + optional link)

Version  Stack           Platforms       Measured
0.6.1    Node, SQLite    Linux, Windows  "257 tests"

Contents               | Overview
  Overview             | ...
  How it works         | ...
  Walkthrough          | ...
  Inside the code      | ...
  Measured             | ...
  Limits and choices   | ...
  Try it               | ...
```

## Section contract

Use 6 to 8 sections, in this order, keeping only the ones the project earns:

1. **Overview**: what the project is, who it is for, and the one design decision that makes it
   different. No generic marketing paragraph.
2. **How it works**: the system map, data flow and major components. A diagram or a code-labeled
   sketch explains the mechanism, then the tradeoff.
3. **Walkthrough**: numbered screenshots or a short recording of the primary flow. Each capture
   carries a caption saying what changed or what to notice.
4. **Inside the code**: one to three short code snippets from the real interface or core loop,
   captioned with why they matter and linked to the full file in the repository.
5. **Measured**: real numbers only, with the command and date beside each. Test count, binary or
   bundle size, latency, throughput, hardware. Never publish a benchmark without its setup.
6. **Limits and choices**: what the project deliberately does not do, what would break it, and the
   one hard problem a future contributor should know first.
7. **Try it**: prerequisites, install command, first command, and links to the repository,
   documentation and release. Keep it executable.
8. The renderer adds the related-projects and related-articles block after the body.

## Front-matter extension

Keep the existing fields and use `images.1` as the hero image. Add only the fields the template
needs:

```yaml
version: "0.6.1"
stack: [Node.js, SQLite, Playwright]
platforms: [Windows, Linux, macOS]
```

- `version`: the released version these notes describe.
- `stack`: the main languages, stores or tools, printed in the quick-facts strip.
- `platforms`: the operating systems the project runs on, printed in the quick-facts strip.
- `images.1.path` and `images.1.alt`: the hero image and its description. `images.2..N` are the
  gallery or secondary stills, each with its own `alt`.

Existing `links.*`, `status`, `type`, `tags`, `summary`, `featured` and `slug` stay unchanged.
If project contents are enabled, use the existing `table_of_contents` field and the existing
heading-id logic. The contents rail is built from the `##` heading ids the renderer already
derives; it is sticky on desktop and collapsed above the body below `64rem`.

## Media rules

- **Hero:** 16:9, 1600x900 WebP, around 200 to 300 KB. Use the real UI, not a composite or fake
  screen.
- **Inline screenshots:** 1280x720 or cropped to the content, around 150 to 250 KB each, WebP.
- **Recordings:** 6 to 12 seconds, 960x540 or 1280x720, no audio, one clear action, poster image
  and a caption saying what it demonstrates. Prefer click-to-play and `preload="none"` over
  autoplay. Recordings live in the body as `<video controls>` with a poster and alt text.
- **Diagrams:** simple SVG or a crisp PNG/WebP with labeled arrows and one focal point, large
  enough to read at page width.
- **Code snippets:** 5 to 20 lines, language labeled, source file named, no secrets, local tokens
  or machine-specific paths.
- **Captions:** every image, figure and recording has a short caption saying what it is and what to
  notice. Every image has alt text describing the information, not the file.
- **Motion:** nothing moves unless the user starts it; honor `prefers-reduced-motion`; a recording
  has a text description beside it.
- **Consistency:** capture all projects at the same browser and device scale where possible, with
  the same crop and caption pattern. The content differs; the frame does not.
- **Budget:** a project page gets its own media allowance - 2 MB of media per page and a 4 MB hard
  fail - while the shell pages (home, Work index, Articles index, About, Contact, 404) keep the
  strict 400 KiB per-asset and 500 KiB per-page caps. Lazy or click-to-play media only.

## Visual components

- **Hero frame** (`.project-hero`): full-width 16:9 media panel. For a still, one high-signal
  screenshot; for a recording, a poster with a visible play control and never autoplay.
- **Quick-facts strip** (`.quick-facts`): up to four compact columns in a bordered strip with
  `dt`-style labels and monospace values, collapsing to two columns on narrow screens, fed by
  `version`, `stack`, `platforms` and a measured figure when the page carries one.
- **Media row** (`.media-row`): a two-column grid pairing a screenshot or diagram with a paragraph
  or code block, alternating sides only when the narrative calls for it.
- **Figure frame** (`.figure-frame`): 1px border, 2px radius, no heavy shadow, caption below;
  figures numbered `Figure 01`, `Figure 02` in reading order.
- **Recording frame** (`.recording-frame`): poster visible first, controls enabled, muted and
  looped short clip with no audio track, caption explaining what the clip proves and how long it
  runs.
- **Code panel** (`.code-panel`): font and background distinct from prose, a small language label,
  and a caption naming the source file or subsystem.
- **Metric strip** (`.metric-strip`): three to five values with labels and a small
  `measured YYYY-MM-DD` footnote; no decorative charts without a source table.
- **Callout**: the existing blockquote-with-bold-lede convention for limits and design notes.
- **Contents rail** (`.contents-rail`): sticky on desktop, collapsed above the body below `64rem`,
  links matching the `##` heading ids.

## No-media fallback

A project with no hero image or new fields keeps the current page: the masthead and the prose body
still stand on their own, and the renderer prints no empty hero frame, no blank quick-facts strip
and no empty rail. The page is complete without media; adding media is an enhancement, never a
requirement for a project page to build or read.
