// The plan doc is normative: `.clinerules/00-core.md` section 1 says a change to how the site works
// is a change to the plan, so this file holds the parts the rules lean on - the sections they cite,
// the phases the segments are carved from, and a page that is ASCII. An em dash typed into it once
// arrived double-encoded, and a normative page whose own text is corrupt is the defect a reader sees
// first, so the encoding is a check and not a habit.
//
// It reads the two pages a reader meets and nothing else. The phase list is asserted by heading
// rather than against `.rundown/`, which is local: CI clones the repository and not the record.

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const PLAN = readFileSync(new URL('../docs/plan.md', import.meta.url), 'utf8');
const README = readFileSync(new URL('../README.md', import.meta.url), 'utf8');

test('the plan doc opens with a title', () => {
  assert.match(PLAN, /^# \S/m, 'the plan doc opens with a title');
});

test('the plan doc names every phase, the bootstrap included', () => {
  const phases = [
    'Phase 0: Bootstrap',
    'Phase 1: Foundation',
    'Phase 2: Pages',
    'Phase 3: Discovery',
    'Phase 4: Publishing',
  ];
  for (const phase of phases) {
    assert.ok(PLAN.includes(`### ${phase}`), `docs/plan.md has no \`### ${phase}\` heading`);
  }
});

test('the sections the working rules cite are still there', () => {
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

test('section 18 states the changelog and the licence rules, not only the issue one', () => {
  assert.match(PLAN, /### Every commit carries a line in CHANGELOG\.md/);
  assert.match(PLAN, /### The licence is MIT/);
});

test('both pages are ASCII, because a mangled dash is a defect a reader sees', () => {
  for (const [name, text] of [
    ['docs/plan.md', PLAN],
    ['README.md', README],
  ]) {
    const found = [...text].filter((char) => char.codePointAt(0) > 0x7f);
    const kinds = [...new Set(found)].join(' ');
    assert.equal(found.length, 0, `${name} holds ${found.length} non-ASCII character(s): ${kinds}`);
  }
});
