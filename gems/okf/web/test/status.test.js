import { test } from "node:test";
import assert from "node:assert/strict";
import {
  TODAY, isExpired, foldStatus, statusSlug, statusChip, showsTrust, trustChip, genChip,
} from "../src/js/lib/status.js";

test("foldStatus folds case and space, and an absent status is the default, stable", () => {
  assert.equal(foldStatus(" Stable "), "stable");
  assert.equal(foldStatus("In Review"), "in review");
  assert.equal(foldStatus(null), "stable");
  assert.equal(foldStatus(""), "stable");
});

// The folded value is a filter key, not a class name: `In Review` folded into
// the attribute would be two classes a stylesheet may already own.
test("statusSlug is one class token, and a status with no letters falls back to stable", () => {
  assert.equal(statusSlug("In Review"), "in-review");
  assert.equal(statusSlug("--Draft--"), "draft");
  assert.equal(statusSlug("!!!"), "stable");
});

test("statusChip shows only a status other than the default, in its declared spelling", () => {
  assert.equal(statusChip({ status: "Stable" }), "");
  assert.equal(statusChip({}), "");
  assert.equal(statusChip({ status: "In Review" }), '<span class="status in-review">In Review</span>');
});

test("statusChip escapes the declared status it shows", () => {
  assert.equal(statusChip({ status: "<x>" }), '<span class="status x">&lt;x&gt;</span>');
});

// The client-side twin of Concept.shows_trust?. An `unverified` tier is shown
// only once a concept declared `generated:`; test/integration/render/
// parity_test.rb pins the two spellings of the rule equal.
test("showsTrust hides an unverified tier unless the concept declared generated", () => {
  assert.equal(showsTrust({}), false);
  assert.equal(showsTrust({ trust: "unverified" }), false);
  assert.equal(showsTrust({ trust: "unverified", generated: true }), true);
  assert.equal(showsTrust({ trust: "human-reviewed" }), true);
});

test("trustChip renders the tier showsTrust lets through, escaped, and nothing otherwise", () => {
  assert.equal(trustChip({ trust: "human-reviewed" }), '<span class="tier human-reviewed">human-reviewed</span>');
  assert.equal(trustChip({ trust: "unverified" }), "");
  assert.equal(trustChip({ trust: '"><b>', generated: true }), '<span class="tier &quot;&gt;&lt;b&gt;">&quot;&gt;&lt;b&gt;</span>');
});

// No `by` means v0.1 lifted the date from a `timestamp`, which recorded no
// actor; printing one would be a false provenance claim.
test("genChip names an actor only when one was recorded, and escapes both fields", () => {
  assert.equal(genChip({}), "");
  assert.equal(genChip({ generated_at: "2026-01-01" }), '<span class="mini">⌂ 2026-01-01</span>');
  assert.equal(genChip({ generated_at: "2026-01-01", generated_by: "<b>" }), '<span class="mini">⌂ 2026-01-01 by &lt;b&gt;</span>');
});

test("TODAY is the viewer's local date as YYYY-MM-DD", (t) => {
  t.mock.timers.enable({ apis: [ "Date" ], now: new Date(2026, 0, 5, 23, 30) });
  assert.equal(TODAY(), "2026-01-05");
});

// Computed against the viewer's own today: a baked verdict is wrong from the
// next midnight, and a static render lives for months.
test("isExpired is true from the stale_after date on, and false for no date or a malformed one", (t) => {
  t.mock.timers.enable({ apis: [ "Date" ], now: new Date(2026, 5, 15, 12) });
  assert.equal(isExpired("2026-06-14"), true);
  assert.equal(isExpired("2026-06-15"), true);
  assert.equal(isExpired("2026-06-16"), false);
  assert.equal(isExpired(""), false);
  assert.equal(isExpired(null), false);
  assert.equal(isExpired("15/06/2026"), false);
});
