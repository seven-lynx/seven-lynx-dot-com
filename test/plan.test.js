// The plan doc is normative: `.clinerules/00-core.md` section 1 says a change to how the site works
// is a change to the plan, so this file holds the parts the rules lean on - the sections they cite,
// the phases the segments are carved from, and a page that is ASCII. An em dash typed into it once
// arrived double-encoded, and a normative page whose own text is corrupt is the defect a reader sees
// first, so the encoding is a check and not a habit.
//
// It reads the two pages a reader meets and nothing else. The phase list is asserted by heading
// rather than against `.rundown/`, which is local: CI clones the repository and not the record.

import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const PLAN_URL = new URL('../docs/plan.md', import.meta.url);
const PLAN_PRESENT = existsSync(PLAN_URL);
const PLAN = PLAN_PRESENT ? readFileSync(PLAN_URL, 'utf8') : '';
const SKIP = PLAN_PRESENT ? false : 'docs/plan.md is local-only and not present in this checkout';
const README = readFileSync(new URL('../README.md', import.meta.url), 'utf8');
const AUTHORING = readFileSync(new URL('../docs/authoring.md', import.meta.url), 'utf8');

test('the plan doc opens with a title', { skip: SKIP }, () => {
  assert.match(PLAN, /^# \S/m, 'the plan doc opens with a title');
});

test('the plan doc names every phase, the bootstrap included', { skip: SKIP }, () => {
  const phases = [
    'Phase 0: Bootstrap',
    'Phase 1: Foundation',
    'Phase 2: Pages',
    'Phase 3: Discovery',
    'Phase 4: Publishing',
    'Phase 5: Authoring',
    'Phase 6: Deploy',
    'Phase 7: Upkeep',
    'Phase 8: Library',
    'Phase 9: Field articles',
    'Phase 10: Night Signal',
    'Phase 11: Articles',
    'Phase 12: Release',
    'Phase 13: Articles for readers',
    'Phase 14: Sharpened surface',
  ];
  for (const phase of phases) {
    assert.ok(PLAN.includes(`### ${phase}`), `docs/plan.md has no \`### ${phase}\` heading`);
  }
});

test('the sections the working rules cite are still there', { skip: SKIP }, () => {
  const headings = [
    '## 5. Information architecture',
    '## 11. Content model',
    '## 12. Technical and publishing approach',
    '## 16. Roadmap',
    '## 17. Launch checklist',
    '## 18. Working agreements',
  ];
  for (const heading of headings) {
    assert.ok(PLAN.includes(heading), `docs/plan.md has no \`${heading}\`, which a rule points at`);
  }
});

test('section 18 states the changelog and the licence rules, not only the issue one', { skip: SKIP }, () => {
  assert.match(PLAN, /### Every commit carries a line in CHANGELOG\.md/);
  assert.match(PLAN, /### The licence is MIT/);
});

test('section 18 states the matcher a gate uses, because /X is red on a correct tree', { skip: SKIP }, () => {
  assert.match(
    PLAN,
    /### A gate matches with `\/C:`/,
    'docs/plan.md names no rule for writing a `Verify:` line, so the next gate repeats /X and reads red on a correct tree (issue #7)',
  );
});

test('the docs pages are ASCII, because a mangled dash is a defect a reader sees', () => {
  const pages = [
    ['README.md', README],
    ['docs/authoring.md', AUTHORING],
  ];
  if (PLAN_PRESENT) pages.unshift(['docs/plan.md', PLAN]);
  for (const [name, text] of pages) {
    const found = [...text].filter((char) => char.codePointAt(0) > 0x7f);
    const kinds = [...new Set(found)].join(' ');
    assert.equal(found.length, 0, `${name} holds ${found.length} non-ASCII character(s): ${kinds}`);
  }
});

// `04-publishing/05`: section 17 is the launch checklist, and a checklist of open boxes in a repository
// that says it is finished is a list nobody read. Each line is closed and each line names the file that
// proves it, because a tick with nothing behind it is the same claim as no tick at all - and the one
// thing this file can check is that the citation resolves in the tree it lands in.

/** Section 17's own body, between its heading and the next one, so a box written elsewhere is not a box here. */
function launchChecklist() {
  const at = PLAN.indexOf('## 17. Launch checklist');
  assert.notEqual(at, -1, 'docs/plan.md has no `## 17. Launch checklist` heading, so the checklist cannot be read');
  const next = PLAN.indexOf('\n## ', at);
  const body = PLAN.slice(at, next === -1 ? undefined : next);
  return [...body.matchAll(/^- \[(.)\] (.+)$/gm)].map((match) => ({ box: match[1], line: match[2] }));
}

// `06-authoring/05`: the plan says what the site does and never what it refuses, so "no analytics, no
// comments, no CMS, no newsletter" was a decision nobody wrote down - and `.clinerules` reads as if a
// dependency decision were recorded in this file. Section 19 is the list, and each line names the file
// or the rule that does the refusing: a refusal with nothing behind it is a preference.

/** One section of the plan by its whole heading, up to the next `## `, so a list is read alone. */
function fromHeading(heading) {
  const at = PLAN.indexOf(heading);
  assert.notEqual(at, -1, `docs/plan.md has no \`${heading}\` section`);
  const next = PLAN.indexOf('\n## ', at);
  return PLAN.slice(at, next === -1 ? undefined : next);
}

test('the plan says what the site will not do, and every refusal names what replaces it', { skip: SKIP }, () => {
  const body = fromHeading('## 19. Will not do');
  const refusals = [...body.matchAll(/^- (.+)$/gm)].map((match) => match[1]);
  assert.ok(refusals.length >= 4, `section 19 holds ${refusals.length} refusal(s), and the site keeps at least four`);
  for (const refusal of refusals) {
    assert.match(
      refusal,
      /`[^`]+`/,
      `section 19's "${refusal}" names no file or rule, so a reader cannot check what replaces the thing refused`,
    );
  }
  for (const word of ['analytics', 'comments', 'CMS', 'newsletter']) {
    assert.ok(
      body.toLowerCase().includes(word.toLowerCase()),
      `section 19 never refuses ${word}, and the list was written for a reader who asked about it`,
    );
  }
});

test('every line of the launch checklist is closed, and names the file that proves it', { skip: SKIP }, () => {
  const lines = launchChecklist();
  assert.ok(lines.length >= 10, `section 17 holds ${lines.length} line(s), and the checklist it states has ten`);
  const root = fileURLToPath(new URL('../', import.meta.url));
  for (const { box, line } of lines) {
    assert.equal(box, 'x', `docs/plan.md section 17 still ships an open box: ${line}`);
    const cited = [...line.matchAll(/`([^`]+)`/g)]
      .map((match) => match[1])
      .filter((token) => /^(test|src|content|docs|\.github)\//.test(token));
    assert.notEqual(cited.length, 0, `section 17's "${line}" names no test or file, so nobody can check it`);
    for (const token of cited) {
      assert.ok(
        existsSync(join(root, token.replace(/\/$/, ''))),
        `section 17's "${line}" names \`${token}\`, and the tree this test runs in has not got it`,
      );
    }
  }
});

// `12-night-signal-plan/02`: section 9 used to state a system and then amend itself - "the Night
// Signal notes below are the amendment", and a card corner measured "instead of the soft 12px and
// 20px radii of the boxed system". Three readings of one section is the defect, so the words are
// refused in both sections a reader is sent to for the visual system. Section 9 names the direction,
// and neither section compares itself to a system that is no longer in the tree.
test('sections 9 and 10 state one system, and neither amends or replaces another', { skip: SKIP }, () => {
  const sections = [
    ['9', fromHeading('## 9. Visual direction')],
    ['10', fromHeading('## 10. Responsive behavior and accessibility')],
  ];
  assert.match(
    sections[0][1],
    /Night Signal/,
    'docs/plan.md section 9 names no direction, so there is no system for the sheet to be written against',
  );
  for (const [number, body] of sections) {
    const found = [...body.matchAll(/\b(amend\w*|replac\w*|boxed)\b/gi)].map((match) => match[0].toLowerCase());
    assert.deepEqual(
      found,
      [],
      `docs/plan.md section ${number} reads as an amendment to, or a replacement for, another system: ${[...new Set(found)].join(', ')}`,
    );
  }
});

