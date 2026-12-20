---
title: "Contrast you can measure"
slug: "contrast-you-can-measure"
summary: "Fifteen colour pairs, computed from the stylesheet's own tokens, and the one that failed the measurement and was fixed."
published: "2026-12-05"
featured: "false"
tags: [accessibility, css, web]
reading_time: "5"
table_of_contents: "true"
---

## Overview

A dark theme fails in a direction nobody notices. Text gets quieter by a shade, then by another shade, and
each step looks fine on the screen it was chosen on; the reader who pays for it is the one whose eyes or
monitor are not the ones the sheet was designed on. Rules about contrast that live in a checklist get
skipped, because nobody can check twelve pairs by eye and be sure.

This site measures instead. `test/a11y.test.js` computes WCAG's contrast ratio for fifteen pairs of colours,
from the stylesheet's own tokens, and fails the suite when one of them drops under the ratio its size asks
for. This article is the measurement, the one defect it found, and the thing it still cannot see.

## The tokens are the only colours

The measurement can only work because of a rule the sheet already keeps: every colour is a custom property
declared once in `:root`, and a rule uses the token rather than a hex value (`src/styles.css:6-9`). Ten of
those names are stated in `docs/plan.md` section 9, and `test/styles.test.js` reads them out of the plan
rather than trusting the sheet to remember them.

That restriction is what makes a ratio a fact about the site rather than about one rule. `tokens()` at
`test/a11y.test.js:301` reads the `:root` block with one regex, so the measurement and the stylesheet cannot
disagree about what `--color-text` is: there is exactly one place it is written down.

Three shades exist beyond the plan's ten, and each has one job rather than a mood. `--color-accent-strong`
is the accent under a pointer, `--color-on-accent` is the word printed on an accent fill, and
`--color-border-strong` is the boundary of the one control on the site (`src/styles.css:37-47`). The third
is the one the measurement found.

## WCAG's luminance, in a dozen lines

WCAG's ratio is two steps and no magic. A colour's relative luminance weights its red, green and blue
channels, and a linearisation step handles the fact that a channel value is not proportional to the light it
represents:

- `luminance()` at `:308-313`: divide each channel by 255, map it through
  `value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4`, and weight the three
  `0.2126`, `0.7152` and `0.0722`, because green carries most of what a person sees.
- `contrast()` at `:315-319`: sort the two luminances, put the lighter one over the darker, and add `0.05`
  to both sides - `(light + 0.05) / (dark + 0.05)`.

The `0.05` is why no ratio is ever 1:1 or infinite: black on black measures 1, and the brightest possible
pair measures 21.

Two thresholds, and only two, appear in the file: **4.5** for body text (WCAG 1.4.3) and **3** for a large
one or the boundary that identifies a control (1.4.11 and 1.4.3's larger-text exception). Nothing here
invents a third number.

## Fifteen pairs, and the one that failed

`PAIRS` at `:327-343` is fifteen `[what, over, under, least]` rows, and the order is the order a reader meets
them: the words on the page and on a card, the quieter words, a link, the accent under a pointer, a quote
rule, the two status shades, the word printed on an accent fill, and the two ways the search field's
boundary is read. The test walks the rows, measures each pair from the tokens, and names the pair and the
number when one misses.

The tightest pairs in the sheet today measure:

- the words on a raised card: **15.13:1** against a floor of 4.5
- the quieter words on a raised card: **7.56:1**
- a link on a card: **11.85:1**
- a warning status on a card: **11.26:1**, and a success status **11.85:1**
- the word on an accent fill: **12.75:1**

Every one of those is comfortable, and the reason they are is that the measurement ran when the sheet was
young enough to change. The row that failed was the last two: `--color-border` drawn around the search
field, which is the line that says where a text box begins. It measured **1.26:1** against the raised panel
behind it, where WCAG 1.4.11 asks 3:1 of the boundary of a control. A hairline that reads as tasteful
decoration on a card is a field a reader cannot find when it surrounds one.

The fix was a token rather than a value, because a shade typed into a rule is a second palette waiting to
happen. `--color-border-strong` is `#64748b`: **3.48:1** on the field's own fill and **3.77:1** on the panel,
and `.search input` is the only rule that wears it while every hairline keeps `--color-border`. The second
test at `:358-372` holds both halves of that: the field's rule has to wear the strong token, and
`--color-border` has to stay under 3:1, so the day the hairline clears the ratio the two tokens are one token
and the extra one has no job left.

That assertion is the interesting one. It is not checking that a colour is pretty; it is checking that the
reason for a second token still exists. A suite that only tested the field would keep passing after
somebody brightened the hairline into a duplicate, and the duplicate would survive until somebody wondered
why there were two.

## What a test can and cannot see

The same file holds the other half of section 10's motion budget, and it is the same shape of claim: one
`@media (prefers-reduced-motion: no-preference)` block, no `animation`, no `@keyframes`, no transition
outside the guard, no transitioned property outside a closed list, and no duration over 200ms. A rule that
escapes the guard fails a test, which is the only way a reader who asked for less motion is guaranteed none
rather than promised it.

What none of this sees is whether the page reads well. Contrast is arithmetic and a machine can do it;
legibility is a person at 320 pixels, with the text at the size they actually use, deciding whether the
article is worth the scroll. So the file proves the part that arithmetic can settle and says nothing about the
rest - and the rest is why `docs/plan.md` section 10 asks for a keyboard and a narrow window rather than a
second measurement.

The other limit is worth naming too: a ratio is about two colours meeting, so it says nothing about whether
colour is the only thing carrying a meaning. That is why a status prints its word as well as its shade, and
why the field and the filter are labelled controls rather than coloured boxes. A measurement and a rule
about meaning are two different jobs, and the sheet needs both.

