import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

// The digest beside each CDN script in the built page must be the sha384 of the
// file its package publishes. web/build.rb computes it in Ruby from
// node_modules; this recomputes it here, apart from that code, from the
// template it wrote. It needs node_modules (`bundle exec rake web:setup`) and
// fails without it rather than skip: a check that passes when it cannot look is
// worse than none. CI has neither, so its suite checks only that each URL's
// version is web/package.json's. That the CDN serves the npm bytes is checked
// by the browser alone.
const WEB = path.resolve(import.meta.dirname, "..");
const MODULES = path.join(WEB, "node_modules");
const template = readFileSync(path.join(WEB, "../lib/okf/render/graph/template.html.erb"), "utf8");
const PIN = /https:\/\/cdn\.jsdelivr\.net\/npm\/((?:@[^/@]+\/)?[^/@]+)@([^/]+)\/([^'"]+)['"](?: integrity="|\s*,\s*')(sha384-[A-Za-z0-9+/=]+)/g;
const pins = [ ...template.matchAll(PIN) ];

test("every CDN URL in the page has its digest beside it", () => {
  assert.ok(pins.length > 0, "the page names no CDN script");
  assert.equal(pins.length, template.split("https://cdn.jsdelivr.net/").length - 1);
});

for (const [ , name, version, file, integrity ] of pins) {
  test(`${name}@${version}/${file} is the installed package's own file, by digest`, () => {
    const dir = path.join(MODULES, name);
    assert.ok(existsSync(path.join(dir, "package.json")), `${name} is not installed: run \`bundle exec rake web:setup\``);
    const installed = JSON.parse(readFileSync(path.join(dir, "package.json"), "utf8")).version;
    assert.equal(installed, version, `node_modules has ${name}@${installed}: run \`bundle exec rake web:setup\``);
    assert.ok(existsSync(path.join(dir, file)),
      `${name}@${version} publishes no ${file}: jsDelivr generates it, and a generated file has no fixed bytes to pin`);
    const digest = `sha384-${createHash("sha384").update(readFileSync(path.join(dir, file))).digest("base64")}`;
    assert.equal(integrity, digest);
  });
}
