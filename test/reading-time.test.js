// `src/reading-time.js` on its own terms: a body of markdown in, the words a reader reads and the minutes
// those words earn out. The suite proves the count against a fixture whose prose somebody counted by hand,
// rather than against a page the build wrote, because a test that reads the thing it guards proves the thing
// agrees with itself and nothing else.
//
// `docs/plan.md` section 11 states the rule: the count is over the body at 238 words a minute, a fenced block,
// an image and a `<video>` are left out, inline code and a link's words stay in, and the minutes round up so a
// page is never given zero.

import test from 'node:test';
import assert from 'node:assert/strict';

import { WORDS_PER_MINUTE, wordsIn, readingMinutes } from '../src/reading-time.js';

/** One line of prose, four words: nobody has to count a paragraph twice to check this. */
const FOUR = 'one two three four';

test('the rate the count uses is the one section 11 states', () => {
  assert.equal(WORDS_PER_MINUTE, 238, 'the rate moved, and the plan states 238 words a minute');
});

test('a body counts its prose and nothing else on the first reading', () => {
  assert.equal(wordsIn(FOUR), 4, 'four words are four words');
  assert.equal(wordsIn(''), 0, 'an empty body holds no words');
  assert.equal(wordsIn('   \n\n  '), 0, 'whitespace is not a word');
});

test('a heading and a list bullet count their words rather than their markers', () => {
  assert.equal(wordsIn('## Overview'), 1, 'a `##` is the page shape, not a word');
  assert.equal(wordsIn('- one two'), 2, 'a `- ` is the page shape, not a word');
  assert.equal(wordsIn('3. one two'), 2, 'a `3. ` is the page shape, not a word');
  assert.equal(wordsIn('> one two'), 2, 'a `> ` is the page shape, not a word');
});

test('a fenced block is a listing, and it leaves the count', () => {
  const body = ['one two', '```js', 'const a = 1;', 'const b = 2;', '```', 'three four'].join('\n');
  assert.equal(wordsIn(body), 4, 'the eight words inside the fence are a listing a reader skims, not prose');
});

test('a fence with no closing line is prose that was never closed, so it is still text on the page', () => {
  const body = ['one two', '```js', 'const a = 1;'].join('\n');
  assert.ok(wordsIn(body) > 4, 'an unclosed fence is not a listing, and the page prints its lines');
});

test('an image leaves the count, because its alt text is the figure\'s and not the article\'s prose', () => {
  const body = 'one two ![a screenshot of the settings page](images/step-01.webp) three four';
  assert.equal(wordsIn(body), 4, 'the picture and its alt text are one figure, not seven words');
});

test('a video element leaves the count, and so does the source it names', () => {
  const body = [
    'one two',
    '<video controls src="video/demo.mp4" poster="images/hero.webp">Your browser cannot play this.</video>',
    'three four',
  ].join('\n');
  assert.equal(wordsIn(body), 4, 'a player is not prose a reader reads back to themselves');
});

test('inline code and a link\'s words stay in, because a reader reads them', () => {
  assert.equal(wordsIn('one `npm test` two'), 4, '`npm test` is two words a reader takes in');
  assert.equal(wordsIn('one [the guide](https://example.com/a page) two'), 4, 'a link prints its words, not its address');
});

test('the minutes round up, so a page is never given zero', () => {
  assert.equal(readingMinutes(''), 1, 'an empty body is a one minute page rather than a zero minute one');
  assert.equal(readingMinutes(FOUR), 1, 'four words are a minute');
  assert.equal(readingMinutes(Array(WORDS_PER_MINUTE).fill('word').join(' ')), 1, 'exactly the rate is one minute');
  assert.equal(readingMinutes(Array(WORDS_PER_MINUTE + 1).fill('word').join(' ')), 2, 'a word past the rate is the next minute');
});

test('a real article body is counted once, and the answer is the same twice', () => {
  const body = `${'word '.repeat(1000)}\n\`\`\`\n${'code '.repeat(500)}\n\`\`\`\n`;
  const first = readingMinutes(body);
  assert.equal(readingMinutes(body), first, 'the count is a function of the body and of nothing else');
  assert.equal(first, Math.ceil(1000 / WORDS_PER_MINUTE), 'a thousand words of prose and five hundred of listing is five minutes');
});
