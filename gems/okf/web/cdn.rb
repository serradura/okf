# frozen_string_literal: true

require "digest"
require "json"

module WebSources
  # The page's CDN scripts. No part under web/src names one's version or
  # digest. A part names the package and the file, `okf-cdn:` and the package's
  # own path to it, then `okf-sri` where the digest goes (JS_PAIR, HTML_PAIR).
  # web/package.json's dependencies pin each package to one exact version, and
  # the build writes the jsDelivr URL and the sha384 of the file the installed
  # package publishes (#script).
  #
  # The stamp records the URL and digest of each script the markup loads
  # (#record), because those are the only bytes of the shell that cannot be
  # rebuilt without node_modules. WebSources.problems fills the markup from
  # that record (#recorded), so a digest edited in the markup alone reads as a
  # markup difference. One edited in the record too is the template's word for
  # itself, as the script's digest is: the suite checks each version and path
  # against web/package.json, and only `rake web:test` checks a digest.
  #
  # Like build.rb, this loads in the suite and holds to the gem's 2.4 floor.
  module CDN
    URL = "https://cdn.jsdelivr.net/npm/"
    PACKAGE = File.expand_path("package.json", __dir__)
    MODULES = File.expand_path("node_modules", __dir__)

    # The pair keeps the shape of the output, a [url, digest] pair of strings in
    # a script and the src and integrity attributes of a <script> tag, so the
    # code that reads the pair reads the same pair in the source. Neither half is
    # a URL: one left unresolved loads nothing, where a bare package URL would
    # load whatever was published last.
    JS_PAIR = /(['"])okf-cdn:([^'"]+)\1(\s*,\s*)\1okf-sri\1/.freeze
    HTML_PAIR = /src="okf-cdn:([^"]+)"(\s+)integrity="okf-sri"/.freeze
    HALF_PAIR = /.{0,40}okf-(?:cdn|sri).{0,40}/.freeze
    RECORD = %r{ cdn:((?:@[^/@]+/)?[^/@]+)@([^/]+)/(\S+?)=(sha384-\S+)}.freeze

    # +text+ with each marker pair replaced by the [url, digest] +scripts+ holds
    # for its path. Half a pair left over is refused.
    def self.fill(text, scripts)
      filled = text.gsub(HTML_PAIR) do
        path, space = Regexp.last_match.captures
        url, integrity = scripts[path]
        %(src="#{url}"#{space}integrity="#{integrity}")
      end
      filled = filled.gsub(JS_PAIR) do
        quote, path, comma = Regexp.last_match.captures
        url, integrity = scripts[path]
        "#{quote}#{url}#{quote}#{comma}#{quote}#{integrity}#{quote}"
      end
      left = filled[HALF_PAIR]
      raise "a CDN marker without its pair: #{left.strip}" if left

      filled
    end

    # A table that answers each path it is asked for by asking +cdn+, once.
    def self.lookup(cdn = method(:script))
      Hash.new { |known, path| known[path] = cdn.call(path) }
    end

    # The jsDelivr URL and the SRI digest of one CDN script, from the version
    # web/package.json pins and the file the installed package publishes. A
    # file the package does not publish is refused: jsDelivr would generate it,
    # and says itself that a generated file is no fixed bytes to pin.
    def self.script(path, manifest: File.read(PACKAGE), modules: MODULES)
      name, file = path.match(%r{\A((?:@[^/@]+/)?[^/@]+)/(.+)\z}).to_a.drop(1)
      raise "a CDN marker names #{path}, which is not <package>/<file>" if file.nil? || file.split("/").include?("..")

      version = JSON.parse(manifest).fetch("dependencies", {})[name]
      raise "a part loads #{name}, which web/package.json's dependencies do not pin" unless version
      raise "web/package.json pins #{name} at #{version}: a CDN script takes one exact version" unless version =~ /\A\d+\.\d+\.\d+\z/

      meta = File.join(modules, name, "package.json")
      raise "#{name} is not installed: run `bundle exec rake web:setup`" unless File.file?(meta)

      installed = JSON.parse(File.read(meta))["version"]
      unless installed == version
        raise "node_modules has #{name}@#{installed}, web/package.json pins #{version}: run `bundle exec rake web:setup`"
      end

      bytes = File.join(modules, name, file)
      raise "#{name}@#{version} publishes no #{file}: jsDelivr would generate it, and a generated file has no fixed bytes to pin" unless File.file?(bytes)

      [ "#{URL}#{name}@#{version}/#{file}", "sha384-#{[ Digest::SHA384.digest(File.binread(bytes)) ].pack("m0")}" ]
    end

    # The stamp's record of a table: ` cdn:<package>@<version>/<file>=<digest>`
    # for each script it answered, in the order it was asked. ASCII only.
    def self.record(scripts)
      scripts.map { |_path, (url, integrity)| " cdn:#{url[URL.length..-1]}=#{integrity}" }.join
    end

    # The table a stamp's record describes. A path it does not record is
    # answered with nothing, so the markup that loads it differs from the
    # template.
    def self.recorded(record)
      record.scan(RECORD).map { |name, version, file, integrity| [ "#{name}/#{file}", [ "#{URL}#{name}@#{version}/#{file}", integrity ] ] }.to_h
    end
  end
end
