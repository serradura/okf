// Builds the graph page's script: web/src/js → dist/page.js, which web/build.rb
// inlines into lib/okf/render/graph/template.html.erb. Run it through
// `bundle exec rake web:build`, which also writes the template.
//
// Vite 7, not 8, on purpose. 7 bundles with Rollup, which edits the source
// text in place: the built script keeps every comment and nearly every byte of
// the parts, so the committed template stays readable and diffs like source.
// 8 bundles with Rolldown, which reprints the code from its AST, drops every
// comment and reformats every line. Measured on the same parts, that broke 33
// suite assertions that read the page's script.
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { defineConfig } from "vite";

const JS = path.resolve(import.meta.dirname, "src/js");

// The parts that still share one scope, in the order they run. They are
// joined into a single module, the core, so every top-level name stays
// visible to every part, exactly as in the one inline script they were cut
// from.
const CORE = [
  "payload.js", "cytoscape.js", "boot-layout.js", "mermaid.js", "diagram-viewer.js",
  "inspector.js", "splitters.js", "trust.js", "graph-filters.js", "layout.js", "cluster.js",
  "file-tree.js", "authored-layer.js", "link-layer.js", "fit.js", "views.js", "full-text-search.js",
  "catalog.js", "files.js", "tags.js", "stats.js", "theme.js", "map-payload.js", "log-payload.js",
  "command-palette.js", "search-bridge.js", "bundles-panel.js", "concept-preview.js", "mobile.js",
  "keyboard.js", "deep-links.js", "first-visit.js", "hello.js",
];

// Inside src/js, so a relative import from the core resolves beside the parts.
const CORE_ID = path.join(JS, "__core__.js");

// Serves the core, and refuses a file under src/js that never reached the
// bundle: a part left out of CORE, or a module nothing imports, would
// otherwise vanish from the page with nothing to say so.
function core() {
  return {
    name: "okf-core",
    resolveId(id) {
      return id === "okf:core" ? CORE_ID : null;
    },
    load(id) {
      return id === CORE_ID ? CORE.map((part) => readFileSync(path.join(JS, part), "utf8")).join("") : null;
    },
    generateBundle() {
      const reached = new Set([ ...this.getModuleIds() ].map((id) => path.resolve(id)));
      const missing = readdirSync(JS, { recursive: true })
        .filter((file) => file.endsWith(".js"))
        .filter((file) => !CORE.includes(file) && !reached.has(path.join(JS, file)));
      if (missing.length) this.error(`web/src/js has files the page never reaches: ${missing.join(", ")}`);
    },
  };
}

export default defineConfig({
  logLevel: "warn",
  plugins: [ core() ],
  build: {
    outDir: "dist",
    emptyOutDir: true,
    copyPublicDir: false,
    reportCompressedSize: false,
    // Readable on purpose: the built script is committed inside the template,
    // where a reviewer reads its diff and a stack trace points into it.
    minify: false,
    target: "esnext",
    lib: { entry: "src/js/main.js", formats: [ "es" ], fileName: () => "page.js" },
    // Nothing is dropped for being unused here: the browser suite reaches some
    // names only from outside, and a bundler cannot see that.
    rollupOptions: { treeshake: false },
  },
});
