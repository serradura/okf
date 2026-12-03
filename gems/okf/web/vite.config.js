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
import path from "node:path";
import { defineConfig } from "vite";
import { core, oneScope } from "./plugins.js";

const JS = path.resolve(import.meta.dirname, "src/js");

// The parts that still share one scope, in the order they run (plugins.js).
const CORE = [
  "core.js", "boot-layout.js", "diagram-viewer.js", "inspector.js", "splitters.js", "trust.js",
  "graph-filters.js", "layout.js", "cluster.js", "file-tree.js", "authored-layer.js", "link-layer.js",
  "fit.js", "views.js", "full-text-search.js", "catalog.js", "files.js", "tags.js",
  "stats.js", "theme.js", "log-payload.js", "command-palette.js", "search-bridge.js", "bundles-panel.js",
  "concept-preview.js", "mobile.js", "keyboard.js",
];

export default defineConfig({
  logLevel: "warn",
  plugins: [ core({ dir: JS, parts: CORE }), oneScope() ],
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
