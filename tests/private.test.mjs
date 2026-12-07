// Private evidence notes for blog drafts must never go into a commit.
// The .gitignore rule must match them in any folder.
// The private drafts folder at the repo root must also stay out of commits.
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
  for (const path of ['notes/post.notes.md', 'src/content/blog/post.notes.md', 'post.notes.md']) {
    assert.ok(ignored(path), `${path} must be ignored`);
  }
});

test('git does not ignore normal blog posts', () => {
  assert.ok(!ignored('src/content/blog/design-system-migration.md'));
});

test('git ignores the private drafts folder at the repo root', () => {
  for (const path of ['drafts/workbench.html', 'drafts/blog/post.md']) {
    assert.ok(ignored(path), `${path} must be ignored`);
  }
  assert.ok(!ignored('src/drafts/post.md'), 'the rule must match only the root folder');
});
