# frozen_string_literal: true

# The graph page's source, and the one rule that assembles it.
#
# lib/okf/render/graph/template.html.erb is built from the parts under web/src:
# its sections, cut at the `── name ──` banners the file already carried, so a
# part is a section and its name is the banner's. Joined in PARTS order they
# are the template, plus one ERB comment saying so — and an ERB comment renders
# as nothing, so the page a reader gets is the same bytes either way.
#
# Edit a part, run `bundle exec rake web:build`, commit both. Order is
# load-bearing: CSS later in the list outranks CSS earlier, and the script runs
# top to bottom in one scope. test/unit/web_sources_test.rb fails when the
# template and the parts disagree, and `rake build` refuses to package one that
# drifted.
#
# Nothing here ships: the gemspec rejects web/, and an installed gem carries
# only the built template, which OKF::Render::Graph reads as it always has.
# Loaded by the Rakefile and the suite, so it holds to the gem's 2.4 floor.
module WebSources
  ROOT = File.expand_path("src", __dir__)
  TARGET = File.expand_path("../lib/okf/render/graph/template.html.erb", __dir__)

  DOCTYPE = "<!doctype html>"

  # ASCII only: the parts are joined as bytes, and this is spliced into them.
  MARKER = "<%# Built from gems/okf/web/src by `rake web:build`. Edit the part there: " \
           "a change made here is overwritten, and the suite fails until it is. %>"

  PARTS = %w[
    html/head.html
    css/base.css
    css/app-shell.css
    css/main-column.css
    css/shared-controls.css
    css/search-tools.css
    css/segmented.css
    css/section-head.css
    css/chips.css
    css/graph-view.css
    css/filters.css
    css/bundles-panel.css
    css/inspector.css
    css/markdown.css
    css/diagram-viewer.css
    css/bundle-switcher.css
    css/keys-sheet.css
    css/bundle-count.css
    css/mobile-nav.css
    css/catalog.css
    css/files.css
    css/tags.css
    css/stats.css
    css/type-autocomplete.css
    css/map-listing.css
    css/concept-preview.css
    css/compact.css
    css/tablet.css
    html/body.html
    js/payload.js
    js/cytoscape.js
    js/boot-layout.js
    js/mermaid.js
    js/diagram-viewer.js
    js/inspector.js
    js/splitters.js
    js/trust.js
    js/graph-filters.js
    js/layout.js
    js/cluster.js
    js/file-tree.js
    js/authored-layer.js
    js/link-layer.js
    js/fit.js
    js/views.js
    js/full-text-search.js
    js/catalog.js
    js/files.js
    js/tags.js
    js/stats.js
    js/theme.js
    js/map-payload.js
    js/log-payload.js
    js/command-palette.js
    js/search-bridge.js
    js/bundles-panel.js
    js/concept-preview.js
    js/mobile.js
    js/keyboard.js
    js/deep-links.js
    js/first-visit.js
    js/hello.js
    html/tail.html
  ].freeze

  # The template, as bytes. Refuses rather than guessing when PARTS and the
  # directory disagree: a part left out of the list would vanish from the page
  # with nothing to say so, and a listed part that is gone is a typo.
  def self.build
    unlisted = files - PARTS
    missing = PARTS - files
    raise "web/src has parts PARTS does not list: #{unlisted.join(", ")}" unless unlisted.empty?
    raise "PARTS lists parts web/src does not have: #{missing.join(", ")}" unless missing.empty?

    page = PARTS.map { |part| File.binread(File.join(ROOT, part)) }.join
    raise "#{PARTS.first} must open with #{DOCTYPE}" unless page.start_with?(DOCTYPE)

    page.sub(DOCTYPE, DOCTYPE + MARKER)
  end

  # Every file under web/src, relative and sorted. Dotfiles stay out, so a
  # stray .DS_Store is not a part.
  def self.files
    Dir.glob(File.join(ROOT, "**", "*"))
       .select { |path| File.file?(path) }
       .map { |path| path[(ROOT.length + 1)..-1] }
       .sort
  end

  # The first line two builds disagree on, 1-based — what a drift message needs
  # in place of two 260 KB strings.
  def self.first_difference(one, other)
    a = one.lines
    b = other.lines
    index = (0...[ a.length, b.length ].max).find { |i| a[i] != b[i] }
    index && (index + 1)
  end
end
