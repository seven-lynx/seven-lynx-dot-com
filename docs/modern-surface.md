# Modern surface

This page records the surface seven-lynx-dot-com ships after Night Signal. It is the direction the
site's stylesheet, templates and two client scripts are held to, and it is derived from the design
field guide at `C:\Users\Seito\.openclaw\workspace\coordinator\reports\2026-12-22-researcher-website-design.md`
(read 2026-12-22, covering twelve live sites and the local build at `7785c67`). The report's
recommended direction is Direction A, **Field Manual**; the plan carries the same decision in
section 9 and the script rules in section 19.

## Art direction

**Field Manual** treats the site as an independent technical publication: software is documented
as field specimens and articles are essays and chapters, and the two forms share one printed
surface. It is warm, editorial and specific to the work rather than a dark developer template.

### Palette

The palette is warm paper and ink with one vermilion accent and one pine secondary. The values
were measured from the report's palette on 2026-12-22 and checked against the WCAG ratios the
stylesheet proves in `test/a11y.test.js`:

| Token | Value | Job |
| --- | --- | --- |
| `--color-background` | `#f3eee3` | page paper; 15.77:1 against ink |
| `--color-surface` | `#e8e0d1` | alternate band and quiet panels |
| `--color-surface-raised` | `#efe7d7` | fields and raised surfaces |
| `--color-border` | `#c9bfae` | decorative rules only |
| `--color-border-strong` | `#7a7162` | control boundaries; at least 3:1 on both surfaces |
| `--color-grid` | `#d8cfbe` | the editorial grid and leader rules |
| `--color-panel` | `rgba(243, 238, 227, 0.94)` | the translucent sticky header panel |
| `--color-text` | `#17150f` | body ink |
| `--color-text-muted` | `#5b5549` | secondary text; 6.39:1 on paper |
| `--color-accent` | `#b23a1d` | links, labels and primary actions; 5.16:1 on paper |
| `--color-accent-strong` | `#8c2d15` | the accent under a pointer; 7.26:1 on paper |
| `--color-accent-secondary` | `#1f4d3a` | pine for category marks and diagrams; 8.32:1 on paper |
| `--color-accent-glow` | `rgba(178, 58, 29, 0.12)` | a quiet selection or focus wash, never a radial glow |
| `--color-success` | `#1f4d3a` | released status |
| `--color-warning` | `#7a4a00` | experimental status; 5.71:1 on a surface |
| `--color-on-accent` | `#fff9ee` | the word printed on an accent fill; 5.70:1 on the accent |
| `--color-code-bg` | `#151713` | dark code surface |
| `--color-code-text` | `#ede7d8` | code text; 14.63:1 on the code surface |

There is no gradient, no glow, no dark-mode inversion and no paper texture image: a flat warm
tint and one-pixel rules carry the surface.

### Typography

- **Display:** Newsreader (variable serif, weights 400-700, italic for accents). It sets the
  masthead, page titles, project names, article titles, pull quotes and figure numbers. The scale
  is `--text-display: clamp(3rem, 9vw, 7rem)` for the home masthead and
  `--text-title: clamp(2.25rem, 5.5vw, 4rem)` for a page `h1`, with tight leading and slight
  negative tracking.
- **Body and UI:** Public Sans (400/500/600), 17-19 px body at 1.65 line height and a 40rem prose
  measure.
- **Meta and code:** IBM Plex Mono (400/500), 12-14 px for metadata, dates, tags and code. The
  stack is self-hosted in principle; this tree ships no font file, so each stack names the family
  and falls back to Iowan Old Style/Georgia, the system sans and ui-monospace. Any future WOFF2
  subset stays inside the one-file 100 KB font budget section 15 sets.

### Grid and layout

A mobile-first 12-column editorial grid, 72rem page width, 1.5-2rem gutters, one-pixel rules and
at most a 2px card corner (`--radius-card`). Plain cards and uniform boxes are no longer the
layout primitive:

- The home is a magazine cover: a compact masthead, a two-column editorial block with the wordmark,
  the pitch and the actions, a feature plate, then a numbered work ledger and an article strip.
- The Work index is a numbered catalogue with the same rows and a type/status metadata column.
- An article page has a reading measure with a sticky contents rail, a two-pixel progress rule and
  figure plates.
- A project page is a dossier: title and standfirst, facts strip, hero plate, prose with captions.
- About and Contact are a colophon and a letter, not cards.

### Imagery

Real project plates are the imagery: screenshots, diagrams and the project page's own first image,
given a frame and a caption. Where a project has no image yet, the plate is typographic - the
project name, type and status on a grid - and never a fake abstract network diagram. No stock
photography, no generated 3D object and no image that is not the work.

## Interaction model

Every state starts complete in the HTML; JavaScript adds enrichment and never owns the content.
Pointer, keyboard, URL and scroll each have a defined effect, and each degrades to an ordinary
link or list.

| Trigger | State that changes | Fallback |
| --- | --- | --- |
| Hover or focus a work-index row | The large preview panel shows that project's plate, name, type, status and summary; the focused row gets the active rule; the arrow moves 4px | Panel keeps the first project visible; rows are ordinary links with visible text |
| Arrow keys in the work index | Left/Right and Up/Down/Home/End move focus across numbered rows and update the preview | Native Tab order reaches every row; no arrow handling is needed to read the list |
| Hover or focus an article-strip row | The strip's note shows the focused article's date, reading time and summary; the row carries the active rule | Each row is a normal article link with title, date and reading time; the note rests on the first article |
| Click a work row, article row or action | Normal navigation; where supported, a shared-element view transition carries the plate or masthead into the detail page | An ordinary page load with no transition; reduced motion skips the transition entirely |
| Type in the Articles search | The list filters against the prebuilt index, the count announces politely, and the empty state appears only when nothing matches; `q` is mirrored in the URL | The full article list is printed; controls stay hidden until the script marks them ready |
| Choose a topic chip on the Articles index | The list filters to that tag and `tag` is mirrored in the URL with `q`; Back/Forward restores the state | All articles and a plain topic list remain readable without JavaScript |
| Scroll an article | The two-pixel reading-progress rule advances and the sticky contents rail marks the section in view | The contents links work as plain fragment links; no content depends on scroll position |
| Open a Work quick look | Native `<details>` reveals type, status, topics and links for that project | Native disclosure works with no JavaScript and with keyboard Enter/Space |
| Scroll the page at any width | The header condenses to its compact height and shows the current section label; the compact header keeps every link reachable | The full header is the base state; the condensed state only reduces padding and reveals a label |
| Focus any interactive element | A visible 2px accent focus ring stays on screen and the hover treatment mirrors focus | The ring is CSS and never removed |
| URL on `/articles/` | `q` and `tag` query parameters are read on arrival and written with `URLSearchParams` and `history.replaceState`; `popstate` restores them | The URL is ignored and the complete list remains readable |

URL state is limited to the Articles index and stores no preference in `localStorage`. No filter
is ever sticky enough to hide the way back to every article. The 28-tag wall is retired: topics
are one short row of chips plus a disclosure of the rest, and All is always present.

## Motion

The motion budget is deliberately small and stateful:

- Hover and focus feedback: 160-240ms colour, border and 4px arrow/row movement. No text scaling.
- Work preview crossfade and article-strip note change: 180-220ms opacity or colour only.
- Shared-element page transition: 280-340ms for a plate or masthead where the browser supports
  `@view-transition`; normal navigation is the fallback.
- One masthead reveal: 240ms one-shot translate/opacity; no looping, no parallax, no cursor
  follower and no scroll-jacking.
- Reading progress is a 2px rule driven by the page's scroll position; article text is never
  hidden or faded behind a threshold.
- Every `transition`, `animation` and `@keyframes` rule sits inside the single
  `@media (prefers-reduced-motion: no-preference)` block. The `prefers-reduced-motion: reduce`
  block sets `animation: none` on the reveals and `@view-transition { navigation: none; }`.
  Base state is fully visible, so a browser that never animates loses nothing.
- No infinite animation and no transition over 240ms, except the one-shot reveal and the
  cross-document transition budget named above.

## Client-script architecture and byte budget

The site serves exactly two small same-origin ES modules, both plain files in `src/` copied to
`dist/` by `src/build.js` and linked through `url()` so `--base` moves them:

1. **`src/site.js` -> `dist/site.js`**, loaded on every page with `type="module"`. It owns the
   shared shell and reading state: the sticky header condense/section label, the home work-index
   preview and arrow-key movement, the article strip state, the reading-progress rule, the active
   contents rail and progressive enhancement for `<details>`. Its logic is exported as small
   functions that accept the document and window-like objects as arguments so `node:test` can
   prove them without a browser. Budget: **at most 13 KB raw**.
2. **`src/query.js` -> `dist/query.js`**, loaded only on `/articles/`. It keeps the existing
   article search/filter rule (`findEntries`) and adds URL state (`q`, `tag`) with
   `URLSearchParams` and the History API. Its rule stays a pure export and its wiring takes the
   document, location, history and loader as arguments. Budget: **at most 13 KB raw**.

The combined raw JavaScript ceiling is **25 KB**, the `PERFORMANCE_BUDGETS.js` value in
`src/build.js`; the stylesheet stays under its 40 KB raw ceiling. There is no bundler for the
shell, no framework, no third-party script, no inline script and no network call beyond the
same-origin index fetch on `/articles/`. Both scripts are additive: with JavaScript disabled, every
route still renders a complete readable list or article, and all controls that the script cannot
make work are hidden rather than presented as dead.

The flagship bench routes are the one route-scoped exception to that raw-byte pair. `src/flagship/`
holds the WebGL arm and the 2D-canvas baseline; `src/build.js` bundles them with the pinned
build-time `esbuild` and pinned `three` (MIT) into `dist/flagship/caustic.js` and
`dist/flagship/caustic-2d.js`. The WebGL bundle loads only on `/flagship/caustic/`, the baseline
bundle only on `/flagship/caustic-2d/`, and neither is loaded by an article or shell page. The
flagship route's JavaScript is held to a **220 KB brotli** ceiling (`FLAGSHIP` values in
`PERFORMANCE_BUDGETS` and `test/performance-budget.test.js`), while `site.js` and `query.js` keep
their 13 KB raw each and 25 KB combined ceilings. The measured numbers and the bake-off verdict are
in `docs/flagship-bench.md`.

## Retired Night Signal rules

The following Night Signal decisions are retired by the plan's section 9 and section 19:

- The near-black navy, mint and periwinkle palette, the deep neutral ramp and the radial glow.
- The fixed dot-grid background field and the one-shot hero radial sweep.
- The Signal Map hero (`src/signal.js` and its inline SVG node alongside the hero copy) and the
  signal-map counts strip.
- The system-sans display stack as the site's identity face; the new display voice is the
  Newsreader serif.
- Uniform rounded cards and the three-column equal-card grid as the primary index layout.
- The 28-tag radio wall as the Articles filter; topics are chips with a permanent All and a
  disclosure of the remaining topics.
- Ambient, looping or decorative motion; only the state the visitor causes moves the page.
- The single-script rule in section 19: the plan now permits the two named scripts above with
  their named budgets instead of one script loaded only on the Articles index.

The dark code surface remains for code blocks only; it is a reading aid, not the page palette.
