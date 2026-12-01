# frozen_string_literal: true

require "set"

module OKF
  class Bundle
    # The §6.3 inventory, pure: every file under a `references/` directory at
    # any depth — handed in by the shell as +files+, because the reader models
    # concepts and this model performs no disk access — with which concepts
    # cite each one through the §6.2 path-valued fields (resource,
    # sources[].resource, computation, executor.resource, attester.resource),
    # plus the pointers into a `references/` that resolve to nothing.
    #
    # The bare-path trap is what the dangling list exists to surface: §6.2
    # resolves a bare path relative to the concept, so `references/x` from
    # `metrics/` means `metrics/references/x` — right when that directory
    # exists, a silent miss when the author meant the root's. When the missed
    # spelling would have hit with a leading slash, the entry says so.
    #
    # Scope is the folders, by design. §6.3 is "a naming convention, not a
    # requirement", and a computation stored beside its concept outside any
    # `references/` is legal — and deliberately not this inventory's to list.
    class References
      # +present+ answers whether a bundle-relative path exists on disk — the
      # shell's I/O, handed in so this model stays pure. The manifest says what
      # the inventory lists; only the disk can say a pointer resolves to
      # nothing, because the inventory deliberately leaves out paths that still
      # open (hidden ones, anything behind a directory link, a directory
      # itself). Without it the manifest is the only evidence.
      def self.build(bundle, files:, present: nil)
        new(bundle, files: files, present: present)
      end

      # Whether +path+ lies inside a directory named exactly `references`, at
      # whatever depth — the one predicate the shell's glob filter and the
      # dangling check share, so a case-insensitive filesystem cannot make the
      # two disagree. A bare `references/x` resolved from a subdirectory lands
      # in that subdirectory's references/, so this also catches the trap. The
      # resolver hands an escaping path back as written (§6.2 resolves it
      # nowhere), so a path still starting with `..` once cleaned leaves the
      # root and names no references/ of this bundle.
      def self.inside?(path)
        segments = Pathname.new(path).cleanpath.to_s.split("/")
        segments.first != ".." && segments[0...-1].include?("references")
      end

      # A pointer's path as written, fragment dropped and `.`/`..` cleaned —
      # the spelling the leading-slash hint tests at the root, and the one the
      # CLI prints for it.
      def self.bare(raw)
        Pathname.new(raw.to_s.split("#", 2).first.to_s).cleanpath.to_s
      end

      # Files under every references/ directory, at any depth, sorted by path, each
      # { path:, dir:, kind:, referenced_by: [ { id:, field: } ] } — kind is
      # "concept" when the file is a parsed concept (§6.3 allows both), "file"
      # otherwise. referenced_by is ordered by citing concept id.
      attr_reader :entries

      # Pointers into any references/ that resolve to no file, ordered by
      # concept id then field position, each { id:, field:, raw:, resolved:,
      # hint: } — hint names the leading-slash fix when the bare spelling, read
      # from the bundle root, names an existing file; nil otherwise. Only the
      # root spelling is tried, not an ancestor directory's references/.
      attr_reader :dangling

      def initialize(bundle, files:, present: nil)
        @bundle = bundle
        @files = files.sort
        @existing = @files.to_set
        @present = present
        build!
      end

      private

      def build!
        concept_paths = @bundle.concepts.to_set(&:path)
        cited = {}
        @dangling = []

        @bundle.concepts.sort_by(&:id).each do |concept|
          path_fields(concept).each do |field, raw|
            target = Markdown::Links.resolve_path(raw, from: concept.path, bundle: @bundle.root)
            next if target.nil? # external, empty, or a directory — not a file pointer

            # The resolver leaves a leading-slash path as given, so `.` and `..`
            # are cleaned here, once, for the lookup, the citation and the row.
            target = Pathname.new(target).cleanpath.to_s
            if @existing.include?(target)
              (cited[target] ||= []) << { id: concept.id, field: field }
            elsif self.class.inside?(target) && !(@present && @present.call(target))
              @dangling << dangling_row(concept, field, raw, target)
            end
          end
        end

        @entries = @files.map do |path|
          { path: path, dir: File.dirname(path),
            kind: concept_paths.include?(path) ? "concept" : "file",
            referenced_by: cited[path] || [] }
        end
      end

      # Every §6.2 path-valued field this concept carries, as
      # [ field-label, raw ] pairs. sources includes §13.1's lifted Citations —
      # when the fallback is a concept's provenance, its pointers are too.
      def path_fields(concept)
        fields = [
          [ "resource", concept.frontmatter["resource"] ],
          [ "computation", concept.computation ],
          [ "executor.resource", concept.executor && concept.executor["resource"] ],
          [ "attester.resource", concept.attester && concept.attester["resource"] ]
        ]
        concept.sources.each_with_index do |source, index|
          fields << [ "sources[#{index}].resource", source["resource"] ]
        end
        fields.reject { |_field, raw| OKF.blank?(raw) }
      end

      def dangling_row(concept, field, raw, target)
        bare = self.class.bare(raw)
        hint = nil
        if !bare.start_with?("/") && bare != target && @existing.include?(bare)
          hint = "/#{bare} exists — missing leading slash?"
        end
        { id: concept.id, field: field, raw: raw.to_s, resolved: target, hint: hint }
      end
    end
  end
end
