# frozen_string_literal: true

require "uri"

module OKF
  module Markdown
    # Markdown cross-link extraction and resolution — the single source of truth for
    # "which concepts does this body point at". Shared by OKF::Bundle::Graph (to build edges)
    # and OKF::Bundle::Validator (to warn on broken cross-links, §6.1), so both agree on what
    # counts as a link and where it resolves.
    module Links
      FENCE = /\A(```|~~~)/.freeze
      # Inline code span: a run of N backticks, the shortest content (which may hold
      # shorter backtick runs, per CommonMark), then a matching run of N backticks.
      # Links inside inline code render as literal text, not edges, so these are
      # blanked before scanning — the inline analogue of FENCE.
      CODE_SPAN = /(`+).*?\1/.freeze
      # Inline link [text](target) or [text](target "title"); (?<!!) skips images.
      # Group 1 is the label. The destination is either bracketed (group 2,
      # spaces allowed) or bare (group 3). Citations uses the same captures.
      INLINE_LINK = /(?<!!)\[([^\]]*)\]\((?:<([^<>\r\n]+)>|([^)<>\s]+))(?:\s+"[^"]*")?\)/.freeze
      # Reference-style use: full [text][label] or collapsed [label][]; (?<!!) skips
      # images. group 1 = text/label, group 2 = the explicit label (empty if collapsed).
      REFERENCE_LINK = /(?<!!)\[([^\]]*)\]\[([^\]]*)\]/.freeze
      # Reference definition: [label]: target  (optionally followed by a "title").
      # A label may not begin with `^`: that is a footnote definition (§5.1
      # per-claim attribution), which would otherwise read as a reference
      # definition nothing ever uses.
      DEFINITION = /\A[ \t]{0,3}\[([^\^\]][^\]]*)\]:[ \t]*(\S+)/.freeze
      # In-prose footnote reference [^label] — §5.1 joins it on a sources[].id;
      # (?<!!) skips an image whose alt text happens to start with a caret.
      FOOTNOTE_REFERENCE = /(?<!!)\[\^([^\]\s]+)\]/.freeze
      # A footnote definition line ([^label]: prose) — never a reference.
      FOOTNOTE_DEFINITION = /\A[ \t]{0,3}\[\^([^\]\s]+)\]:/.freeze
      # The URI scheme grammar, in one source string the citation item
      # regexes compose from — schemes are case-insensitive (RFC 3986), and
      # answering the case question in two places had HTTP:// counted as
      # provenance by Citations and as prose by this module.
      SCHEME_NAME = "[a-zA-Z][a-zA-Z0-9+.-]*"
      SCHEME = %r{\A#{SCHEME_NAME}://}.freeze
      # mailto has no ://, so SCHEME cannot see it — and a scheme name is as
      # case-insensitive here as everywhere else. This guard sat inline and
      # case-sensitive in three places; `MAILTO:user@example.md` then passed
      # both gates and resolved as a relative path.
      MAILTO = /\Amailto:/i.freeze

      module_function

      # Raw link targets in +body+, in document order, skipping fenced code blocks
      # and image links. Handles both inline links and standard reference-style links
      # (resolving [text][label] against its [label]: target definition). Targets
      # keep any +#anchor+ — {resolve} strips it.
      def extract(body)
        text = body.to_s
        definitions = reference_definitions(text)
        found = []
        each_prose_line(text) do |line|
          line.scan(INLINE_LINK) { |_text, bracketed, bare| found << (bracketed || bare) }
          line.scan(REFERENCE_LINK).each do |label, explicit|
            key = (explicit.empty? ? label : explicit).strip.downcase
            target = definitions[key]
            found << target if target
          end
        end
        found
      end

      # Map every reference definition (+[label]: target+) to its target, keyed by
      # the lowercased label. Definitions may appear anywhere, so they are collected
      # before uses are resolved.
      def reference_definitions(text)
        definitions = {}
        each_prose_line(text) do |line|
          match = DEFINITION.match(line)
          definitions[match[1].strip.downcase] = match[2] if match
        end
        definitions
      end

      # The distinct footnote labels referenced in prose (§5.1), in document
      # order. A definition's own leading token is not a reference — a source
      # cited only by `[^a]:` itself is still uncited — but the prose *after*
      # it is prose like any other: `[^a]: see also [^b]` cites b, and skipping
      # the whole line made that citation invisible to both provenance checks.
      # Labels are deduplicated so one unmatched label yields one finding, not
      # one per use.
      def footnote_references(text)
        labels = []
        each_prose_line(text) do |line|
          line.sub(FOOTNOTE_DEFINITION, "").scan(FOOTNOTE_REFERENCE) { |captures| labels << captures.first }
        end
        labels.uniq
      end

      # The footnote labels a body *defines* (`[^label]: …`), deduplicated. A
      # label with a definition is a self-contained GFM content footnote;
      # §5.1's keyed attribution never reserves the whole label space, so the
      # provenance checks treat only undefined, unmatched labels as dangling.
      def footnote_definitions(text)
        labels = []
        each_prose_line(text) do |line|
          match = FOOTNOTE_DEFINITION.match(line)
          labels << match[1] if match
        end
        labels.uniq
      end

      # Yield each line outside a fenced code block, with inline code spans blanked.
      # Both exclusions mirror the rendered document: fenced and inline code are
      # literal text, so a link written inside them is not a cross-link.
      def each_prose_line(text)
        in_fence = false
        text.each_line do |line|
          if FENCE.match?(line.strip)
            in_fence = !in_fence
            next
          end
          yield line.gsub(CODE_SPAN, " ") unless in_fence
        end
      end

      # Resolve a raw link target to a bundle-relative +.md+ path, or +nil+ when the
      # target is not an in-scope markdown cross-link (external scheme, mailto,
      # non-+.md+, directory, or empty). A relative link that escapes the bundle root
      # is returned verbatim, so the validator can flag it "not found" and the graph
      # can drop it.
      #
      # @param from   [String] bundle-relative path of the source file, e.g. "features/x.md"
      # @param bundle [String] path to the bundle root
      def resolve(raw, from:, bundle:, markdown: true)
        # Split before decoding so %23 remains part of the filename.
        # A path is not form data: a literal + stays a plus.
        target = raw.to_s.split("#", 2).first.to_s
        target = URI::DEFAULT_PARSER.unescape(target) if markdown
        return nil unless target.valid_encoding? && target.end_with?(".md")
        return nil if target.include?("\0")

        bundle_path(target, from: from, bundle: bundle)
      end

      # §6.2 resource fields are file paths, not Markdown destinations.
      # Keep literal percent escapes and accept any file extension.
      def resolve_path(raw, from:, bundle:)
        bundle_path(raw.to_s.split("#", 2).first.to_s, from: from, bundle: bundle)
      end

      def bundle_path(target, from:, bundle:)
        return nil if target.empty? || target.end_with?("/")
        return nil if target.match?(SCHEME) || target.match?(MAILTO)
        return target.sub(%r{\A/+}, "") if target.start_with?("/")

        bundle_abs = File.expand_path(bundle)
        source_dir = File.dirname(File.expand_path(from, bundle_abs))
        candidate = File.expand_path(target, source_dir)
        if candidate == bundle_abs || candidate.start_with?("#{bundle_abs}/")
          Pathname.new(candidate).relative_path_from(Pathname.new(bundle_abs)).to_s
        else
          target
        end
      end
      private_class_method :bundle_path
    end
  end
end
