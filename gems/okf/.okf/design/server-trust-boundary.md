---
type: Constraint
title: The server trust boundary
description: The trust boundary for serving a bundle you may not fully trust — both XSS paths into the page are closed, the registry write routes carry their own locks, every read is realpath-contained so a symlinked file cannot escape the bundle root, and the browser refuses an altered CDN script and most outbound reach.
resource: gems/okf/lib/okf/render/graph/template.html.erb
tags: [security, server, xss, containment, csp, sri]
generated:
  by: human:maintainer
  at: 2026-08-13T12:00:00Z
sources:
  - title: README.md — Server trust boundary
    resource: https://github.com/serradura/okf/blob/main/README.md
  - title: gems/okf/lib/okf/render/graph/template.html.erb
    resource: https://github.com/serradura/okf/blob/main/gems/okf/lib/okf/render/graph/template.html.erb
  - title: gems/okf/lib/okf/safe_read.rb
    resource: https://github.com/serradura/okf/blob/main/gems/okf/lib/okf/safe_read.rb
  - title: gems/okf/lib/okf/server/app.rb — HTML_CSP and the security headers
    resource: https://github.com/serradura/okf/blob/main/gems/okf/lib/okf/server/app.rb
---

# Overview

The [graph server](../capabilities/graph-server.md) renders whatever bundle you
point it at, and a bundle is just files, so the page has to assume a body might
carry active content. Two defenses handle that — one for each path into the page.

# Where the boundary sits

There are two data paths into the page, and each carries its own guard:

| Path                                               | Handling                                                                                     | Safe?                                                        |
| -------------------------------------------------- | -------------------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| Graph data **inlined** into the page               | one JSON element (`boot_json`), through `json_for_script`, which escapes `<`                 | yes — it cannot break out of its element                     |
| Concept bodies **fetched** on demand (`/node?id=`) | `marked` renders the Markdown, then `DOMPurify.sanitize` scrubs it before it reaches the DOM | yes — scripts, handlers, and `javascript:` URLs are stripped |

Every value the script reads arrives in that one element, a
`<script type="application/json" id="okf-boot">` the page parses once, and
nothing in the script itself is interpolated. Before that, the initial layout
and the two endpoints were written straight into the script. The CLI checks a
layout against its list, but a host mounting the Rack app passes both as it
likes, and a `</script>` in either broke out. They now take the same escape as
a title, and a test pins that a layout or an endpoint cannot break out.

The template's own text can close the element too. The script is inlined from
parts ([the server](../structure/the-server.md)), and the HTML parser ends a
`<script>` at the first `</script>` it meets, comment or not. One part's
comment once said exactly that and cut the page's script in two, with every
check that reads a part on its own still green. `test/unit/web_sources_test.rb`
now refuses a JS part containing `</script` and a CSS part containing
`</style`.

The description and the §5 trust line shown in the inspector take a third path,
and it moved when `/node/meta` became JSON. The server no longer sends a
fragment to escape — it sends values (`description`, and the null-stripped
`trust` mapping) — so the guard is that `renderMeta` puts every one of them into
the DOM as **text**: a text node for the description, `textContent` for each
chip. Nothing on this path is ever parsed as markup, which is why no sanitizer
stands on it. A render path that reached for `innerHTML` here would need one.

# The static render carries both guards

[`okf render`](../capabilities/render.md) bakes every body into the page
instead of fetching it, so an embedded body takes the *inlined* path **and** the
rendered one: `json_for_script` escapes it at inject time (a `</script>` inside a
body cannot break out of its `<script>`), and it is still
`DOMPurify.sanitize(marked.parse(...))`'d when the getter hands it to the DOM. The
same two defenses, now both on the one path — a static file is no laxer than the
server, and the embedded description and trust line go through the same
text-only `renderMeta` as above — composed client-side in both modes, from
`/node/meta` when served and from the baked catalog row when not.

# Both guards are asserted, against a bundle that attacks them

`okf/test/browser/specs/sanitization.spec.js` drives
`okf/test/browser/fixtures/hostile` — a conformant OKF bundle whose content is
trying to execute script in the page rendering it — in both render modes. The
payloads set flags on `window`, so the assertion is not "the markup looks
clean" but *the script did not run*.
<!-- rule:okf-verify-the-sanitizer -->

This was a gap the browser suite's coverage review turned up: for a long time
the only checks were that the string `DOMPurify` appeared in the emitted page
and that it was a function at boot, both of which a render path skipping the
sanitizer passes cleanly. The table above described intent, not a contract.

Each guard was then mutation-checked, because a security test that cannot fail
is worse than none:

| Mutation | Result |
|---|---|
| `DOMPurify.sanitize(marked.parse(…))` → `marked.parse(…)` | 4 body specs red; `__xssImg` **fired** — real code execution |
| `esc()` back to `&<>` only (pre-c2cedb6) | the tag breakout spec red; a live `onmouseover` in the DOM |
| `json_for_script` without its `<` escape | all 14 red — the `</script>` in a title closes the block and the page never boots |

The first of those carries a lesson for anyone extending the fixture: with the
sanitizer removed, the `<script>` payload did **not** fire, because `innerHTML`
does not execute script tags. Only the `<img onerror>` did. A fixture carrying
script tags alone would have gone green against a page with no sanitizer at
all — proving the defense while the hole stood open.

# A second boundary: the server can now be asked to change something

Everything above is about content coming *in* to the page. The
[registry routes](../capabilities/bundles-manager.md) opened the other
direction — four `POST` routes that write the [registry](../registry.md) — and it
carries its own three locks rather than borrowing these: writable-at-all (loopback
by default, declined with `--read-only`, refused outright anywhere else), a registry to write to, and same-origin
plus a per-boot token. Sanitizing has nothing to say about a well-formed request
that should not have been honoured, which is why that gate is described where it
lives instead of being folded in here.

# A third boundary: a file may not be where its name says

Everything above trusts that a file inside the bundle *is* inside the bundle. A
symlink breaks that: its name sits under the root, but its target need not, and
`File.expand_path` — the lexical guard every read used — resolves the name, not
the link. So a bundle carrying `services/billing.md → /etc/passwd`, or an
`index.md` symlinked outside the root, had its target read and served: verbatim
over the [graph server](../capabilities/graph-server.md) and `okf render`, and —
the reason it finally mattered — over okf-mcp's tool set (`@okf-mcp design/the-tool-set`)
`--http`, to any host that could reach the port. Two code comments and a test
name asserted a containment that was never enforced; none tested it.

The guard is the target's real path now, not its name. Every read a bundle
serves — the Reader's bulk load, the single-concept handle, the live `log.md`
re-read, and the MCP concept and index reads — goes through one shell primitive
(`OKF::SafeRead`) that resolves `File.realpath`, refuses a result outside the
real root (`Path.under?` is the pure decision, the I/O stays in the shell), and
reads from the *resolved* path so a swap cannot slip between the check and the
open. An escaping file is quarantined like any unreadable one, so one planted
link cannot take a whole bundle down, and an escaping or vanished concept reads
as a plain not-found rather than an error naming the target. The references
inventory asks the same primitive before it lists a file, and before it calls
a pointer's target present: it reads no bytes, but a `references` directory
that is a link would otherwise put names from outside the root on the page as
the bundle's own, and a pointer through a link out of the root would pass as
found.
<!-- rule:okf-realpath-contains-reads -->

The durable half is the rule the old comments claimed and did not hold: **a
lexical path check guards the name; a symlink escapes by its target, and only
`realpath` sees where a name actually leads.** The boundary is drawn where it
can be, not oversold past it — the same discipline the
extension seam (`@okf-eco design/extension-points`) applies to its prefix: a hardlink shares
its target's inode and keeps an in-root path that `realpath` cannot distinguish,
and neither a hardlink nor a symlink survives a `git clone`, a copy or a tarball.
So the portable, adversarial bundle is a symlink's to plant and `realpath`'s to
close; the hardlink case is a local, non-portable one, named rather than claimed
covered, because the obvious guard (reject `st_nlink > 1`) would break a bundle
on a deduplicating filesystem.

# A fourth boundary: what the browser itself refuses

The guards above live in the page's own code, so they hold only while that code
is the code the gem shipped. Two browser mechanisms back them from outside it.

**Every CDN script is pinned and integrity-checked.** All thirteen jsDelivr URLs
the page names, the three loaded at boot and the ten loaded lazily, carry an
exact version and a `sha384` digest, and the browser refuses a file whose bytes
differ. A floating tag such as `marked@14` served whatever was published last,
so whoever could publish a version, or answer for the CDN, ran code in a page
holding every body and, on the hub, the per-boot token that writes the registry.
The cost is that a pin no longer picks up a fix by itself: the `dompurify@3` tag
had already moved past GHSA-hrxw-jjj6-2g2j when a pin was first chosen below it.
So the pins live where npm sees them. Each script is one of `web/package.json`'s
dependencies at one exact version, and the build writes its URL from that pin
and its digest from the file the installed package publishes. `npm audit` and
Dependabot see every library the page loads, and moving a pin is one edit and a
rebuild. Dependabot proposes the minor and patch moves once a month. marked and
Mermaid sit on major lines that no longer release, so a fix to either comes
through a planned major upgrade, and the alert is what says one is due
([the template's gates](template-gates.md)). A file jsDelivr generates rather than serves from the package is
refused, because jsDelivr says itself a generated file has no fixed bytes to
pin: the dagre and cola adapters were two such files until the build refused
them. The suite takes every jsDelivr URL the page spells out, however it is
loaded, and refuses one without an exact version and a digest beside it, at a
version the manifest does not pin, or with a path that climbs out of its package,
which a browser resolves before it fetches. It holds DOMPurify at 3.5.0 or above.
Those checks read the page as text, so they catch a mistake, not a hostile
change: a URL spelled another way or assembled at runtime passes them, and review
is what stops that. `rake web:test`
recomputes each digest from `node_modules`, and the optional pre-commit hook
runs it ([the template's gates](template-gates.md)). CI has no node, so there
the versions are checked, and the digests in the markup's `<script>` tags are
held to `web/markup-scripts.json`, which the build commits beside the template
([the server](../structure/the-server.md)). That the CDN serves the package's own bytes only a browser
checks, so only the browser suite does. And a library a script carries inside
its own file, as Mermaid's carries a DOMPurify, is a copy no pin and no audit
reaches. The lockfile does list the packages Mermaid is built from, so an alert
can name one, but a fix that moves only the lockfile changes nothing the page
loads: the fix arrives in a Mermaid release. KaTeX is the
standing case: `overrides` in `web/package.json` holds it at 0.18.2 for
GHSA-238p-pmpm-9mq7, so the alert and `npm audit` are quiet, while the pinned
Mermaid 11.17.2 still carries KaTeX 0.16.47. Mermaid takes a fixed KaTeX from
12.2.0 on, and the override goes when that upgrade lands.
<!-- rule:okf-pin-cdn-scripts -->

**A Content-Security-Policy narrows where the page reaches.** `okf server` sends
it as a header on every HTML response, the hub's included, and `okf render` bakes
the same policy into a `<meta>` placed first in `<head>`, because a policy
delivered that way governs only what the parser meets after it; `frame-ancestors`
is left out of the meta, which cannot carry it. Scripts come from the page and
`cdn.jsdelivr.net`; `fetch` and XHR stay on the origin; styles and fonts add
Google Fonts; images are the origin's, `data:` or `blob:`; and no frame may embed
the page, which keeps the hub's registry controls out of reach of clickjacking.
Every response also carries `X-Content-Type-Options: nosniff` and
`Referrer-Policy: no-referrer`; an error raised by Rack or WEBrick themselves
goes out without them.

Two limits, named rather than claimed covered. `script-src` keeps
`'unsafe-inline'`, because the page's own script is inline, so the policy does
not stop an injected script from running; DOMPurify still does that. And it
allows all of jsDelivr, which serves any npm package and any GitHub repository,
a gap that matters only once `'unsafe-inline'` is gone. The policy fences what a
running script can reach, not whether it runs.

# What sanitizing does not cover

DOMPurify removes the code, not the content. The page still follows the links
and renders the Mermaid diagrams a body names (Mermaid runs in its `strict`
mode). An image a body names from another host is refused by the policy above:
a bundle can no longer learn who opened it by planting one, and an externally
hosted badge or picture no longer shows. The page runs third-party code from a
CDN, Cytoscape, marked and DOMPurify at boot, with Mermaid, Panzoom, the extra
layout engines and [MiniSearch](../capabilities/graph-server.md) lazily on first
use, and each of those is trust extended to the CDN as much as to the bundle.
The digests narrow that trust to the bytes they were taken from. MiniSearch's
pin (`7.2.0`) has a second reason, because it has to *agree* with the Ruby port
rather than merely work. So the rule is no longer _only serve bundles you trust_
— it is the ordinary care you would give any document from a source you do not
know.
