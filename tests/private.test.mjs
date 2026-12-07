// Private evidence notes for blog drafts must never go into a commit.
// The .gitignore rule must match them in any folder.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';

const ignored = (path) => {
  try {
    execFileSync('git', ['check-ignore', '--no-index', '-q', path]);
    return true;
  } catch (err) {
    // Exit 1 means "not ignored". Any other failure (no git, no work tree) must fail the test.
    if (err.status === 1) return false;
    throw err;
  }
};

test('git ignores blog evidence notes in any folder', () => {
  for (const path of ['drafts/blog/post.notes.md', 'src/content/blog/post.notes.md', 'post.notes.md']) {
    assert.ok(ignored(path), `${path} must be ignored`);
  }
});

test('git does not ignore normal blog posts', () => {
  assert.ok(!ignored('src/content/blog/content-out-of-code.md'));
});
