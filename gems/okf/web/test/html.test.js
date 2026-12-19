import { test } from "node:test";
import assert from "node:assert/strict";
import { esc } from "../src/js/lib/html.js";

// esc feeds attributes as well as text, so the quotes are escaped with the
// angle brackets: `href="${esc(x)}"` must not break out of its own quoting.
test("esc escapes the five characters that end text or an attribute", () => {
  assert.equal(esc(`<a href="x" title='y'>&`), "&lt;a href=&quot;x&quot; title=&#39;y&#39;&gt;&amp;");
});

test("esc of an absent value is empty, and anything else is stringified", () => {
  assert.equal(esc(null), "");
  assert.equal(esc(undefined), "");
  assert.equal(esc(0), "0");
});

test("esc escapes an ampersand once, so an entity in the source is shown, not decoded", () => {
  assert.equal(esc("&lt;"), "&amp;lt;");
});
