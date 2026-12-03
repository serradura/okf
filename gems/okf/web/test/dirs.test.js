import { test } from "node:test";
import assert from "node:assert/strict";
import { dirOf, dirDepth, dirTrunc, dirParent, underDir, dirLabel } from "../src/js/lib/dirs.js";

test("dirOf is the whole directory path, and `.` at the root", () => {
  assert.equal(dirOf("a/b/c"), "a/b");
  assert.equal(dirOf("top"), ".");
});

test("dirDepth counts segments, and the root is depth 0", () => {
  assert.deepEqual([ ".", "a", "a/b" ].map(dirDepth), [ 0, 1, 2 ]);
});

test("dirTrunc keeps the first n segments, and leaves a shallower path and the root alone", () => {
  assert.equal(dirTrunc("a/b/c", 2), "a/b");
  assert.equal(dirTrunc("a/b", 5), "a/b");
  assert.equal(dirTrunc(".", 3), ".");
});

test("dirParent is one level up, and a top-level directory has none", () => {
  assert.equal(dirParent("a/b"), "a");
  assert.equal(dirParent("a"), null);
});

// The rule `okf --dir` uses: a directory names itself and everything beneath
// it, never a sibling that only shares its prefix.
test("underDir selects the directory and its descendants, not a sibling sharing its prefix", () => {
  assert.equal(underDir("a", "a"), true);
  assert.equal(underDir("a/b", "a"), true);
  assert.equal(underDir("a/bc", "a/b"), false);
});

test("underDir of the root selects only what lives directly in it", () => {
  assert.equal(underDir(".", "."), true);
  assert.equal(underDir("a", "."), false);
});

test("dirLabel is the last segment with a slash, and the root spelled (root)", () => {
  assert.equal(dirLabel("a/b"), "b/");
  assert.equal(dirLabel("."), "(root)");
});
