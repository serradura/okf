# frozen_string_literal: true

module OKF
  class Bundle
    # A bundle on disk — the directory-level handle. Reads a directory into a pure
    # OKF::Bundle once, exposes the analyzers over it,
    # and can materialize an in-memory bundle back to disk. Part of the shell.
    #
    #   folder = OKF::Bundle::Folder.load("docs")
    #   folder.bundle             # => OKF::Bundle (pure)
    #   folder.validate; folder.lint; folder.graph
    #   folder.concept("tables/orders")   # => OKF::Concept::File (or nil)
    #
    #   # build in memory (the Rails / snapshot-publisher path) and write it out:
    #   OKF::Bundle::Folder.new(bundle: pure_bundle, root: "out/dir").save
    class Folder
      attr_reader :root, :bundle

      def self.load(dir)
        root = File.expand_path(dir.to_s)
        new(bundle: Reader.read(root), root: root)
      end

      def initialize(bundle:, root:)
        @bundle = bundle
        @root = File.expand_path(root.to_s)
      end

      def concepts
        @bundle.concepts
      end

      def validate
        @bundle.validate
      end

      def lint(**options)
        @bundle.lint(**options)
      end

      def graph(minimal: false, body: true)
        @bundle.graph(minimal: minimal, body: body)
      end

      def skeleton
        @bundle.skeleton
      end

      def catalog
        @bundle.catalog
      end

      def hubs
        @bundle.hubs
      end

      def directories
        @bundle.directories
      end

      def directory_index
        @bundle.directory_index
      end

      def stats
        @bundle.stats
      end

      def tag_groups(by:, entries: nil)
        @bundle.tag_groups(by: by, entries: entries)
      end

      # The §6.3 inventory — this handle's half is the disk: the reader models
      # only markdown, so listing every `references/` directory here, at any
      # depth, is how a .py attester or a .sql computation becomes visible at
      # all. The pure model gets the manifest — what is listed, and what is on
      # disk but kept out — and answers the rest (citers, dangling pointers).
      def references
        listed, unlisted = reference_files
        Bundle::References.build(@bundle, files: listed, unlisted: unlisted)
      end

      # Every log.md with its content, root scope first — read live from disk so a
      # just-appended entry shows without a reload; the reserved snapshot is the
      # fallback if the file has since vanished. Shared by `okf render`'s bake
      # (OKF::Render::Graph.payload) and OKF::Server::App's /log endpoint.
      def log_entries
        @bundle.log_files.sort_by { |path| [ path == "log.md" ? 0 : 1, path ] }.map do |path|
          { path: path, dir: File.dirname(path), content: log_content(path) }
        end
      end

      # The bundle's display label — path arithmetic, no disk. It is a class
      # method so a caller that only wants the label (the registry naming an
      # entry) can have it without a Reader.read of every file.
      #
      # "parent/dir", because a bundle directory's own name is rarely unique
      # enough to name it by — except when that name is `.okf`, the conventional
      # container, and then the parent carries the whole answer on its own. A
      # registry of eight projects is eight rows reading `…/.okf`, which is the
      # one word that tells none of them apart; `repo/.okf` is read as "repo" by
      # anyone looking at it anyway.
      #
      # A directory with no parent to borrow (`/.okf`) keeps its own name: the
      # parent is `/`, which names nothing. That case used to compose into
      # `//.okf`.
      def self.label(root)
        pathname = Pathname.new(root)
        parent = pathname.parent.basename.to_s
        base = pathname.basename.to_s
        return base if [ "/", "." ].include?(parent)
        return parent if base == ".okf"

        "#{parent}/#{base}"
      end

      def name
        self.class.label(@root)
      end

      # A single-file handle for one concept id (read live from disk), or nil when no
      # concept in the loaded bundle has that id. The id may be a frontmatter `id`, so
      # it is resolved to a path through the bundle rather than assumed to be "id.md".
      def concept(id)
        path = @bundle.paths_by_id[id] or return nil
        Concept::File.read(root: @root, path: path)
      end

      # The raw markdown bytes for one concept id — read once through the same
      # containment guard as #concept, but without the parse #concept pays for,
      # so a caller that wants the file verbatim (never a re-serialized copy)
      # does one read, not a read plus a discarded frontmatter parse. nil when no
      # concept has that id; raises Path::Error if the file has become a symlink
      # escaping the root, and the reader's own SystemCallError if it has gone.
      def concept_source(id)
        path = @bundle.paths_by_id[id] or return nil
        Concept::File.new(root: @root, path: path).read
      end

      # Materialize the in-memory bundle to disk (Writer validates §11 before
      # publishing, so a malformed bundle is never written).
      def save(overwrite: false)
        Writer.call(
          bundle_path: @root,
          concepts: @bundle.concepts,
          index_files: reserved_hash("index.md"),
          log_files: reserved_hash("log.md"),
          overwrite: overwrite
        )
        self
      end

      def reload
        @bundle = Reader.read(@root)
        self
      end

      private

      # Bundle-relative paths of every file under a references/ directory at
      # any depth, sorted, split into [listed, unlisted] — §6.3 names the
      # subdirectory, not where it sits. A glob that matches nothing is simply
      # empty — no references/ and an empty references/ are the same
      # inventory. Hidden directories stay out, and so does a `References/`
      # that a case-insensitive filesystem lets the glob match: the model's own
      # predicate decides, exactly as the dangling check does.
      def reference_files
        return [ [], [] ] unless Dir.exist?(@root)

        real_root = File.realpath(@root)
        Dir.glob(File.join(@root, "**", "references", "**", "*"))
           .map { |path| Pathname.new(path).relative_path_from(Pathname.new(@root)).to_s }
           .select { |relative| Bundle::References.inside?(relative) && File.file?(File.join(@root, relative)) }
           .sort
           .partition { |relative| listable?(relative, real_root) }
      end

      # A file reached through real directories only, whose own resolved
      # location stays inside the root. The glob follows a `references`
      # component that is a link, which the reader's `**` never does: a link
      # out of the root would list outside names as the bundle's, and a link
      # within it would list the same files twice. A file that is itself a link
      # within the root is kept, as the reader keeps one.
      def listable?(relative, real_root)
        path = File.join(@root, relative)
        return false unless File.realpath(File.dirname(path)) == File.join(real_root, File.dirname(relative))

        SafeRead.contained_path!(@root, path, real_root: real_root)
        true
      rescue Path::Error, SystemCallError
        false
      end

      def reserved_hash(basename)
        @bundle.reserved
               .select { |entry| File.basename(entry.path) == basename }
               .each_with_object({}) { |entry, hash| hash[entry.path] = entry.content }
      end

      def log_content(path)
        # Live, but through the same containment as every other read: a log.md
        # that was a real file at boot and is a symlink out of the root now falls
        # back to the boot snapshot rather than serving the target — the same
        # answer a vanished file gets, since an escape is a file we must not read.
        SafeRead.read!(@root, File.join(@root, path))
      rescue SystemCallError, Path::Error
        @bundle.reserved_content(path)
      end
    end
  end
end
