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
one also names the three seams that actually couple the sections
(`applyGraphFilter`, `setView`, the lazy caches). Read it before editing —
`grep -n '── '` on the template prints the same list with live line numbers.

# The template is built, and edited in its parts

Nobody edits `template.html.erb` directly. It is built from `web/src`, one part
per section banner — `html/` for the shell, `css/` and `js/` for the sections —
in two halves:

* **the shell**: the html and css parts, joined in the order `web/build.rb`
  lists. A later stylesheet outranks an earlier one;
* **the script**: `web/src/js`, bundled by Vite from `web/vite.config.js` and
  inlined between the shell's two halves. The parts that still share one scope
  are joined into a single module, the core, in the order they run, so every
  top-level name stays visible to every part, as in the one script they were
  cut from. `main.js` is the entry. A file under `web/src/js` that neither the
  core lists nor anything imports fails the build.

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

Edit a part, run `bundle exec rake web:build`, commit both. Building needs node
(`bundle exec rake web:setup` installs Vite once, exactly as the committed
`web/package-lock.json` pins it). **Checking does not.** The built file carries
one ERB comment that says it was built and stamps two digests: of what the
script was built from (`web/src/js`, `package.json`, the lockfile,
`vite.config.js`) and of the script as inlined. An ERB comment renders as
nothing. `test/unit/web_sources_test.rb` and `rake web:verify` rebuild the
shell from its parts and re-digest both, so they name each way of drifting
without a JavaScript toolchain:

* the markup or styles in the template differ from their parts;
* the script differs from its stamp, so it was edited in place;
* the sources differ from theirs, so a part changed without a rebuild;
* a part is not listed, or breaks either rule above.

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
