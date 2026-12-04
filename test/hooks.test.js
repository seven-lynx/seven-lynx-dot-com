// A shape can be right and still empty: `test/changelog.test.js` holds the page, and nothing in it
// stops a commit landing without a line. The hook is what asks the commit, and this asks the hook -
// in a throwaway repository, so it measures the gate rather than this clone's index or its history.
//
// git runs a hook through its own `sh`, so this works from PowerShell, from `cmd`, and in CI on both
// platforms without a shell on PATH. It is also what proves the file is stored LF: a CRLF shebang is
// a hook that never runs, and the refusal assertion is the line that catches it.

import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const HOOKS = fileURLToPath(new URL('../.githooks', import.meta.url)).split(path.sep).join('/');

/** A git call in `cwd`, with this repository's hooks armed for it, and no throw on a refusal. */
function git(cwd, args) {
  try {
    const stdout = execFileSync('git', ['-c', `core.hooksPath=${HOOKS}`, ...args], {
      cwd,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    return { code: 0, stdout, stderr: '' };
  } catch (error) {
    return { code: error.status ?? 1, stdout: String(error.stdout ?? ''), stderr: String(error.stderr ?? '') };
  }
}

/** A repository with an identity, so a commit is the only thing a test can fail on. */
function repository(t) {
  const dir = mkdtempSync(path.join(tmpdir(), 'seven-lynx-hook-'));
  t.after(() => {
    try {
      rmSync(dir, { recursive: true, force: true });
    } catch {
      // Windows holds a handle on a directory git just read; the temp tree is disposable either way.
    }
  });
  assert.equal(git(dir, ['init', '--initial-branch=main']).code, 0, 'git init failed');
  for (const [key, value] of [
    ['user.name', 'seven-lynx'],
    ['user.email', 'seven-lynx@example.com'],
    ['commit.gpgsign', 'false'],
  ]) {
    assert.equal(git(dir, ['config', key, value]).code, 0, `git config ${key} failed`);
  }
  return dir;
}

test('a commit that stages no changelog line is refused', (t) => {
  const dir = repository(t);
  writeFileSync(path.join(dir, 'README.md'), '# work\n');
  assert.equal(git(dir, ['add', 'README.md']).code, 0);

  const refused = git(dir, ['commit', '-m', 'feat: a thing with no line']);
  assert.notEqual(refused.code, 0, 'the hook allowed a commit that adds no changelog line');
  assert.match(refused.stderr, /CHANGELOG/, 'the refusal does not name the file it wants a line in');
});

test('a commit that stages a bullet under Unreleased is taken', (t) => {
  const dir = repository(t);
  writeFileSync(path.join(dir, 'README.md'), '# work\n');
  writeFileSync(path.join(dir, 'CHANGELOG.md'), '# Changelog\n\n## [Unreleased]\n\n### Added\n\n- a line, one commit long.\n');
  assert.equal(git(dir, ['add', 'README.md', 'CHANGELOG.md']).code, 0);

  const taken = git(dir, ['commit', '-m', 'feat: a thing with its line']);
  assert.equal(taken.code, 0, `the hook refused a commit that carries a line: ${taken.stderr}`);
});
