# frozen_string_literal: true

require "digest"
require_relative "cdn"

# The graph page's source, and the rules that assemble it and check it.
#
# lib/okf/render/graph/template.html.erb is built in two halves. The markup and
# the styles are parts under web/src/html and web/src/css, joined in the order
# below. The script is web/src/js, bundled by Vite (web/vite.config.js) into
# web/dist/page.js and inlined between the two halves. One ERB comment after the
# doctype says so and stamps two digests: of the sources the script was built
# from, and of the script as inlined. An ERB comment renders as nothing. The
# build also writes web/markup-scripts.json, the URL and digest of each CDN
# script the markup loads (web/cdn.rb).
#
# Building needs node (`bundle exec rake web:build`). Checking does not:
# #problems rebuilds the shell from its parts and web/markup-scripts.json,
# re-digests the inlined script against its stamp and the sources against
# theirs. So the suite and `rake build` catch a template edited in place and a
# part edited without a rebuild on a machine with no JavaScript toolchain at
# all — CI's, for one.
#
# Nothing here ships: the gemspec rejects web/. The Rakefile and the suite load
# it, so it holds to the gem's 2.4 floor.
module WebSources
  WEB = __dir__
  ROOT = File.expand_path("src", WEB)
  TARGET = File.expand_path("../lib/okf/render/graph/template.html.erb", WEB)
  SCRIPT = File.expand_path("dist/page.js", WEB)

  DOCTYPE = "<!doctype html>"

  # The markup and the styles around the script, in order. Order is
  # load-bearing: a later stylesheet outranks an earlier one.
  BEFORE_SCRIPT = %w[
    html/head.html
    css/base.css css/app-shell.css css/main-column.css css/shared-controls.css
    css/search-tools.css css/segmented.css css/section-head.css css/chips.css
    css/graph-view.css css/filters.css css/bundles-panel.css css/inspector.css
    css/markdown.css css/diagram-viewer.css css/bundle-switcher.css css/keys-sheet.css
    css/bundle-count.css css/mobile-nav.css css/catalog.css css/files.css css/tags.css
    css/stats.css css/type-autocomplete.css css/map-listing.css css/concept-preview.css
    css/compact.css css/tablet.css
    html/body.html
  ].freeze
  AFTER_SCRIPT = %w[html/tail.html].freeze

  # What the script is built from besides web/src/js: the toolchain's pin and
  # its configuration. A change to either can change the bundle.
  BUILD_INPUTS = %w[package.json package-lock.json vite.config.js plugins.js].freeze

  STAMPED = / sources:([0-9a-f]{64}) script:([0-9a-f]{64}) %>/.freeze

  # The template, as bytes, from the shell parts and the script Vite built, and
  # web/markup-scripts.json beside it. `<%` in the script is written `<%%`,
  # ERB's literal, so no byte of it is ever read as a tag. +cdn+ answers a CDN
  # marker's path with its URL and digest (CDN.script).
  def self.build(script = File.binread(SCRIPT), cdn: CDN.method(:script))
    listing = shell_listing
    raise listing.join("; ") unless listing.empty?
    raise "the built script contains a closing script tag" if script.downcase.include?("</script")

    inlined = CDN.fill(script, CDN.lookup(cdn)).gsub("<%", "<%%")
    markup = CDN.lookup(cdn)
    before, after = shell(markup)
    raise "#{BEFORE_SCRIPT.first} must open with #{DOCTYPE}" unless before.start_with?(DOCTYPE)

    [ head(before, sources_digest, digest(inlined)) + inlined + after, CDN.markup(markup) ]
  end

  # Every way the template differs from what web/src builds, as messages, or
  # none. Needs no node. +sources+ is the digest the stamp must carry, and
  # +markup+ the CDN scripts the markup loads: a path it does not hold is
  # answered with nothing, so the markup that loads it differs.
  def self.problems(template = File.binread(TARGET), sources: sources_digest, markup: File.binread(CDN::MARKUP))
    listing = shell_listing
    return listing unless listing.empty?

    stamp = template.match(STAMPED)
    return [ "template.html.erb carries no build stamp: run `bundle exec rake web:build`" ] unless stamp

    stamped_sources, stamped_script = stamp.captures
    before, after = shell(JSON.parse(markup))
    expected = head(before, stamped_sources, stamped_script)
    unless template.start_with?(expected) && template.end_with?(after) && template.length >= expected.length + after.length
      line = first_difference(expected, template[0, expected.length]) || "after the script"
      return [ "the markup or styles in template.html.erb differ from web/src, first at line #{line}: " \
               "edit the part under web/src/html or web/src/css, then run `bundle exec rake web:build`" ]
    end

    found = []
    unless digest(template[expected.length...(template.length - after.length)]) == stamped_script
      found << "the script in template.html.erb is not the one its stamp names, so it was edited in place: " \
               "edit web/src/js, then run `bundle exec rake web:build`"
    end
    unless sources == stamped_sources
      found << "web/src/js or the build config changed since the template was built: run `bundle exec rake web:build`"
    end
    found
  end

  # Every html and css part on disk, relative and sorted.
  def self.shell_files
    files.reject { |part| part.start_with?("js/") }
  end

  # Every file under web/src, relative and sorted. Dotfiles stay out, so a
  # stray .DS_Store is not a part.
  def self.files
    Dir.glob(File.join(ROOT, "**", "*"))
       .select { |path| File.file?(path) }
       .map { |path| path[(ROOT.length + 1)..-1] }
       .sort
  end

  # The digest of everything the script is built from: each file under
  # web/src/js and each BUILD_INPUTS file, with its path, in sorted order.
  def self.sources_digest
    scripts = Dir.glob(File.join(ROOT, "js", "**", "*")).select { |path| File.file?(path) }
    sha = Digest::SHA256.new
    (scripts.map { |path| path[(WEB.length + 1)..-1] } + BUILD_INPUTS).sort.each do |relative|
      sha << relative << "\0" << File.binread(File.join(WEB, relative)) << "\0"
    end
    sha.hexdigest
  end

  # The first line two texts disagree on, 1-based — what a drift message needs
  # in place of two 260 KB strings.
  def self.first_difference(one, other)
    a = one.lines
    b = other.lines
    index = (0...[ a.length, b.length ].max).find { |i| a[i] != b[i] }
    index && (index + 1)
  end

  # ASCII only: the stamp is spliced into bytes.
  def self.head(before, sources, script)
    stamp = "<%# Built from gems/okf/web/src by `rake web:build`. Edit the part there: a change made here " \
            "is overwritten, and the suite fails until it is. sources:#{sources} script:#{script} %>"
    before.sub(DOCTYPE, DOCTYPE + stamp)
  end
  private_class_method :head

  # The markup and styles around the script, each CDN marker filled from
  # +scripts+.
  def self.shell(scripts)
    [ BEFORE_SCRIPT, AFTER_SCRIPT ].map { |parts| CDN.fill(parts.map { |part| File.binread(File.join(ROOT, part)) }.join, scripts) }
  end
  private_class_method :shell

  # A part on disk the lists do not name would vanish from the page with
  # nothing to say so; a listed part that is gone is a typo.
  def self.shell_listing
    listed = BEFORE_SCRIPT + AFTER_SCRIPT
    found = []
    unlisted = shell_files - listed
    missing = listed - shell_files
    found << "web/src has parts web/build.rb does not list: #{unlisted.join(", ")}" unless unlisted.empty?
    found << "web/build.rb lists parts web/src does not have: #{missing.join(", ")}" unless missing.empty?
    found
  end
  private_class_method :shell_listing

  def self.digest(text)
    Digest::SHA256.hexdigest(text)
  end
  private_class_method :digest
end
