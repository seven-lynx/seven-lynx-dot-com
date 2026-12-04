// Front matter is a flat `key: value` block between two `---` fences, and `docs/plan.md` section 11
// states the whole grammar: a scalar, an inline list, a dotted key naming a group, and a numbered key
// naming one image and one field of it. Nothing else is guessed at.
//
// The subset is deliberate, and it is calotype's shape (`src/template.js` there): YAML's next feature
// is always the one that turns a page into a program, so a line this file cannot read stops the build
// at `file:line` instead of dropping the field and rendering the page without it. A field silently
// dropped is a card with a blank where a word should be, and nobody sees it until a reader does.
//
// Values stay strings. `featured: "false"` is the word the page wrote, not a boolean, because the
// page is read and not evaluated - and `reading_time` is a stated number the build may format, not a
// measurement this parser takes.

const FENCE = '---';

/**
 * A key is lowercase words joined by dots, and a numbered group is one of those words: `links`,
 * `links.repository`, `images.1.path`. This is the same shape `test/content.test.js` holds every page
 * to, so the parser and the schema cannot disagree about what a key looks like.
 */
const KEY = /^[a-z][a-z0-9_]*(?:\.[a-z0-9_]+)*$/;

/** An inline list is one bracket, one level, and nothing nested inside it. */
const LIST = /^\[(.*)\]$/;

/** A quoted value is quotes around it and nothing after them. */
const QUOTED = /^"([^"]*)"$/;

/** A page this parser cannot read. The message carries `file:line`, because that is where the fix is. */
export class FrontMatterError extends Error {
  constructor(message) {
    super(message);
    this.name = 'FrontMatterError';
  }
}

/**
 * One value, read as the shape it is written in. `where` is `file:line` and `key` is the field, so a
 * refusal names both the place to go and the field to look at.
 */
function readValue(raw, where, key) {
  if (raw === '') {
    throw new FrontMatterError(
      `${where}: ${key} has no value, and a key with nothing under it is nesting this parser does not guess at - write "" for an empty one`,
    );
  }
  if (raw.startsWith('"')) {
    const quoted = QUOTED.exec(raw);
    if (quoted === null) throw new FrontMatterError(`${where}: ${key} opens a quote it never closes`);
    return quoted[1];
  }
  if (raw.startsWith('[')) {
    const list = LIST.exec(raw);
    if (list === null) throw new FrontMatterError(`${where}: ${key} opens a list it never closes`);
    if (list[1].trim() === '') {
      throw new FrontMatterError(`${where}: ${key} holds no item, and an empty list is a field a page leaves out`);
    }
    const items = list[1].split(',').map((item) => item.trim());
    if (items.some((item) => item === '')) {
      throw new FrontMatterError(`${where}: ${key} holds an empty item, and a list of blanks is a filter with no value`);
    }
    if (items.some((item) => /[[\]"]/.test(item))) {
      throw new FrontMatterError(`${where}: ${key} nests a list inside its list, and one level is the whole grammar`);
    }
    return items;
  }
  return raw;
}

/**
 * `{ fields, body, bodyLine }`. `fields` is a `Map` keyed by the literal key the page wrote - a
 * dotted key stays `links.repository` and is never guessed into an object, so a numbered group is two
 * keys that share a prefix rather than a shape the renderer has to discover.
 *
 * `body` is the markdown under the closing fence, trimmed, and `bodyLine` is the file line its first
 * sentence sits on, counted past the blank lines `trim()` drops: a finding that says
 * `content/projects/calotype.md:12` is a place a person can go, and `:1` is the fence.
 */
export function parseFrontMatter(text, { file = 'front matter' } = {}) {
  const lines = String(text ?? '').split(/\r?\n/);
  if (lines[0]?.trim() !== FENCE) {
    throw new FrontMatterError(`${file}: the first line has to be ${FENCE}, because a page without that block carries no fields`);
  }
  const close = lines.findIndex((line, index) => index > 0 && line.trim() === FENCE);
  if (close === -1) throw new FrontMatterError(`${file}: no closing ${FENCE} for the front matter`);

  const fields = new Map();
  const at = new Map();
  for (const [index, line] of lines.slice(1, close).entries()) {
    const number = index + 2;
    const where = `${file}:${number}`;
    if (line.trim() === '') throw new FrontMatterError(`${where}: blank line inside the front matter`);
    if (/^\s/.test(line)) {
      throw new FrontMatterError(
        `${where}: ${JSON.stringify(line.trim())} is indented - front matter is flat key: value lines, with nothing under them`,
      );
    }
    const colon = line.indexOf(':');
    if (colon === -1) throw new FrontMatterError(`${where}: ${JSON.stringify(line)} is not a key: value line`);
    const key = line.slice(0, colon).trim();
    if (!KEY.test(key)) {
      throw new FrontMatterError(
        `${where}: ${JSON.stringify(key)} is not a key - a key is lowercase words joined by dots, and a numbered group is one of the words`,
      );
    }
    if (at.has(key)) throw new FrontMatterError(`${where}: ${key} is already set at line ${at.get(key)}`);
    at.set(key, number);
    fields.set(key, readValue(line.slice(colon + 1).trim(), where, key));
  }

  const raw = lines.slice(close + 1);
  const first = raw.findIndex((line) => line.trim() !== '');
  const bodyLine = first === -1 ? close + 2 : close + 2 + first;
  return { fields, body: raw.join('\n').trim(), bodyLine };
}
