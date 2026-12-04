// Section 11 of `docs/plan.md` states the front matter grammar: a flat `key: value` block between
// two `---` fences, and exactly three shapes beyond a scalar - an inline list, a dotted key naming a
// group, and a numbered key naming one image and one field of it. This file holds that grammar, as
// shapes and as refusals with a line number, because a field silently dropped is a page that renders
// without it.
//
// Every fixture is a string built here, so the parser is proved on its own terms and a page added
// under `content/` cannot turn a grammar test red. The pages themselves are swept by
// `test/content.test.js`, which reads this same module, so a page the parser cannot read fails there
// and this file still says which shape was wrong.

import assert from 'node:assert/strict';
import test from 'node:test';

import { FrontMatterError, parseFrontMatter } from '../src/frontmatter.js';

/** A page with one of every shape: a quoted scalar, a list, a dotted key and a numbered pair. */
const PAGE = [
  '---',
  'title: "calotype"',
  'slug: "calotype"',
  'featured: "false"',
  'reading_time: "4"',
  'tags: [cli, image-generation, prompt-templates, local-first]',
  'links.repository: "https://github.com/seven-lynx/calotype"',
  'links.documentation: ""',
  'images.1.path: "images/project-preview.webp"',
  'images.1.alt: "The project\'s main window, with one job running."',
  '---',
  '',
  '## Overview',
  '',
  'calotype renders local image models in batches.',
  '',
].join('\n');

/**
 * The refusal a page earns, and the words it is refused in. Returning the message rather than only
 * asserting a throw is what makes a failure here readable: `assert.throws` reports "the function did
 * not throw" and the line number is the whole point.
 */
function refusal(text, pattern, file = 'page.md') {
  let thrown;
  try {
    parseFrontMatter(text, { file });
  } catch (error) {
    thrown = error;
  }
  assert.ok(
    thrown instanceof FrontMatterError,
    `${file} parsed, and the grammar has no room for ${JSON.stringify(text)}`,
  );
  assert.match(thrown.message, pattern);
  return thrown.message;
}

test('a page is its fields, its body, and the line the body starts on', () => {
  const page = parseFrontMatter(PAGE, { file: 'content/projects/calotype.md' });
  assert.equal(page.fields.get('title'), 'calotype', 'the quoting is punctuation, not part of the title');
  assert.equal(
    page.body,
    '## Overview\n\ncalotype renders local image models in batches.',
    'the body is the markdown under the fence, so the page is not the fields',
  );
  assert.equal(page.bodyLine, 13, 'the body has to know the file line it starts on, so a finding can name it');
});

test('the three shapes beyond a scalar are one value each', () => {
  const { fields } = parseFrontMatter(PAGE, { file: 'content/projects/calotype.md' });
  assert.deepEqual(
    fields.get('tags'),
    ['cli', 'image-generation', 'prompt-templates', 'local-first'],
    'an inline list is one value, split on the commas',
  );
  assert.equal(
    fields.get('links.repository'),
    'https://github.com/seven-lynx/calotype',
    'a dotted key is a flat key named for its group, not a group of objects',
  );
  assert.equal(fields.has('links'), false, 'a dotted key was guessed into a shape, and the parser guesses nothing');
  assert.equal(fields.get('links.documentation'), '', 'a link with nothing behind it is an empty string, not a missing key');
  assert.equal(fields.get('images.1.path'), 'images/project-preview.webp', 'a numbered key names one image and one field of it');
  assert.equal(
    fields.get('images.1.alt'),
    "The project's main window, with one job running.",
    'the second field of the same image is a key beside the first, not under it',
  );
  assert.equal(fields.size, 9, `the page holds ${fields.size} keys, and the fixture writes 9`);
});

test('every value is a string, or a list of them, because a page is read and not evaluated', () => {
  const { fields } = parseFrontMatter(PAGE);
  for (const [key, value] of fields) {
    if (Array.isArray(value)) {
      for (const item of value) assert.equal(typeof item, 'string', `${key} holds a ${typeof item}, and a list holds words`);
      continue;
    }
    assert.equal(typeof value, 'string', `${key} came back as a ${typeof value}, and front matter holds words`);
  }
  assert.equal(fields.get('featured'), 'false', 'a boolean-looking word stays the word the page wrote');
  assert.equal(fields.get('reading_time'), '4', 'a number-looking word stays the word the page wrote');
});

test('a blank line inside the fence is refused by line number', () => {
  refusal(
    ['---', 'title: "a"', '', 'slug: "a"', '---', ''].join('\n'),
    /^page\.md:3: blank line inside the front matter$/,
  );
});

test('an indented line is nesting this parser does not guess at', () => {
  refusal(
    ['---', 'title: "a"', '  slug: "a"', '---', ''].join('\n'),
    /^page\.md:3: "slug: \\"a\\"" is indented - front matter is flat key: value lines/,
  );
});

test('a line that is not key: value is refused rather than kept as a field', () => {
  refusal(['---', 'title: "a"', 'just a sentence', '---', ''].join('\n'), /^page\.md:3: "just a sentence" is not a key: value line$/);
});

test('a key that is not a key is refused, and the message says what one is', () => {
  refusal(['---', 'Title: "a"', '---', ''].join('\n'), /^page\.md:2: "Title" is not a key/);
  refusal(['---', 'na me: "a"', '---', ''].join('\n'), /^page\.md:2: "na me" is not a key/);
});

test('the same key twice is refused, and the message names the first line', () => {
  refusal(
    ['---', 'featured: "true"', 'featured: "false"', '---', ''].join('\n'),
    /^page\.md:3: featured is already set at line 2$/,
  );
});

test('a key with nothing after it is refused, and an explicit empty string is not', () => {
  refusal(
    ['---', 'title:', '---', ''].join('\n'),
    /^page\.md:2: title has no value, and a key with nothing under it is nesting this parser does not guess at - write "" for an empty one$/,
  );
  const { fields } = parseFrontMatter(['---', 'title: ""', '---', ''].join('\n'));
  assert.equal(fields.get('title'), '', 'the one way to say present and empty is the two quotes');
});

test('a value that opens a quote has to close it', () => {
  refusal(['---', 'title: "calotype', '---', ''].join('\n'), /^page\.md:2: title opens a quote it never closes$/);
});

test('a list that never closes, holds nothing, or holds an empty item is refused', () => {
  refusal(['---', 'tags: [a, b', '---', ''].join('\n'), /^page\.md:2: tags opens a list it never closes$/);
  refusal(
    ['---', 'tags: []', '---', ''].join('\n'),
    /^page\.md:2: tags holds no item, and an empty list is a field a page leaves out$/,
  );
  refusal(
    ['---', 'tags: [a, , b]', '---', ''].join('\n'),
    /^page\.md:2: tags holds an empty item, and a list of blanks is a filter with no value$/,
  );
});

test('a list inside a list is one level past the whole grammar', () => {
  refusal(['---', 'tags: [[a], b]', '---', ''].join('\n'), /^page\.md:2: tags nests a list inside its list/);
});

test('a page with no fence, or no closing one, says which', () => {
  refusal('title: "a"\n---\n', /^page\.md: the first line has to be ---/);
  refusal(
    ['---', 'title: "a"', '', '## Overview', ''].join('\n'),
    /^page\.md: no closing --- for the front matter$/,
  );
});

test('a bare call still names something, so a refusal is never anonymous', () => {
  assert.throws(
    () => parseFrontMatter('title: "a"\n'),
    (error) => error instanceof FrontMatterError && /^front matter: the first line has to be ---/.test(error.message),
  );
});

test('a blank body is empty, and it still knows where it would have started', () => {
  const page = parseFrontMatter(['---', 'title: "a"', '---', ''].join('\n'));
  assert.equal(page.body, '', 'a page with no body is a page, not a defect');
  assert.equal(page.bodyLine, 4, 'the line the body would start on is one past the closing fence');
});

test('the body line survives the blank lines between the fence and the first sentence', () => {
  const spaced = parseFrontMatter('---\ntitle: "a"\n---\n\n\n\na cup on a desk\n');
  assert.equal(spaced.bodyLine, 7);
  assert.equal(spaced.body, 'a cup on a desk');
});

test('a CRLF page parses exactly like an LF one', () => {
  assert.deepEqual(
    parseFrontMatter(PAGE.replace(/\n/g, '\r\n'), { file: 'page.md' }),
    parseFrontMatter(PAGE, { file: 'page.md' }),
  );
});
