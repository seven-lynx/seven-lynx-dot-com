// The reading time a page prints, taken from the page rather than stated in its front matter. `docs/plan.md`
// section 11 says the number is measured at 238 words a minute, and this module is the one measurement the
// renderer, the build and the suite all ask for - so a card cannot disagree with its page, and a page whose
// text grew cannot carry the number the text used to earn.
//
// The count is over the body under the front matter, and it is deliberately not the count the search index
// takes. A reader scrolls a listing's lines too, but at the pace of a listing; a heading is read, so it
// counts; an image's alt text is read by some readers and not others, so the picture is left out and the alt
// is left to the description it belongs to. Inline code and a link's own words stay in, because a reader
// reads them.

import { marked } from 'marked';

/**
 * The rate `docs/plan.md` section 11 states, in words a minute. It is Medium's published figure for prose
 * read on a screen, and it is here rather than in a caller so the one number has one home.
 */
export const WORDS_PER_MINUTE = 238;

/**
 * A fenced block is a listing, and a listing is not read at the pace of a sentence: the fence and everything
 * between the two lines that open and close it leave the count.
 */
const FENCE = /^```[^\n]*\n[\s\S]*?^```[ \t]*$/gm;

/** An image is a picture and its alt text, and the alt text is the figure's, not the article's prose. */
const IMAGE = /!\[[^\]]*\]\([^)]*\)/g;

/** A `<video>` element is a player: the source and the fallback text are not words a reader reads back. */
const VIDEO = /<video\b[\s\S]*?<\/video\s*>/gi;

/**
 * A link prints its own words and not its address, which is a place the page sends a reader rather than a
 * sentence the reader reads. The words stay; the parentheses and everything between them go.
 */
const LINK = /\[([^\]]*)\]\([^)]*\)/g;

/** A heading marker, a list bullet and a quote marker are the page's shape rather than its words. */
const MARKS = /^[ \t]{0,3}(?:#{1,6}[ \t]+|[-*+][ \t]+|\d+[.)][ \t]+|>[ \t]?)/gm;

/**
 * The prose of one article body, as the words a reader reads. `wordsIn` takes the markdown under an article's
 * front matter - not the front matter itself, which is a page's labels rather than its writing - and answers
 * how many words are left once the listings, the pictures and the players are out of it.
 */
export function wordsIn(body) {
  const prose = String(body ?? '')
    .replace(FENCE, ' ')
    .replace(VIDEO, ' ')
    .replace(IMAGE, ' ')
    .replace(LINK, '$1')
    .replace(MARKS, '');
  const words = prose.split(/\s+/).filter((word) => word !== '');
  return words.length;
}

/**
 * The minutes a body earns, rounded up so a page is never given zero: a one-sentence page is one minute,
 * not a decimal a card has to format and a reader has to interpret. The answer is a whole number of minutes
 * and it is the one number a card and its page both print.
 */
export function readingMinutes(body) {
  const words = wordsIn(body);
  return Math.max(1, Math.ceil(words / WORDS_PER_MINUTE));
}

/**
 * A body reduced to its readings by `marked`, for a caller that has to know what the renderer will actually
 * print. The build renders the body once and counts this text, so a page's minutes are taken over the same
 * words the page prints rather than over a second reading of the markdown that could disagree with it.
 */
export function wordsInHtml(html) {
  const text = marked.parse(String(html ?? ''), { async: false });
  return wordsIn(String(text).replace(/<[^>]+>/g, ' '));
}
