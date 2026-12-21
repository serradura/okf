---
type: Component
title: The Server and the Page
description: One ERB template that is the whole UI, served by a Rack app or baked to a file by `render` — plus the hub that mounts many bundles and owns the only writes in the server.
tags: [structure, server, rack, render, xss]
generated:
  by: human:maintainer
  at: 2026-08-19T12:00:00Z
resource: lib/okf/render/graph.rb
---

# The files

| file | what it owns |
|---|---|
| `lib/okf/render/graph.rb` | the ERB render — `Graph.static` bakes a file, the same class serves the page |
| `lib/okf/server/app.rb` | the Rack app for one bundle: the page and its JSON endpoints |
| `lib/okf/server/hub.rb` | N bundles at `/b/<slug>/`, plus the routes only a set can answer |
| `lib/okf/server/hub/not_found.rb` | the 404 page: what was asked for, what exists, and the nearest match |
| `lib/okf/server/runner.rb` | the built-in WEBrick to Rack bridge — no rackup file needed |

The template itself is `graph/template.html.erb` beside `render/graph.rb`, about
3,600 lines of inline JS and CSS. Both halves open with a section map; the JS
one, at the top of `web/src/js/payload.js`, also names the three seams that
actually couple the sections (`applyGraphFilter`, `setView`, the lazy caches).
Read it before editing — `grep -n '── '` on the template prints the same list
with live line numbers.

# The template is built, and edited in its parts

Nobody edits `template.html.erb` directly. It is built from `web/src`, one part
per section banner — `html/` for the shell, `css/` and `js/` for the sections —
in two halves:

* **the shell**: the html and css parts, joined in the order `web/build.rb`
  lists. A later stylesheet outranks an earlier one;
* **the script**: `web/src/js`, bundled by Vite from `web/vite.config.js` and
  inlined between the shell's two halves. `main.js` is the entry. A file under
  `web/src/js` that the bundle never reaches fails the build.

The script is ES modules around one **core**:

* **Modules** import what they use and export what others read. They are
  `payload.js` (the boot values and the indexes derived from them), the pure
  helpers under `lib/` (`html`, `dirs`, `status`), Cytoscape's style, Mermaid,
  the §8 map payload, the §9 log payload, the inspector, and after the core,
  the touch card, the mobile chrome, the keyboard, deep links, first visit and
  the hello.
  `lib/` holds no DOM and no page state at its top level, so `web/test`
  imports it under node (`rake web:test`).
* **The core** is the parts that still share one scope, joined into one module
  in the order they run. They read each other's names. `core.js` is the core's
  one import list, because a name may be imported once per module.

An import is read-only, so a part that writes another part's name cannot leave
the core. Those writes became hooks, each kept by the part that owns the name:

* the touch card is the inspector's **stand-in**. It registers with
  `setStandIn` in `inspector.js`, and while it is active, `select`, `centerOn`,
  `showDir`, `showLog`, `openPanel` and `setSide` hand their call to it.
  `concept-preview.js` used to reassign all six;
* `countCenter()` in `trust.js` bumps the camera counter the browser suite
  reads (`window.__camCenters`), and the card's band-pan counts through it too;
* a log is the one payload that grows while the page is open, so every door
  that shows one reads it fresh through `freshLogs()`, and `log-payload.js` is
  the only module that writes `LOGS`. It is a module now and runs before the
  core: it only declares, so running earlier changes nothing;
* the mobile files list reopens through `unfoldRoot()`, and `files.js` is the
  only part that writes `foldedByRoot`.

One write across parts is left, between two parts of the core: `trust.js` sets
`shownId` in `splitters.js`.

Parts were taken out of the core only where their move kept the page's
execution order, with one exception. `payload.js` already ran first, the leaves
only declare, and the tail already ran last. `theme`, `bundles-panel` and
`diagram-viewer` would have moved past other parts with side effects, so they
stayed.

The exception is `inspector.js`, which now runs before `boot-layout.js` and
`diagram-viewer.js` instead of after them. At its top level it finds its
elements, binds its three header buttons and syncs them to the
`data-side="hidden"` the markup already boots with. Neither of the two parts it
moved past reads any of that, so the canvas Cytoscape measures at boot is the
same size. The browser suite, run on the move, agrees.

The tail grows at its front. A part moved out to run after the core keeps its
place only if it was the core's last part: `keyboard.js` was, then
`mobile.js` and `concept-preview.js`, each once its writes into the core had
become hooks. The keyboard's place matters: the touch card's Esc listener must be registered before the
keyboard's, or Esc over the shortcut sheet or the diagram closes the card along
with it. No browser spec pins that order. A probe that swapped the two blocks
saw the card close. So the card reads the sheet and the bundle switcher from
the DOM rather than importing them from `keyboard.js`, since an import would
run the keyboard first. Both are modules now, and `main.js`, which imports them
in that order, says so where a reorder would happen.

Rollup hoists every module into the one scope of the built script. That keeps
every top-level name a page global, which the browser suite reads (`cy`,
`linkMode`, `fitGraph`…). It also means a forgotten import still works by
accident. `web/plugins.js` refuses both failure modes at build time:

* a name used from another module without an import, so the import lists stay
  true. It reads names, not scopes, so a local that shadows another module's
  name is refused too;
* a top-level name declared twice. Rollup would rename one (`cy$1`), and the
  suite would read the other.

Vite is pinned at **7**, which bundles with Rollup. Rollup edits the source text
in place, so the built script keeps every comment and nearly every byte of the
parts. Vite 8 bundles with Rolldown, which reprints the code from its AST, drops
every comment and reformats every line, and on the same parts that broke 33
suite assertions that read the page's script. Moving to 8 means accepting that
reprint, not just bumping a pin.

The JS parts carry no ERB. Every server-side value reaches the script through
one `<script type="application/json" id="okf-boot">` element, which `payload.js`
parses into the constants the rest of the script reads (`NODES`, `EMBED`,
`LAYOUT`…). So each JS part is plain JavaScript a parser can read on its own,
and ERB stays in the html parts, where the markup needs it. No JS part may
contain `</script`, and no CSS part `</style`, not even in a comment: the HTML
parser would end the element there.

No part names a CDN script's version or digest. A part names the package and
the file, `'okf-cdn:mermaid/dist/mermaid.min.js','okf-sri'` in a script and
`src="okf-cdn:…" integrity="okf-sri"` in a `<script>` tag, a pair in the shape
of its output. `web/package.json`'s `dependencies` pin each package to one
exact version, and the build (`web/cdn.rb`) writes the jsDelivr URL and the
`sha384` of the file the installed package publishes. It refuses half a pair, a package the
manifest does not pin exactly, a `node_modules` at another version, and a file
the package does not publish. Why the pins live there is the
[trust boundary](../design/server-trust-boundary.md)'s.

Edit a part, run `bundle exec rake web:build`, commit both. Building needs node
(`bundle exec rake web:setup` installs Vite and the page's CDN libraries once,
exactly as the committed `web/package-lock.json` pins them). The gem's
`mise.toml` pins which node, the latest LTS line; `web/package.json`'s
`engines` repeats Vite's own floor for a machine without mise, and npm only
warns below it. **Checking does not.** The built file carries one ERB comment
that says it was built and stamps two digests: of what the script was built
from (`web/src/js`, `package.json`, the lockfile, `vite.config.js`,
`plugins.js`) and of the script as inlined. An ERB comment renders as nothing.
Beside it the build writes `web/markup-scripts.json`, the URL and digest of
each CDN script the markup loads, the only bytes of the shell that cannot be
rebuilt without `node_modules`; it is committed with the template, so nothing
the template says about itself stands in for it.
`test/unit/web_sources_test.rb` and `rake web:verify` rebuild the shell from its
parts and that file and re-digest both, so they name each way of drifting
without a JavaScript toolchain:

* the markup or styles in the template differ from their parts;
* the script differs from its stamp, so it was edited in place;
* the sources differ from theirs, so a part changed without a rebuild;
* `web/markup-scripts.json` holds no digest, or another one, for a CDN script
  the markup loads;
* a part is not listed, or breaks either rule above.

`rake web:test` recomputes each CDN digest from `node_modules`, and fails
without it. An optional pre-commit hook runs the build and `web:test` before a
commit that touches `web/` exists; how it and the drift test divide the work is
[the template's gates](../design/template-gates.md).

`rake build` depends on `web:verify`, so a drifted template cannot be released.
`<%` in the script is written `<%%`, ERB's literal, and a built script that
contains `</script` is refused. `web/` does not ship
([packaging](../design/packaging.md)): an installed gem reads the built template
and never sees the parts or the toolchain.

# One template, two modes

`Render::Graph.static` bakes a self-contained file with the payload embedded;
`Server::App` serves the same template and lets the browser `fetch()` bodies on
demand. **The two modes diverge exactly there** — baked `EMBED` versus fetched
endpoints — which is why every browser spec runs twice, once against each.

`LAYOUTS` is the five Cytoscape layouts; `MIN_SIZE`/`MAX_SIZE` the node scaling.

# The page stays self-contained, and two XSS defenses hold the line

Only Cytoscape, marked and DOMPurify load from a CDN at boot; Mermaid, Panzoom,
MiniSearch and the extra layout engines lazy-load on first use. No htmx, and
nothing is built at install or render time: Vite runs only in a checkout, at
`rake web:build`, and the gem ships its output inlined in the template.

Two defenses, and a new render path that skips either one reopens the hole:

* **`json_for_script`** escapes `<` so inlined data cannot break out of its
  element — `LT_ESCAPE` is that literal. Every value the script reads goes
  through it, in one JSON element written by `boot_json`.
* **`DOMPurify.sanitize(marked.parse(...))`** runs on every fetched body before
  it reaches `innerHTML`.

# App: the endpoints

`/` is the page; `/node`, `/node/meta`, `/catalog`, `/tags`, `/types`, `/index`
and `/log` are the JSON it pulls. `SEARCH_ENGINE` is `:index` here — a server
*can* amortise the build, which is the opposite of the CLI's default — and
`warm_search` is where that build happens, at boot rather than on the first
query.

The bundles it serves are loaded through [the-disk-shell](/structure/the-disk-shell.md).

# Hub: many bundles, and the only writes

`Hub` mounts each bundle under `MOUNT` (`/b/<slug>/`) and adds the routes a set
can answer that one bundle cannot: `GET /search` across all of them, `GET /b/`
for the listing, and `POST /registry/{default,rename,remove,add}`.

**Those four writes are the only writes in the whole server**, they are off
unless `writable:`, and they are guarded: `authentic?` and `same_origin?` with a
`token`, because a page that can rename a bundle is a page a hostile site would
like to submit a form to.

`Hub::NotFound` is a real page rather than a status code — it names what was
asked for, lists what exists, and offers the nearest slug by edit distance. It
carries its own CSS, mark and script because the 404 must render when the
bundle it was asked for does not exist.
