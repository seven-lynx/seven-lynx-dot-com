// The ladder - fix it, step it, or file it - has to survive the clone. `.clinerules/` and
// `.github/skills/` never reach a commit, so the policy a clone can read is stated in `docs/plan.md`
// and the body shape it depends on lives in `.github/ISSUE_TEMPLATE/`. Both are read here, and
// nothing under the guidance tree is: CI checks out the repository, not the rules slung beside it.
//
// A template is worth holding because an issue without a command and an output is a wish with a
// form around it, and the form is the only thing that asks for them at the point of writing.

import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';

const PLAN = readFileSync(new URL('../docs/plan.md', import.meta.url), 'utf8');
const TEMPLATE_DIR = new URL('../.github/ISSUE_TEMPLATE/', import.meta.url);

/** One `## N.` section of the plan, up to the next `## `, so an assertion reads the policy alone. */
function section(markdown, number) {
  const lines = markdown.split(/\r?\n/);
  const start = lines.findIndex((line) => new RegExp(`^##\\s+${number}\\.`).test(line));
  assert.notEqual(start, -1, `docs/plan.md has no \`## ${number}.\` section; the rules cite one`);
  const rest = lines.slice(start + 1);
  const end = rest.findIndex((line) => /^##\s+/.test(line));
  return (end === -1 ? rest : rest.slice(0, end)).join('\n');
}

test('the plan states the ladder, so a clone without the rules still knows what to do', () => {
  const policy = section(PLAN, 18);
  assert.match(policy, /GitHub issue/, 'the policy does not name the store a finding goes to');
  assert.match(policy, /seven-lynx\/seven-lynx-dot-com/, 'the policy does not name the repository');
  assert.match(policy, /before\s+the turn ends/, 'the policy does not say when the issue is filed');
  assert.match(policy, /file:line/, 'the policy does not require the evidence');
});

test('both templates exist, and each asks for the command and what it printed', () => {
  const names = readdirSync(TEMPLATE_DIR).sort();
  for (const wanted of ['bug.md', 'finding.md']) {
    assert.ok(names.includes(wanted), `.github/ISSUE_TEMPLATE/ has no ${wanted}`);
    const text = readFileSync(new URL(wanted, TEMPLATE_DIR), 'utf8');
    assert.match(text, /^---\r?\n[\s\S]*?name:/, `${wanted} has no front matter naming it`);
    assert.match(text, /file:line/, `${wanted} does not ask where the defect is`);
    assert.match(text, /command/i, `${wanted} does not ask what command showed it`);
    assert.match(text, /verbatim/i, `${wanted} does not ask for the output unedited`);
  }
});
