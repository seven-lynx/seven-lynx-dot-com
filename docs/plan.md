# seven-lynx

## 1. Overview

Create a polished, dark-themed portfolio that presents two kinds of work equally well:

- **Software:** products, utilities, experiments, and tools you have built.
- **Articles:** practical, well-organized articles and walkthroughs you have authored.

The site should feel modern and distinctive without looking like a generic developer template. Its visual style can be expressive - dark surfaces, crisp typography, restrained color, subtle motion - while keeping the work itself easy to scan and understand.

**Core principle:** the portfolio should make it obvious what you built, what a visitor can do with it, and where to go next.

## 2. Goals

- Make software and writing easy to discover from the home page.
- Give each project a dedicated page with enough context to understand its purpose and status.
- Make articles readable, searchable, and easy to browse by topic.
- Work well on desktop, tablet, and mobile.
- Support frequent additions without requiring a redesign or a complicated publishing process.
- Keep the visual presentation professional, fast, and accessible.

## 3. Audience

The site may serve several audiences:

- **Potential users:** want to understand what a tool does and how to try it.
- **Employers or collaborators:** want to assess your work, craft, and technical range.
- **Readers:** want useful articles they can follow or reference.
- **Other developers:** want to inspect a project, its implementation, or its documentation.

The site should support all four without making visitors work out which section to visit.

## 4. Positioning and voice

The content should sound knowledgeable, direct, and practical. Prefer clear explanations over hype. Each project should explain its value in plain language before presenting implementation details.

The identity and the pitch are one line each, written once and read by every page:

> **seven-lynx**  
> Software and articles, presented equally well.

`content/site.md` holds those two words as its `title` and `summary`, the same two fields every
project and every article carries, so the header, the hero and the tour quote one source instead of
three: the plan states the line, the content file carries it, and `test/content.test.js` holds the
two together.

## 5. Information architecture

### Primary navigation

- **Work** - software projects and experiments.
- **Articles** - authored walkthroughs and explainers.
- **About** - background, interests, and working principles.
- **Contact** - a straightforward way to get in touch.

The site logo or name links to the home page. Keep the navigation compact and consistent.

Those four links are the whole header: `renderHeader` prints the site's name, linking `/`, and
`renderPrimaryNav` prints the four in that order inside one `<nav aria-label="Primary">`, and
`renderFooter` closes the page with the same name and the one-line pitch - no second navigation, and
no second copy of either word, because both are `content/site.md`'s. `02-pages/01` set the shell, and
`test/pages.test.js` is where it is held.

### Suggested routes

```text
/
  /work/
  /work/<slug>/
  /articles/
  /articles/<slug>/
  /about/
  /contact/
  /search/
  /404.html
```

`/search/` is the one route in that sketch the site does not serve, and `03-discovery/02` is where that
was decided: the search field lives on `/articles/`, because a library is a thing you search and six
projects are a thing you scan. The route stays in the sketch rather than being deleted, so the day a
second corpus exists the address is already named; nothing links it, and a build that wrote it would be
a page with no content file behind it.

One `url()` helper builds every internal link (section 12), so the trailing slash is decided here and
once: an index and a page both end in one, and `/404.html` is the name a static host serves for a
miss. Nothing is hard-coded absolute, because the site answers under `/seven-lynx-dot-com/` until a
`CNAME` names a domain.

Three of those routes are not work, and `02-pages/05` built them. `/about/` and `/contact/` are
`dist/about/index.html` and `dist/contact/index.html`, rendered from `content/about.md` and
`content/contact.md` - the two content files that are the site rather than the work - and each page's
`h1` is the word this section's navigation already prints for its route, so a link and the heading it
leads to cannot disagree about what a place is called. `/404.html` is `renderNotFound`, a template
because a miss has no file to read: its one `h1` reads `Page not found`, and the two actions it offers
are section 6's own. It is served from the depth of the address that missed, which is the one place in
the tree where a link written from the root would land in the wrong directory, so every link in it is
built by `url()` like the rest.

The individual article and project pages should be useful landing pages in their own right, not just details available through the home page.

## 6. Home-page layout

### 1. Hero

A concise introduction with:

- Your name or portfolio identity.
- A clear statement about what you build and write.
- Two primary actions: **Explore my work** and **Read the articles**.
- Optional availability or focus statement, if relevant.

Keep the hero visually strong but compact. Avoid a large animated scene that pushes the actual work below the fold.

### 2. Featured software

Show one to three featured projects. Each card should contain:

- Project name.
- One-sentence description.
- Status label: one of the four values section 11 states, and never a word of its own.
- A few relevant tags.
- A visual preview, screenshot, or carefully designed placeholder.
- A clear link to the project page.

Feature the most representative or polished work, not necessarily the newest project.

### 3. Selected articles

Show a small set of recent or particularly useful articles, with:

- Title.
- Short summary.
- Topic or category.
- Estimated reading time, if you choose to maintain it.
- Publication or update date.

### 4. About preview

Use a short introduction and link to the full About page. Focus on what you work on and what visitors can expect from your projects and writing.

### 5. Closing call to action

End with one useful next step: browse projects, read articles, or contact you. Avoid repeating every navigation link as a final block.

### What is set, and what is owed

`02-pages/02` set four of the five parts above, and they are `src/render.js`'s. `renderHero` prints
the identity as the page's one `h1`, the pitch and the two actions this section names;
`renderProjectCard` prints every page carrying `featured: "true"`, in the order the build read them,
with its name linking `/work/<slug>/`, its summary, its status word, its tags and a `card-preview`
slot that `renderImageFigure` fills from `images.1` in `02-pages/03`; `renderArticleCard` prints the
articles - the ones the file marks `featured: "true"` first, then the most recent, three at most,
because a small set is three - and `renderHomePage` joins them, with `node src/build.js` writing the
page as `dist/index.html`. The closing block is one link to `/contact/`, which is the route the hero
does not already offer, and the title is the site's one word rather than the site name twice.

Part 4 is `02-pages/05`'s, and it closes the list: `renderAboutPreview` prints `content/about.md`'s
`summary` under the word the navigation prints for `/about/`, and one link to the route labelled
**More about me**. A preview and the page it previews quote one line, so the home page introduces that
page rather than printing the pitch a second time to fill the gap, and all five parts of this section
are now set.

## 7. Software portfolio

The `/work` page should let visitors scan and filter projects without needing to open each one.

### Project listing

Each project card should show:

- Name and short description.
- Status, one of the four values section 11 states.
- Type, one of the four values section 11 states, and never a word of its own.
- A few technologies or topic tags.
- Preview image or interface snapshot where available.

Possible filters:

- Project type.
- Status, one of the four values section 11 states.
- Topic or technology.

Avoid a filter system that creates more complexity than the project list needs. If there are only a few projects, simple categories may be enough.

### The inventory

Six projects, and the evidence under each status. A `released` row names the tag it was read
from, so the claim can be checked instead of believed. `gh release list` printed these on
2026-12-05, and a row whose evidence goes stale is a status to re-read rather than a word to
leave standing.

| Project | Status | Evidence |
|---|---|---|
| ClipSpindle | `in-development` | no release; the package reads `0.0.0` |
| Videodyne | `in-development` | `desktop-v0.1.7` is published as a prerelease |
| calotype | `in-development` | no release; the package reads `0.1.0` |
| Skyhook | `released` | `v0.6.1`, a published release |
| Roam | `in-development` | no release |
| HoundMind | `released` | `v2026.11.16`, a published release |

What this leaves out is a decision, not an oversight. Two repositories are private, and a
page for either would offer a link nobody can follow, so they are not named here or listed
there. `git-bonsai` is archived: it stays a public repository rather than a card that reads
retired. `seven-lynx` is this account's profile README, not software. Any of them can become
a page on the day it earns one.

### Project detail page

Recommended sections:

1. **Overview:** what it is and who it is for.
2. **Status:** the word the file carries, one of the four in section 11.
3. **What it does:** key capabilities in plain language.
4. **How to try it:** demo, download, repository, or setup instructions, as appropriate.
5. **Screenshots or demo:** representative visuals with captions.
6. **Design and implementation:** relevant decisions, constraints, or technical notes.
7. **What you learned:** optional, but useful for experiments and case studies.
8. **Related work:** other projects or articles that help the visitor continue.

Use only links that are available and current. If a project is a concept or work in progress, label it accurately rather than presenting it as released software.

### What is set, and what is owed

`02-pages/03` set the listing and the page's frame. `renderWorkPage` writes `/work/` as
`dist/work/index.html`: section 5's word as the page's one `h1`, taken from the navigation's own table
so a heading and a link cannot disagree about the route's name, and then every page in
`content/projects/` as the card section 6 already prints - at `h2`, which is what
`renderProjectCard`'s `heading` argument is for, because the index's `h1` is their parent and a card
that opened at `h3` would leave a level out of the outline. The order is the one the build read and
nothing is sorted.

The listing does not filter, and that is a decision rather than an omission. `03-discovery/02` chose
from this section's "possible filters" and chose none of them: six projects are a list a reader scans in
one pass, which is this section's own sentence about a filter system that costs more than the list it
orders, so `renderSearchInput`, `renderFilterControls` and `renderEmptyState` were written and put on the
Articles index instead, where the library is the thing that grows. `test/pages.test.js` still holds this
page to printing no control at all, so the decision is a red run rather than a memory.

The project page prints what section 7 asks of the frame rather than of the prose: the words the file
wrote, then `images.N` as one figure each - `renderImageFigure`, the `src` built by `url()` from the
site root and the `alt` on the `img` - and then `links.*` as the actions that file carries, in the
order section 11 names them and never a word of its own. The card fills its `card-preview` from
`images.1` when the page has one and keeps the designed placeholder when it has not, and the build
copies `content/images/` into `dist/images/`, because a field naming a path the site does not serve is
a figure that 404s.

Two blocks of the page arrived after it, and each has an owner. **Related work** is `03-discovery/03`'s
and is set: `renderRelatedContent` prints the other projects and then the articles that share a tag with
this one, and section 8's "What is set, and what is owed" states the rule beside the article page that
shares the block. **The table of contents** is the article page's, and `02-pages/04` set the part the
project page needed too: `renderTableOfContents` builds the list, and the `id` on a heading comes from
the one pass that renders the body, so a section of any page can be linked even though only an article
prints the list of them.

## 8. Articles and writing

The `/articles` page should make the library easy to browse as it grows.

### Article listing

Include:

- Search by title and summary.
- Topic categories or tags.
- Recent and featured articles.
- Clear dates or update information.

### Article detail page

A reading-focused layout should include:

- Title and concise introduction.
- Topic tags and publication or update date.
- A table of contents for longer articles.
- Readable line length and strong heading hierarchy.
- Code blocks, images, diagrams, and callouts where useful.
- Related articles and relevant software projects at the end.

Keep navigation available but visually quieter than the article. Readers should be able to concentrate on the content, especially on smaller screens.

**Article body.** An article's body is markdown through `marked`, and may carry, in addition to prose:

- **Code blocks:** a fenced block with an optional language name, and inline code; a fenced block
  contributes no words to the search index, because a result that quotes a program is one a reader
  scrolls past.
- **Images and diagrams:** a markdown image with non-empty alt text, its `src` naming a file under
  `content/images/` and built through `url()` so `--base` moves it; the image policy applies -
  `webp`, `avif`, `png`, `jpeg` or `jpg`, at 400 KiB (409600 bytes) a file or under.
- **Video:** a `<video controls>` element whose `src` names a file under `content/video/`, with a
  poster and alt text; `mp4` and `webm`, at the same 400 KiB ceiling. An externally hosted video is a
  link in the body, not an embed.
- **Tables, lists, blockquotes and callouts:** a callout is a blockquote whose first line is bold.
- **Links:** external links appear only in the body.

### What is set, and what is owed

`02-pages/04` set the library. `renderArticlesPage` writes `/articles/` as `dist/articles/index.html`: the
route's own word as the page's one `h1`, taken from the navigation's table, and then every page in
`content/articles/` as the card the home page already prints, at `h2`, in the order the home page selects
with - the ones marked `featured: "true"` first and the newest after them, which is section 8's "recent
and featured articles" - and without the limit of three, because that limit is section 6's and not a
property of the listing.

`03-discovery/02` made this listing searchable, and it is the only one that is. `renderSearchInput`
prints the field, `renderFilterControls` prints the tags the page's articles already carry - one radio per
tag and a first choice that filters nothing - and `renderEmptyState` prints the sentence and the one way
back for a reader whose words match nothing. The count the section asks for is a number the page prints
and the script rewrites, inside `aria-live="polite"`, so a reader who filters is told what changed
instead of being left to count cards.

The results are the cards the page already printed, not a second rendering of them: each is a
`<li data-url>` naming the address its own card links, `src/query.js` keeps the entries of
`dist/search-index.json` whose words and tag the reader asked for, and a card whose address survived is
the card that stays. So a result cannot say what the page does not, and the order a match reads in is
this section's order rather than a ranking invented by a script. The field searches the title, the
summary, the tags and the body's words, because all four are in the index and an article that mentions a
word in its body is an article a reader wanted.

Nothing here needs a mouse and nothing here needs JavaScript to read the page: keyboard focus is the
field and then the group of radios, every control is a `label` or a `legend` a screen reader announces,
and a browser that never runs the script keeps the whole list with the controls hidden rather than
meeting a field that does nothing.

`renderArticlePage` writes one page per article, as `dist/articles/<slug>/index.html`: the title, the summary,
the tags, the reading time and the date - `published`, with `updated` printed beside it when the file
carries one, because a revised article whose page shows only the first date is a reader told the wrong
one - and then the body. `table_of_contents` decides whether the page prints `renderTableOfContents`,
and `"true"` on an article with fewer than two `##` sections is refused rather than printed: a contents
list of one entry is not a list, which is the same sentence section 11 holds the content to.

The series is `10-field-guides`'s, and it is the one way an article links another article. `renderSeries`
prints `<nav class="series">` above the contents list, built from the pages the build already handed
`renderArticlePage`: the parts of the series this page belongs to, in the order `series.part` states, and
every `href` through `url()` because this is the one link on an article page that crosses pages and no
body can write it. The nav is named after the root's title, so the tree is named once, and the current
part is text rather than a link and carries no `aria-current`: section 10 holds a page to one mark and
the header navigation spends it, so a reader is told where they are by the words "Part 3 of 6" and the
weight the sheet gives that line. `relatedPages` leaves the pages of the same series out of the related
block, because the tree above already lists them and the foot of a part page is where a reader wants the
project page instead. The five refusals are `renderArticlePage`'s, in the words the rest of that function
uses, so a series with a gap in it stops the build by `file` rather than shipping two pages that both
say "Part 2".

A contents list is a list of links, and `marked` emits no `id` on a heading, so `renderBody` adds one:
the heading's words, lowercased, with every run of anything else as one dash, and a suffix when two
headings read the same, because an anchor that names two sections names neither. The `id` and the list
are collected in the one pass that renders the body, so no entry can link a heading that is not there,
and both page types get the anchors because both render their body through that one function. A
fragment is not a link `url()` builds: `#overview` is on the page it came from, and no base moves it.

`renderRelatedContent` is `03-discovery/03`'s, and it is this section's "related articles and relevant
software projects at the end": the pages that share a tag with this one, printed as the cards the two
listings already print - one card rendering, so a related project and a project in the Work index cannot
read differently - under a heading that names the kind. An article page prints `Related articles` and then
`Related projects`; a project page prints `Related projects` and then `Related articles`, because section 7
asks the one page for "other projects or articles" and this section asks the other for them in that order.
The ranking is the number of shared tags and then the order the build read them, the block prints three
at most, and a page that shares a tag with nothing prints nothing at all: a contents list of nothing is a
field the file set to `"true"` and did not fill, while "no page shares this tag" is a fact about the
library, and refusing it would stop a build on a tree holding two unrelated articles. Tags are compared as
the files spell them, because section 11 makes a tag one lowercase word and two spellings of one topic
are two topics, and a page is never its own relative - by identity and by `slug`.

The first set was `04-publishing/04`'s, and six of its seven pages were retired on 2026-12-21: they
opened by naming a file of this repository - `one-step-one-commit` at
`content/articles/one-step-one-commit.md:14`, `a-build-that-fails-before-it-writes` at `:24`,
`search-with-one-script-and-no-server` at `:15`, `front-matter-or-stop-the-build` at `:19`,
`contrast-you-can-measure` at `:19` and `preview-that-cannot-publish` at `:14` - rather than a problem a
reader has, so the library read as a tour of the source this site is built from. `content/articles/`
holds seven pages now - the six parts of the HoundMind field guide and `self-hosted-first` - and the rule
the next article is held to is this section's: a page explains what a reader gets, and the machinery
stays in this plan, in `docs/authoring.md` and in the code. Section 17's first release asks for "an
Articles index with several useful articles", and seven is what that sentence is owed;
`test/content.test.js` holds the floor at seven, the count itself, so a page leaving the library is a red
suite and not a quiet decision. The tags answer this section as well as the filter - `self-hosted` and
`local-first` relate the stance to four project pages, and `pidog` and `raspberry-pi` relate the field
guide to `content/projects/houndmind.md` - because a tag that relates nothing prints no related block on
either page.
The second set is `10-field-guides`'s, and it is the work rather than this site: six pages that read
HoundMind's own documentation for a person meeting the robot for the first time, ordered by `series.part`
rather than by the day each was written. `a-complete-guide-to-houndmind` is the root - what the framework
is, the map of its twenty-three top-level documents and the nine-file reference set beside them, the
`Status:` line every one of them opens with, the five ways through the article and the three things it will
not do - and the five parts after it are `houndmind-getting-it-on-the-dog`,
`houndmind-proving-it-works`, `houndmind-driving-it`, `houndmind-extending-it` and
`houndmind-reading-the-design`. They carry the two tags `content/projects/houndmind.md` already carries,
`pidog` and `raspberry-pi`, so the related block connects the article to the work it is about instead of to
its own parts, which the tree above each page already lists.

Still owed, and by whom. `renderCodeBlock` is not written: `marked` already renders a fenced block,
and the article body's callout is a blockquote whose first line is bold rather than a component. The
stylesheet that dresses `.article`,
`.toc` and `.article-card` arrived with `02-pages/06`, and section 9 is what it is written against.

## 9. Visual direction

**Night Signal** is the direction: an inky, technical surface where the work is the signal, set on a
deep neutral ramp with one mint accent, a faint radial grid, and restrained, one-shot motion.

### Overall feel

- Dark, refined, and high-contrast.
- Strong typography and deliberate spacing.
- A restrained accent color used for links, focus states, and selected elements.
- Subtle visual texture or grid work only where it supports the content.
- Cards and borders that help organize information without making the site feel like a dashboard.

Avoid using glowing borders, gradients, and animations on every element. One or two recognizable visual motifs will feel more intentional than a collection of effects.

### Color tokens

The ten colour tokens, as `src/styles.css` declares them:

```css
:root {
  --color-background: #060a11;
  --color-surface: #0b111a;
  --color-surface-raised: #111a26;
  --color-border: #1e2b3c;

  --color-text: #f2f5f8;
  --color-text-muted: #a6b0bf;

  --color-accent: #8be3c1;
  --color-accent-secondary: #9caeff;

  --color-success: #8be3c1;
  --color-warning: #f0c77b;
}
```

The background is near-black blue, and surface, raised surface and border step up in blue-grey from
it. Three semantic tokens carry the surface work: `--color-grid` (`#182538`, the faint radial grid),
`--color-panel` (`rgba(11, 17, 26, 0.82)`, the translucent sticky header panel) and
`--color-accent-glow` (`rgba(139, 227, 193, 0.14)`, the single slow radial glow behind the hero). The
mint `#8be3c1` and periwinkle `#9caeff` are the two accents. No card carries a gradient and no
element wears a glowing border by default.

Use one primary accent consistently. Reserve the secondary accent for occasional highlights, not every link or button. Check text and interactive-state contrast in the finished design.

### Typography

The display style is technical: `--font-display` is the sans stack `ui-sans-serif, system-ui, "Segoe
UI", Roboto, Helvetica, Arial, sans-serif`, and the type scale carries `--text-display` for the hero
title and `--text-title` for a page's `h1`, both clamp tokens so the words scale between 320px and the
desktop width without a breakpoint deciding their size. Body copy keeps a highly readable text face,
and the monospaced face is for small technical labels, code and metadata - not paragraphs.

The scale was widened at `18-sharpen-the-surface/02`: `--text-display` is `clamp(3rem, 9vw, 7rem)` and`r
`--text-title` is `clamp(2.25rem, 5.5vw, 4rem)`, so the masthead is the page's one loud element and every size`r
below it steps down from there.

Cards take a 2px corner (`--radius-card`), so a card reads as a technical plate rather than a rounded
panel.

### Layout

- Use a centered content area with a comfortable maximum width.
- Give long-form writing a narrower column than the home page and project grids.
- Use a consistent spacing scale.
- Make cards feel related but not identical: project cards need stronger visual previews; article cards should emphasize titles and summaries.

### Motion and interaction

Keep motion understated and functional, inside one budget:

- One-shot reveals that settle and never repeat: the hero title translates and unclips over 500ms,
  and the Signal Map links draw over 900ms with a 40ms stagger.
- Small hover and focus transitions, 160-240ms, moving transforms and colour.
- No motion required to understand a link, feature, or status.
- Respect reduced-motion preferences: every transition, animation and keyframe sits inside
  `@media (prefers-reduced-motion: no-preference)`, a `prefers-reduced-motion: reduce` override
  disables `@view-transition`, and no infinite ambient animation is written.

### What is set, and what is owed

The sheet is `src/styles.css`: one plain CSS file with custom properties, no framework, no utility class
and no `!important`. `src/build.js` copies it to `dist/styles.css`, so the file a reader downloads is the
file this repository holds, and `renderHead` links it from every page through `url()` - which is what makes
the sheet survive `--base` instead of 404ing the day the site is served from a project path.

Three things are decided there, and they are this section's:

- **The tokens.** The ten names above are declared in `:root` with the values it suggests, and a rule uses
  a token and never a hex value, so a new shade is a new token named for its job -
  `--color-accent-strong` for the accent under a pointer, `--color-on-accent` for the word printed on an
  accent fill. `test/styles.test.js` reads the names from this section instead of trusting the sheet to
  remember them, so a token renamed here and not there is a red run and not a page with one grey line.

  `03-discovery/06` measured the pairs and added one more: `--color-border-strong`, the boundary of a
  control rather than a hairline. `--color-border` between the search field and the panel behind it measures
  1.39:1, and WCAG 1.4.11 asks 3:1 of the line that says where a text box begins, so the field's border is
  this shade - 3.48:1 on the field's own fill, 3.77:1 on the panel - and every other use of the hairline
  stays decoration. The measurements are `test/a11y.test.js`'s: it computes the ratio from the tokens
  themselves, so a shade nudged here is measured again rather than trusted, and the pair it would fail is a
  red run with the number in it.
- **The scales.** One type scale, one spacing scale, one radius scale and two widths - the page, and the
  narrower column long-form writing gets - as custom properties, because a size typed into a rule instead
  is the drift this section asks a page not to have.
- **The hooks.** `data-status` on the badge `renderStatusBadge` prints and `data-type` on the preview slot
  `renderProjectCard` fills are where a closed set decides a colour. The sheet writes one rule per word for
  the four statuses and the four types section 11 states, and no fifth, so a fifth value cannot arrive as
  an unstyled card.

Motion is a budget rather than an absence: one-shot reveals and hover/focus transforms only, every
transition, animation and keyframe inside `@media (prefers-reduced-motion: no-preference)`, a
`prefers-reduced-motion: reduce` override that disables `@view-transition`, and no infinite ambient
animation. Base state is fully visible, so a browser that never animates hides nothing. A rule that
escapes the guard fails `test/styles.test.js`, and `test/a11y.test.js` refuses animation outside the
budget. What is owed, and by whom: the contrast ratio and the reduced-motion audit are
`03-discovery/06`'s, because measuring a pair is a different question from declaring a token, and the
skip link and the mark on the current page are `03-discovery/05`'s, which section 10 records.

## 10. Responsive behavior and accessibility

The site should be usable with a keyboard, screen reader, and touch input.

Requirements:

- Semantic page landmarks and correctly nested headings.
- Visible keyboard focus states.
- Descriptive link text and useful image descriptions.
- Controls that do not rely on color alone.
- Sufficient contrast for text, labels, and interactive elements.
- Responsive navigation that remains clear on small screens.
- Reduced-motion support.
- Search and filters that work without a mouse.
- Code and tables that remain usable on narrow screens.

Test the actual site at narrow widths and with keyboard-only navigation; a design that merely scales down can still be difficult to use.

What is set, and what is owed. `src/styles.css` sets the layout side of this section and section 9
records how: mobile first, with `min-width` breakpoints at 40rem and 60rem and one rule for the
narrowest screen the page is designed for, so the four header links wrap as one group rather than
overflowing; a code block and a table that scroll inside the prose column instead of widening it; a
`:focus-visible` ring in the accent that is never removed; and every transition inside the
reduced-motion guard. The markup side is the renderers': landmarks, correctly nested headings, a
described `img`, a labelled navigation and a status that prints its word rather than leaning on its
colour. The audit is `03-discovery/05`-`06`'s - keyboard reachability and description, then contrast
and the motion budget - because a sheet that declares the rules is not the same evidence as a page
that was read at 320 px.

`03-discovery/05` read the keyboard half, and it is set. Every page prints a skip link as its first
element - above the viewport until it has focus rather than hidden with `display: none`, which is a link
nobody can tab to - and `<main id="main">` is the fragment it lands on, so the first tab stop is the way
past four links rather than four links. `renderPrimaryNav` marks where the reader is: `aria-current="page"`
on each of the four routes, `aria-current="true"` on the section a project or article page belongs to, and
nothing on the home page, because the home link is the site's name in the header rather than one of the
four. `test/a11y.test.js` reads every page a build wrote and holds all of it - one `h1` and no level left
out of the outline, the three landmarks and the labelled navigation, a described `img` and the card's
decorative preview kept out of the tree instead of described twice, a labelled control and a legended
group of choices, a link with a name, the skip link first in the document, and exactly one mark per page.

The contrast and the motion budget are `03-discovery/06`'s, and both are measured rather than declared.
Fifteen pairs, computed from the sheet's own tokens under the deepened Night Signal ramp: every text
pair clears AA - the words 16.00:1 at their weakest, the quieter words 7.99:1, the accent 12.49:1, the
word on an accent fill 13.08:1, the two status shades 11.86:1 and 12.49:1 - and the one boundary that
has to clear 3:1 is `--color-border-strong` at 3.68:1 on the raised surface and 3.98:1 on the surface,
which is the defect `03-discovery/06` found and fixed rather than a ratio that was already right. The
motion is a budget: one-shot reveals and hover/focus transforms only, every transition, animation and
keyframe inside the single `@media (prefers-reduced-motion: no-preference)` block, a
`prefers-reduced-motion: reduce` override that disables `@view-transition`, and no infinite ambient
animation. `test/a11y.test.js` refuses a transition, animation or keyframe outside that guard, an
infinite animation, a transition over 240ms or an animation that outlives its one-shot budget. A sheet
that changes a token or a duration now fails with the number that moved.

## 11. Content model

Keep content structured so new projects and articles can be added consistently.

`docs/authoring.md` is the page a writer reads: the same fields and the same two closed sets, quoted
from here rather than restated, and `test/docs.test.js` reads the two together, so a field or a word
that moves in one page and not the other is a red run instead of an article nobody can follow.

### Site fields

`content/site.md` is the one content file that is not a page: `title` and `summary` are the
identity and the one-line pitch, the same two fields a project or an article carries. Every template
that needs the site's name or its pitch reads them from there, so the words live in one place and
`test/content.test.js` holds the plan and the README to it.

### About and Contact fields

`content/about.md` and `content/contact.md` are the two pages that are the site rather than the work,
and they are pages like any other: `title`, `summary`, then the body under the fence as markdown,
rendered by the same `renderBody` a project or an article uses, so their `##` headings carry the `id`s a
shared link lands on without the page asking for them.

`title` is the word section 5's navigation prints for the route - `About` and `Contact` - and
`test/content.test.js` holds the file to that one table, which `src/render.js` prints from, so the
heading and the link cannot drift apart. `summary` is the one line the page's head carries and, for
About, the line the home page's preview quotes.

A contact page may also carry `links.email` and `links.github`, printed in that order as the actions a
reader can take, and a contact page carrying neither is refused rather than rendered: a route whose
whole purpose is to be reachable, with nothing to reach, is the placeholder the launch checklist rules
out.

### Project fields

Front matter is a flat `key: value` block between two `---` fences, with exactly three shapes
beyond a scalar: an inline list (`tags: [a, b]`); a dotted key naming a group
(`links.repository`); and a numbered key naming one image and one field of it
(`images.1.path`, `images.1.alt`). Nothing else is guessed at - a line the parser cannot read
stops the build with `file:line`, because a field silently dropped is a page that renders
without it.

```yaml
---
title: "Project title"
slug: "project-title"
summary: "A clear, one-sentence description."
status: "in-development"
type: "application"
featured: "false"
tags: [automation, media]
links.demo: "https://example.com/demo"
links.repository: "https://github.com/seven-lynx/project"
links.documentation: ""
links.download: ""
images.1.path: "images/project-preview.webp"
images.1.alt: "The project's main window, with one job running."
---
```

`status` is a closed set, not a free word: `released`, `in-development`, `experimental` or
`archived`, and a fifth value stops the build instead of rendering an empty badge. The four
are not synonyms. `released` says a published, non-prerelease release exists, so a version
tagged as a prerelease is `in-development`. `experimental` is work that exists to find out
whether an idea works. `archived` is work kept and read rather than maintained. A card and a
detail page print the word the file carries, so a label cannot drift from the page it
summarises, and `test/content.test.js` reads the set from this paragraph instead of restating
it.

`type` is a closed set beside `status`: `application`, `library`, `cli` or `experiment`, and a
fifth word stops the build the same way a fifth status does. Section 7 filters the Work index by
it, so a free word there would be a filter with one option.

A project page carries `title`, `slug`, `summary`, `status`, `type`, `featured` and `tags`. A
project page may also carry `links.demo`, `links.repository`, `links.documentation`,
`links.download`, `images.N.path` and `images.N.alt`, and a page with nothing to link to or show
leaves them out. Both lists are read by `test/content.test.js` from this paragraph, so a field
named here and nowhere else, and a page carrying a field named nowhere, are the same defect: a
card with a blank where a word should be.

`images.N.path` is a path from the site root - `images/preview.webp`, not a path beside the page - so
`url()` builds it like every other link and `--base` moves it with them, and the build copies
`content/images/` into `dist/images/` so the file it names is one the site serves. `images.N.alt` is
the description, printed on the `img`: a path with no description, and a description with no path,
each stop the build by `file` and key rather than shipping a picture a screen reader reads as
"image". `links.*` is printed in the order this paragraph names the fields, and a page carrying none
prints no block at all.

`src/build.js`'s `IMAGE_POLICY` is what a picture may be, and it is one constant rather than two
sentences: a `webp`, `avif`, `png`, `jpeg` or `jpg` file and nothing else, at 409600 bytes (400 KiB)
a file or under. The check runs before the first page is written, so a picture of another format, or
one over the ceiling, stops the build by path and number instead of arriving in `dist/` for a reader
to download. `docs/authoring.md` states the same two rules for the person choosing the file, and
`test/docs.test.js` reads the numbers out of both pages, so a ceiling that moves in one and not the
other is a red run rather than a limit nobody can check.

The body under the fence is the page, and its headings are markdown, not fields. The body opens
on the headings a reader scans: `## Overview`, `## Status`, `## What it does` and
`## How to try it`. `## Design and implementation` and `## What I learned` follow where the work
has something to say. The table of contents is derived from whichever of the six are there and
the related-work block from `tags`, so a section is written once.

### Article fields

```yaml
---
title: "Article title"
slug: "article-title"
summary: "What the reader will learn."
published: "YYYY-MM-DD"
updated: "YYYY-MM-DD"
featured: "false"
tags: [tutorial, tooling]
reading_time: "8"
table_of_contents: "true"
---
```

An article page carries `title`, `slug`, `summary`, `published`, `featured`, `tags`,
`reading_time` and `table_of_contents`. An article page may also carry `updated`, `series` and
`series.part`, and a page nobody has revised or filed in a series leaves them out.

A date is `YYYY-MM-DD`, the one format a comparison sorts, and a tag is one lowercase word with
dashes for spaces. An article opens on `## Overview` and carries at least two more `##` headings,
because `table_of_contents` lists a page's own sections and a list of one entry is not a list.

`series` and `series.part` are how two pages are one article. `series` is the `slug` of the page the set
starts at, and that page carries its own slug there, so the tree has a root the build can find without
a second field saying which page it is; `series.part` is the page's place in the reading order, a whole
number written as a quoted string like every other value this parser reads. A page carrying neither
belongs to no series and prints no tree, which is the seven pages the library held before the first one
arrived. Five things stop the build by `file` rather than rendering a page that says "Part 2" twice: a
`series` naming a slug no article carries, a `series` with no `series.part` or a part with no series, a
part that is not a whole number from `1`, two pages of one series carrying the same part or a set
numbered with a gap in it, and a series holding one page - the same sentence as the contents list
above, because a tree of one entry is not a tree.

`reading_time` is a stated number, not a measured one: an article whose text grows past it gets
the number corrected in the same edit that grows it.

### Article body

The body under an article's front matter is markdown through `marked`, and may carry:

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

Use a writing checklist for each item:

- Is the title specific?
- Does the opening explain what the reader will get?
- Are prerequisites clear?
- Are screenshots and diagrams described?
- Are links and instructions still current?
- Is the project or article status accurate?

## 12. Technical and publishing approach

The implementation is chosen, and this section is the record of it. The site is a static
build from versioned content: `content/projects/*.md` and `content/articles/*.md` go in,
`dist/` comes out, and nothing runs on a server.

- **Runtime:** Node 22 or newer, ESM, `"type": "module"`.
- **Dependencies:** one, `marked`, pinned to an exact version. It renders markdown and has no
  transitive dependencies; everything else - front matter, routing, the search index, the
  sitemap, the link check - is a module in `src/` with a `node:test` suite beside it.
- **Build:** `node src/build.js` reads `content/`, writes `dist/` and prints what it wrote:
  `dist/index.html` for the home page, `dist/work/index.html` for the Work index, one
  `dist/work/<slug>/index.html` per page in `content/projects/`, `dist/articles/index.html` for the
  Articles index, one `dist/articles/<slug>/index.html` per page in `content/articles/`,
  `dist/about/index.html` and `dist/contact/index.html` for the two prose pages, `dist/404.html` for
  the page a host serves on a miss, `dist/search-index.json` for the index the next bullet states,
  `dist/query.js` for the one script it names, and `dist/images/` for every file in `content/images/`.
  `content/projects/`, `content/articles/`, `content/about.md` and `content/contact.md` are all
  required, because the navigation links those four routes on every page of the site and a route that
  answers with a 404 is worse than a build that stops and names the directory or the file it could not
  read. A page the parser or the renderer refuses stops the build before any file is written, so a
  failed build leaves `dist/` as it was rather than as half a site. The link check is not part of it:
  `node src/links.js` reads the tree the build wrote and names every internal link that does not land, so
  a link nobody can follow is a command's finding rather than a build that stops with eight files on
  disk. `npm test` is `node --test`, so every step in the plan proves itself with a test file.

  Three of those files are `03-discovery/04`'s and they are conditional, because the reader they exist
  for cannot use them without a host: `dist/sitemap.xml`, `dist/feed.xml` and `dist/robots.txt`, built by
  `src/publish.js` from the pages the build has already read. A `<loc>` and an `<id>` are absolute or they
  are unusable, so a build that was told no origin writes none of the three and prints the line naming the
  flag that would; section 15 states what they carry.
- **Presentation:** plain CSS with custom properties. No framework, no bundler, no utility
  classes. The sheet is one file, `src/styles.css`, which `src/build.js` writes to `dist/styles.css`
  and `renderHead` links from every page, so a style change is an edit to one file and the page a
  reader loads is the file this repository holds. Page templates are functions in `src/render.js` that
  return strings, and the title a page prints is its own name and the site name, in that order, joined
  by ` - `: a tab names the page and the site, and the identity stays in `content/site.md`.
- **Routing:** static paths (`/work/<slug>/`, `/articles/<slug>/`), every internal link built
  by one `url()` helper that honours a `--base` flag - a GitHub project page serves under
  `/seven-lynx-dot-com/` until a `CNAME` names a custom domain. The helper is `src/render.js`'s
  `url()`, and it is the only place an `href` is built; the build reads the flag, so `node
  src/build.js --base /seven-lynx-dot-com/` writes `/seven-lynx-dot-com/work/<slug>/` into every
  link and the default `/` is what a preview of `dist/` needs. A flag the command does not have is
  refused rather than ignored, because a build that drops `--bsae` writes the wrong links and says
  it worked. `--origin` is the other half of an address - `--origin https://seven-lynx.github.io` beside
  `--base /seven-lynx-dot-com/` - and it is refused unless it is `http` or `https`, a host, and no path,
  because the path is `--base`'s one job. `absoluteUrl()` is `url()` with that origin in front of it, so a
  page cannot hold an absolute address the command was not told.
- **Search:** one generated JSON index of titles, summaries, tags and body text, read by one
  small script. No index service and no network call at page load. `src/search.js` builds it:
  `searchIndex` takes the pages the build already read and returns `{ entries }`, one entry per page
  as `{ kind, title, url, summary, tags, text }`, where `kind` is `work` or `articles` and `url` is the
  link the page's own card prints, built by `url()` so it moves with `--base`. `text` is the body's
  words with the markup gone, taken from `marked`'s lexer rather than from a second reader of the
  markdown, so the index cannot disagree with the page it links to; a fenced block contributes
  nothing, because a result that quotes a program is one a reader scrolls past. `node src/build.js`
  writes it to `dist/search-index.json` and prints it with the pages. The script that reads it is
  `src/query.js`, copied by the build to `dist/query.js` and loaded by the one page that needs it: it
  fetches the path the page's control carries rather than guessing a base, it matches on the title, the
  summary, the tags and the body's words, and it is the only JavaScript the site serves - a second
  script is a decision for this section, not an install. Its matching rule is a pure export and its
  wiring takes the document and the loader as arguments, so `npm test` proves both without a browser and
  without a socket.
- **Publishing:** a GitHub Pages workflow builds `dist/` on a push to `main`. `dist/` is never
  committed: it is the output of a command, not a source. `.github/workflows/pages.yml` is that workflow,
  in two jobs: `build` checks out, runs `npm ci`, runs
  `node src/build.js --base /seven-lynx-dot-com/ --origin https://seven-lynx.github.io`, and uploads
  `dist/` as the `github-pages` artifact; `deploy` hands that artifact to Pages under `pages: write` and
  `id-token: write`, in the `github-pages` environment, which is where a reader sees the address. The
  build job holds `contents: read` and nothing else, so the token that renders the markdown cannot
  publish, and the job that publishes runs no script from the tree. The two flags ride one line because
  either alone writes half an address, and the deploy is the tree's only caller of `--origin` - which is
  why `test/publish.test.js` reads the workflow beside the three files that exist only when a build was
  told a host. `npm test` is not in it: the suite is `test.yml`'s job on the same push, and a deploy ships
  the tree `main` already holds. Pages is enabled on the repository with `GitHub Actions` as its source,
  which is a setting and not a file - `gh api -X POST repos/seven-lynx/seven-lynx-dot-com/pages -f
  build_type=workflow` writes it once, because `configure-pages`'s `enablement` documents a token other
  than `GITHUB_TOKEN` as its price. Before that push, `node src/serve.js`
  previews `dist/` on the loopback interface - `--root` names the tree (`dist`), `--port` the port
  (`8000`, and `0` for one the machine picks), `--base` the path it is served from, folded by the same
  rule `url()` folds it, so the deployed tree previews at the address it is served at. `/` and `/dir/`
  answer from their `index.html`, a miss answers `dist/404.html` - the page the host serves - and a
  path that climbs out of the root is a `404` naming the path rather than a file from the repository.
  It binds `127.0.0.1` and has no flag that widens it, its responses are `no-store`, and it rebuilds
  nothing and watches nothing: what it serves is the tree `node src/build.js` wrote.

  Every action those workflows use is pinned at or above the major that targets the Node 24 runtime,
  because an action left on Node 20 is a deprecation the runner annotates on every run and then stops
  running: `checkout@v5`, `setup-node@v5` and `upload-pages-artifact@v5` are the first of each whose
  `action.yml` reads `using: node24` - the last is composite, so the runtime that warns is the
  `upload-artifact` it wraps - read on 2026-12-05, and `test/publish.test.js` holds the floor, so the next
  pin is read against a number rather than a memory.

The deploy has run once, and the run is the evidence that bullet was missing. `07-deploy` pushed `main` at
`b1da067` on 2026-12-05; `pages.yml` built and deployed it as run 47534086619 - build 14s, deploy 8s, both
jobs green - and the artifact answers at `https://seven-lynx.github.io/seven-lynx-dot-com/`, which is the
address that line types. The setting this file cannot hold was already written, and that is what made the
push sufficient: `gh api repos/seven-lynx/seven-lynx-dot-com/pages` reads `"build_type":"workflow"`, so
`configure-pages`'s `enablement` never had to be paid for. `gh run list --workflow pages.yml` names every
run since, one per push, which is the sentence section 17 now rests on rather than a file nobody executed.

What was not chosen, and why. A framework (Astro, Eleventy) would move markdown, schemas and
image resizing into a dependency tree that needs a major migration on a site whose images are
a handful of screenshots, and it would put a build tool between a person and a page. Hand-
written HTML would make adding an article a copy of a page and a header change an edit in every
file. Both remain reachable decisions, because the content format above is plain markdown
with flat front matter, which any generator reads.

## 13. Suggested template functions

Each piece is a function in `src/render.js` that returns a string - no framework, no component tree,
no client-side hydration - and each is named for what it renders.

- `renderHeader`
- `renderPrimaryNav`
- `renderFooter`
- `renderHero`
- `renderAboutPreview`
- `renderAboutPage`
- `renderContactPage`
- `renderProjectCard`
- `renderArticleCard`
- `renderStatusBadge`
- `renderTagList`
- `renderSearchInput`
- `renderFilterControls`
- `renderTableOfContents`
- `renderSeries`
- `renderCodeBlock`
- `renderImageFigure`
- `renderRelatedContent`
- `renderEmptyState`
- `renderNotFound`

Keep the pieces consistent, but let project and article cards emphasize different information.

## 14. Search and discovery

Search should be useful without becoming a major subsystem.

For an initial release, index:

- Titles.
- Summaries.
- Tags.
- Main project descriptions.
- Article body text, if feasible.

Useful refinements:

- Filter by `Work` or `Articles`.
- Show short result excerpts.
- Support keyboard navigation.
- Provide a clear empty state and a way back to browsing.

If the content library is initially small, prioritize good categories and related links over complex search.

### What is set, and what is owed

`03-discovery/01` set the data and `03-discovery/02` set the controls that read it. `src/search.js`
builds `dist/search-index.json` during the build: one entry per page in `content/projects/` and
`content/articles/`, in the order the build read them, carrying the title, the summary, the tags, the
body's words and the route the page belongs to, with the link built by `url()` so the whole index moves
with `--base`. The four things section 12 indexes are in it, and nothing else. The step that chose what
to filter by chose `tags`, which this index already carries, and left `status`, `type` and `published`
out - the work list is six cards with no filter over it at all, so a field with no consumer never
arrived.

Set, on `/articles/` and nowhere else. `renderSearchInput` prints one labelled field,
`renderFilterControls` prints a `fieldset` whose `legend` names the tags the page's articles carry, and
`renderEmptyState` prints the sentence and the one way back a reader with no match needs. The page
prints the count, the script keeps the cards whose `data-url` the rule kept, and `src/query.js` holds
the rule and the wiring. `test/search.test.js` holds all of it: the rule against an index the suite
built, the wiring against a document with no browser under it, the three renderers, the `build` writing
the script byte for byte, and the Work index printing no control at all.

What this leaves owed, and to whom. Section 14's "filter by `Work` or `Articles`" is not written, and
that is the same decision as the work listing having no control: on a page that is one route, the `kind`
the index carries would filter every entry or none of them. "Show short result excerpts" is the card's
own summary, because the card is the result. Related work and related articles are `03-discovery/03`'s and
are set: each project page and each article page ends on the pages it shares a tag with, which is the tags
this index already carries read as a relation rather than as a filter, and section 8 states the rule.

## 15. Quality, performance, and maintenance

Set practical quality targets:

- Pages should load quickly on ordinary connections.
- Images should be sized for their display dimensions and use appropriate formats.
- Avoid heavy animations and unnecessary third-party scripts.
- Use meaningful page titles and descriptions.
- Provide a useful not-found page.
- Check links regularly.
- Keep project status and article update dates accurate.
- Add a basic content review before publishing changes.

### What is set, and what is owed

Two of this section's bullets are `03-discovery/04`'s, and they are `src/render.js`'s, `src/publish.js`'s
and the build's.

**Meaningful titles and descriptions.** Every page's head carries a `<title>` built by section 12's rule -
its own name and the site name - and a `<meta name="description">` that is the page's own `summary` and,
on a listing, the site's one line. With an origin the head also states where the page canonically lives
(`rel="canonical"`), what it is when it is shared (`og:title`, `og:description`, `og:type`, `og:url`,
`og:site_name`) and where the feed is, every one of them absolute; with no origin it states none of them,
because a canonical under a host nobody named is an address a crawler cannot fetch. `og:type` is `article`
on an article and a project page and `website` on the rest.

**A sitemap and a feed.** `dist/sitemap.xml` lists every route the site serves - home, both indexes and
their pages, About, Contact - and not the 404, because a miss is not a page to index. An article's `<lastmod>`
is its `updated` and then its `published`, in the file's own `YYYY-MM-DD`; a project page carries no date,
and a modification time invented for a crawler is a claim no file backs. `dist/feed.xml` is Atom 1.0 over
the articles, newest first by the same date and with ties in the order the build read them, each entry the
page's own title, summary and tags at its absolute address, with the file's day written as the RFC 3339
stamp Atom requires. `dist/robots.txt` welcomes every crawler and names the sitemap, so the file is found
rather than guessed at.

What is owed, and to whom. `og:image` is not written: this tree holds no picture, and a card with none is
`summary` rather than an address nothing serves. `.github/workflows/pages.yml` is the deploy, and it passes
the origin in the same line as `--base`, which is the one thing that puts the sitemap, the feed and the
robots file on the site at all: a push to `main` builds those three into the artifact Pages serves, and a
build told no origin - the preview's, and every local one - writes none of them and prints the line naming
the flag.
"Check links regularly" is `04-publishing/03`'s and it is a check over `dist/`, not over a sitemap:
`node src/links.js` reads every page the build wrote and resolves each `href`, each `src` and the one
`data-index` the Articles index fetches its search from against the files beside them. A value carrying a
scheme, or starting with `//`, is somebody else's address and is left alone - the call `url()` makes when
the page is rendered - while a path starting with `/` has to start with the prefix `url()` wrote, a
relative one resolves against the page it is on, `/` and `/dir/` land on `index.html`, and a fragment has
to name an `id` on the page it lands on. `--root` names the tree (`dist`), `--base` the path it was built
under, `--origin` the host it was built for: with an origin the site's own absolute addresses are resolved
after it is stripped - a canonical, a sitemap `<loc>`, a feed `<id>`, the `Sitemap:` line - and with no
origin those three files are read against the host they name themselves, because the path is the part
`--base` owns and the part that goes wrong. A break is one line and an exit code, and there are four
reasons and no fifth: not under the base, no file in the tree, no id for the fragment, not a path.
`test/links.test.js` builds one page of every type at the root, under `--base` and with `--origin`, and
hands a hand-written tree each of the four breaks, so every reason is proved by the tree that earns it.

**A performance budget.** Under Night Signal the sheet stays under 40 KB raw and the hero's inline
Signal Map SVG stays under 8 KB, because a page that waits for bytes a reader did not ask for is a page
whose work starts late. `node src/build.js` writes the sheet and the map into `dist/`, and
`test/styles.test.js` and `test/signal.test.js` hold the two ceilings.

**A picture, sized and weighed.** The second bullet is `06-authoring/04`'s, and it is `src/build.js`'s:
`IMAGE_POLICY` names the five extensions a page may point at and the 409600-byte ceiling one file may
weigh, `checkImages` refuses anything else by path and number before the first page is written, and
`docs/authoring.md` states the same two rules for the person choosing the file. `test/build.test.js`
proves both refusals and that a picture exactly at the ceiling still copies, and `test/docs.test.js`
reads the numbers out of the two pages, so the limit is one constant rather than a sentence a document
and a module can drift apart on. What the ceiling cannot judge is the dimensions it exists for:
telling a 2400-pixel screenshot from a 640-pixel one needs a decoder, this build has one dependency and
it is `marked`, so "sized for its display dimensions" stays a writer's judgement with a byte figure
behind it rather than a rule a command can keep.

## 16. Roadmap

### Phase 0: Bootstrap

- Pin marked, and commit the lockfile with it
- Add the licence the README already claims
- Start the changelog with its shape
- Refuse a commit that carries no changelog line
- Create the GitHub repository and its remote
- File findings as issues by default
- Repair the plan and name the decisions
- Run the suite on every push, and file an issue when main goes red

### Phase 1: Foundation

- Write the house rules and the skill router
- Retune the installed skills to this tree
- Write the identity and the one-line pitch
- Inventory the work and fix the status words
- Settle the content schema
- Parse front matter from calotype's shape
- Render one project page with marked
- Build the whole tree into dist

### Phase 2: Pages

- Set the header, the navigation and the footer
- Build the home page and the featured strip
- Build the Work index and the project page
- Build the Articles index and the article page
- Build About, Contact and the not-found page
- Set the dark visual system and the responsive rules

### Phase 3: Discovery

- Generate the search index from the content
- Add the filters, the results and the empty state
- Add related projects and articles by tag
- Write the metadata, the sitemap and the feed
- Make every page keyboard reachable and described
- Check contrast and reduced motion

### Phase 4: Publishing

- Add a local preview server
- Publish dist with a Pages workflow
- Check every internal link in dist
- Publish the first set of projects and articles
- Close the launch checklist in the plan

### Phase 5: Authoring

- Name the slice in the roadmap the order is kept in
- Print the type word on a project card, so the kind is a word and not only a hue
- Write the authoring article, so adding work is a page rather than a section of a design document
- Refuse an image the policy does not allow, before the build writes a page
- State what the site will not do, one line per refusal naming its replacement

### Phase 6: Deploy

- Name the deploy slice in the roadmap, so a finding the record cannot hold has a home a reader can see
- Push `main`, so the first deploy runs and section 17's tick has a run behind it
- Record the deploy where the claim is made, so the plan names the run and the address it answered at
- Push the record, so the evidence is not one clone's
- Close the issue the deploy answers, with the run in its closing comment

### Phase 7: Upkeep

- Name the upkeep slice in the roadmap, so two open tickets have a home a reader can see
- Pin every action to a runtime GitHub still runs, so a run stops annotating what it will stop running
- State the matcher a gate uses, so a `Verify:` line is not red on a tree that is already correct
- Push `main`, and read the annotation the bump should clear
- Close the two issues the segment answers, with the commit and the run in each comment

### Phase 8: Library

- Name the library slice in the roadmap, so three articles have a home a reader can see
- Write the front-matter article, so the parser's refusals are a page rather than a module
- Write the contrast article, so a ratio the sheet is held to is a claim a reader can check
- Write the preview article, so the preview's four refusals read as reasons rather than flags
- Lift the floor to six, so the library cannot shrink back to three without a red suite
- Push `main`, so the three new articles answer at the addresses their cards link

### Phase 9: Field articles

- Name the field-guides slice in the roadmap, so the six pages of one article have a home a reader can see
- State the series in the content model, so two pages of one article are one tree rather than two cards
- Render the series block, so the tree is built by `url()` and not by a link no base can move
- Dress the series in the sheet, so a class the pages print is a class the sheet answers
- Write the article root and the map, so every entry under `docs/` has a line a reader can find
- Write the five parts, one page each, so a beginner is walked from the box to the interlock
- Hold the series in the content suite, so a series with a gap in its parts is a red run
- Lift the floor to twelve, so the library cannot lose six pages without a red suite
- Push `main`, so the six pages answer at the addresses their navigation links

### Phase 10: Night Signal

- Name the redesign slice in the roadmap, so four steps and 1,035 inserted lines have a home a reader can see
- Fold the two systems into one, so section 9 states the sheet it describes rather than amending itself

### Phase 11: Articles

- Let an article carry media, so the plan and the authoring page state the body elements section 8 promises
- Rename the content type to Articles, so the route, the directory and the page's own word agree
- Render article media through `url()`, so a picture and a video survive `--base` like every other link

### Phase 12: Release

- Name the release slice in the roadmap, so the version this site publishes has a home a reader can see
- Cut `0.1.0` out of the fold, so the bullets this tree has accumulated are a version rather than a running list
- Retire the sentence that says the site has not shipped, so a page that described the tree before the release stops describing it
- Tag `v0.1.0` and read it back, so `doctor`'s one warning has a ref and a release page behind it

### Phase 13: Articles for readers

- Name the retirement slice in the roadmap, so six pages leaving the library has a home a reader can see
- Retire the six articles that read as notes, so the library is writing a reader can use, and the floor moves with it

### Phase 14: Sharpened surface

- Name the surface slice in the roadmap, so a change to the way the site looks has a home a reader can see
- Widen the scale and give the masthead air, so the page reads as a design rather than as dressed text

## 17. Launch checklist

- [x] Home page clearly explains what the portfolio contains - `src/render.js` writes the site's name, its pitch, the selected work and the selected articles as one page, and `test/pages.test.js` holds each of those parts on `dist/index.html`.
- [x] Featured projects have accurate statuses and working links - `content/projects/` carries one page per project, `test/content.test.js` holds each `status` to one of the four words section 11 names, and `src/links.js` resolves every link the pages print.
- [x] Articles have clear titles, summaries, and readable layouts - `content/articles/` holds seven pages whose fields and `##` headings `test/content.test.js` holds, and `test/styles.test.js` proves every class an article page prints is dressed by the one sheet.
- [x] Every image has appropriate alternative text or is marked decorative - `test/pages.test.js` refuses an `images.N.path` with no `images.N.alt` beside it, and `test/a11y.test.js` reads every `img` a build wrote; no page prints a figure today because the content tree holds no picture, so section 15's policy is what keeps the next one honest.
- [x] Keyboard focus is visible throughout the site - `src/styles.css` prints one `:focus-visible` ring in the accent and never removes it, and `test/a11y.test.js` proves the skip link is the first tab stop on every page.
- [x] Pages work at mobile, tablet, and desktop widths - `src/styles.css` grows the layout in the breakpoints section 10 names, written narrowest first, and `test/styles.test.js` reads them out of the sheet.
- [x] Contrast and reduced-motion behavior have been checked - `test/a11y.test.js` computes the ratio of every pair from the sheet's own `:root` tokens, and holds motion to the budget: every transition, animation and keyframe inside the one `prefers-reduced-motion: no-preference` guard, no infinite animation, a `prefers-reduced-motion: reduce` override disabling `@view-transition`, and no transition over 240ms; `test/styles.test.js` holds the sheet's new tokens and the sticky header's solid fallback.
- [x] Performance targets hold under Night Signal - the sheet stays under 40 KB raw and the hero's inline Signal Map SVG stays under 8 KB; `test/styles.test.js` holds the sheet ceiling and `src/build.js` prints every file size it writes.
- [x] Page titles, descriptions, and not-found behavior are in place - `src/render.js` writes one `<title>` and one description per page, `test/pages.test.js` holds both, and `test/build.test.js` holds `dist/404.html` beside them.
- [x] Contact route works and does not expose unfinished placeholder content - `content/contact.md` offers an address, `src/render.js` turns it into an action, and `test/content.test.js` refuses the page if it offers neither of the two ways in.
- [x] The site has a simple, repeatable publishing process - `.github/workflows/pages.yml` builds `dist/` on a push to `main` and hands it to Pages, and `test/publish.test.js` holds that build line and the two permissions it runs under; the push at `b1da067` on 2026-12-05 ran it as run 47534086619, build and deploy both green, and the artifact answers at `https://seven-lynx.github.io/seven-lynx-dot-com/` with `/work/`, `/articles/`, `sitemap.xml`, `feed.xml` and `robots.txt` all reading 200 and a miss reading 404, so `gh run list --workflow pages.yml` names a run rather than a promise.

All ten were closed on 2026-12-05, against the tree at `b87d16d`: `npm test` runs 217 tests and all 217 pass, `node src/build.js --base /seven-lynx-dot-com/ --origin https://seven-lynx.github.io` writes 22 files, and `node src/links.js` reads 16 pages with 230 internal links and finds none broken. The list is a claim about the tree rather than a promise about it, so `test/plan.test.js` reads it: an unticked box, a line that names no file, or a citation this tree has not got is a red suite.

**Recommended first release:** a strong home page, a Work listing with a few carefully documented projects, an Articles index with several useful articles, and complete About and Contact pages. A focused, finished portfolio will make a stronger impression than a large site filled with empty sections.

## 18. Working agreements

The rules that are not about how the site looks, and that are the ones most likely to be re-decided by
accident. They are written here as well as in `.clinerules/` because the rules are local to a clone
and this file is committed.

### A finding is fixed, stepped, or filed

A typo, a wrong word, a line the step owns: fixed in that step's diff, and named in the commit. A
defect with a `Verify:` that can fail, in a segment that exists: a new step in that segment. Anything
else a run noticed and did not fix: a GitHub issue on `seven-lynx/seven-lynx-dot-com`, filed before
the turn ends.

The third row is the default and not the exception: out of scope is not out of sight. A note in
`.rundown/events.jsonl` is how the body is drafted and how the issue number gets back into the
record. It is never where a finding stops, because the log is local to one clone and a reader
without this machine cannot open it.

The body carries the `file:line` it was found at, the command that showed it, and the output verbatim.
A number carries its corpus and its date, or the issue is a wish with a form around it. Dedupe is a
search before a title is typed, `.github/ISSUE_TEMPLATE/` asks for those three fields at the point of
writing, and a finding about another repository's surface is filed there instead of here.

### Every commit carries a line in CHANGELOG.md

One bullet under `## [Unreleased]`, under the heading the commit's own type names: `feat` is Added,
`fix` is Fixed, `docs` is Docs, `test` is Tests, and anything else is Changed. The line rides the
commit that makes the change, so the changelog is the fold of the history rather than a summary
written afterward.

`.githooks/pre-commit` refuses a commit that stages no new bullet, `npm run hooks` arms it in a
clone, and `.gitattributes` keeps the hook LF, because a CRLF shebang is a hook that never runs.
`test/changelog.test.js` holds the page's shape and the hook holds its currency: CI checks out a
single commit, so a test cannot see the history the hook is guarding.

One bullet is one commit's line, and a line a later commit appends is a bullet of its own rather than
a sentence joined to the one above it: holding a bullet against its commit is what makes this file a
fold rather than a summary. A category is named once under `## [Unreleased]`, however many commits
wrote it, and a section the page names is spelled the way the file it cites heads it - `Behavior` in
`.github/PULL_REQUEST_TEMPLATE.md`, which is why `9bbb7cd`'s sentence appended to another commit's
bullet, and its British spelling, were one defect rather than two (issue #11).
`test/changelog.test.js` refuses the three shapes.

### The licence is MIT, and it is a file

`LICENSE` holds the MIT text for `seven-lynx`. The `license` field in `package.json` and the licence
line in the README say the same word, and `test/docs.test.js` fails if the three drift apart. A licence
claim with no file is the one documentation defect a reader sees from the repository page itself.

### A gate matches with `/C:`, never `/X`

`rundown done --verify` runs a step's `Verify:` through `cmd.exe`, and a tool that answers on one line
writes it with an LF: `gh issue view 5 --json state --jq .state` prints `CLOSED` and a line feed.
Microsoft's `findstr /X` matches a whole line only when the line ends CRLF, so it reads a closed ticket
as a mismatch and the gate exits 1 on a tree that is correct - which is what `07-deploy/05` did at
2026-12-05T15:07:29Z, and what issue #7 holds. `/C:` matches the text anywhere on the line and cannot
match `OPEN`, so it is the matcher a gate uses; a tool whose output cannot be matched that way is
normalized before it is matched. PowerShell is not the shell a `Verify:` runs in: it re-encodes a native
tool's output to CRLF on the way into a pipeline, so the same line exits 0 there and exits 1 under
`cmd.exe`, which hides the failure rather than showing it. `test/plan.test.js` holds this heading, and
`.clinerules/00-core.md` section 4 and `.github/skills/next-task/SKILL.md` section 3 state the same rule
for the two guidance files a clone reads, neither of which is committed.

## 19. Will not do

A refusal is a decision, and a decision nobody wrote down is one that gets re-decided by accident. Each
line below names the file or the rule that does the refusing, because a refusal with nothing behind it
is a preference. `test/plan.test.js` reads this section: one line per refusal, and every line names
something a reader can open.

- **Analytics of any kind.** No page loads a script that reports a reader: `dist/query.js` is the only file the site serves as code, `test/search.test.js` holds it as the one `<script>` any page prints, and a number about a reader is not worth the request that collects it.
- **Comments.** An article is a file in `content/articles/`, so the conversation about it belongs where the file is - the repository's issues, the ladder section 18 states - rather than a form the site would have to receive.
- **A CMS, an editor or a preview UI.** `content/` is markdown in version control and adding work is adding a file, `docs/authoring.md`, so the editor is whatever a person already writes in and `node src/build.js` is the preview.
- **A newsletter, or an email address collected at all.** `content/contact.md` offers the ways to reach a person and nothing on the site asks for an address in return, because there is no server to store one and no list to serve.
- **A server, a database or a function.** Every page is a file `node src/build.js` wrote, and `src/serve.js` is a preview of that tree on the loopback interface - so the site answers with files or it does not answer.
- **A second client script.** `dist/query.js` is the only JavaScript the site serves, and section 12 makes a second one a decision for this plan rather than an install; a line here is what that decision would have to retire.
- **A search service.** `dist/search-index.json` is built by the same command that writes the pages and read by `dist/query.js` in the browser, so a query never leaves the page it was typed on and no index leaves this repository.
- **A third-party font, icon set or CDN.** A page loads `dist/styles.css` and nothing else over the network, because `renderHead` links the sheet through `url()` and this repository is where that file lives, so a reader's browser talks to one host.
- **A date this repository does not have.** A status is read from a release tag and an `updated` field is written by an edit; nothing infers either from a commit, which is why section 7 names the day its inventory was read rather than leaving a year to guess at.
