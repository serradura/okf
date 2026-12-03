# frozen_string_literal: true

require_relative "../cli_integration_case"

# `okf files` end-to-end — the file tree: every concept as a path, grouped by the
# folder it actually lives in (not by area, as `catalog` groups). An advisory read
# (exit 0), narrowed by the same --type/--area/--tag filters and projected by
# --fields/--except.
module ByDir
  # Bundles named by path — the plain form every verb accepts.
  class CLIFilesTest < CLIIntegrationCase
    test "lists filenames under their folder, with the total in the header (exit 0)" do
      result = okf("files", fixture("conformant"))

      assert_equal 0, result.status
      assert_match(/Files — .*conformant \(3 files\)/, result.out)
      assert_match(/datasets\/\n {4}sales\.md {2}Sales/, result.out)
      assert_match(/tables\/\n {4}customers\.md {2}Customers\n {4}orders\.md {5}Orders/, result.out) # names pad to a column
    end

    # Where `catalog` rolls a nested concept up to its top-level area, `files` shows
    # the folder on disk — the two views answer different questions.
    test "groups by the full folder, not the top-level area" do
      result = okf("files", fixture("edge-cases"))

      assert_match(/deeply\/nested\/path\/\n {4}concept\.md {2}Deep/, result.out)
      assert_match(/\(root\)\n {4}links-in-fences\.md/, result.out)
    end

    test "--json emits the bundle envelope and the row shape, path first" do
      data = json(okf("files", fixture("conformant"), "--json"))

      assert_equal fixture("conformant"), data.fetch("bundle")
      assert_equal 3, data.fetch("count")
      assert_equal %w[path id dir type title description], data.fetch("files").first.keys
      assert_equal "datasets/sales.md", data.fetch("files").first.fetch("path")
      assert_equal "datasets", data.fetch("files").first.fetch("dir")
    end

    test "--pretty implies --json and indents it" do
      result = okf("files", fixture("minimal"), "--pretty")

      assert_equal "note.md", JSON.parse(result.out).fetch("files").first.fetch("path") # implies --json
      assert_match(/^\{\n  "bundle": /, result.out)                                     # …and indents it
      assert_match(/^\{"bundle"/, okf("files", fixture("minimal"), "--json").out)       # compact without it
    end

    test "--fields keeps only the named properties (and implies --json)" do
      data = json(okf("files", fixture("conformant"), "--fields", "path,title"))

      assert_equal %w[path title], data.fetch("files").first.keys
      assert_equal "Sales", data.fetch("files").first.fetch("title")
      assert_equal 3, data.fetch("count") # the envelope is never projected away
    end

    test "--except drops the named properties (and implies --json)" do
      data = json(okf("files", fixture("conformant"), "--except", "description,type"))
      row = data.fetch("files").first

      assert_equal %w[path id dir title], row.keys
      refute row.key?("description")
    end

    test "field names match case-insensitively" do
      data = json(okf("files", fixture("conformant"), "--fields", "PATH,Title"))

      assert_equal %w[path title], data.fetch("files").first.keys
    end

    test "--fields and --except are mutually exclusive (exit 2)" do
      result = okf("files", fixture("conformant"), "--fields", "path", "--except", "title")

      assert_equal 2, result.status
      assert_match(/mutually exclusive/, result.err)
    end

    test "an unknown field is a usage error naming the valid ones (exit 2)" do
      result = okf("files", fixture("conformant"), "--fields", "bogus")

      assert_equal 2, result.status
      assert_match(/unknown field\(s\): bogus/, result.err)
      assert_match(/available: path, id, dir, type, title, description/, result.err)
      assert_equal "", result.out
      assert_equal 2, okf("files", fixture("conformant"), "--except", "nope").status # --except too
    end

    test "--type selects one concept type, case-insensitively" do
      result = okf("files", fixture("conformant"), "--type", "BigQuery Dataset")

      assert_equal 0, result.status
      assert_match(/\(1 of 3 files\)/, result.out) # the header counts the narrowing
      assert_match(/sales\.md {2}Sales/, result.out)
      refute_match(/customers\.md/, result.out)

      folded = json(okf("files", fixture("conformant"), "--type", "bigquery dataset", "--json"))
      assert_equal [ "datasets/sales.md" ], folded.fetch("files").map { |row| row["path"] }
    end

    test "--area selects a top-level area, case-insensitively, and takes `root`" do
      data = json(okf("files", fixture("conformant"), "--area", "TABLES", "--json"))
      assert_equal %w[tables/customers.md tables/orders.md], data.fetch("files").map { |row| row["path"] }

      # --area is the *top-level* area, so it reaches a file nested below it; the row's
      # own `dir` stays the folder on disk.
      nested = json(okf("files", fixture("edge-cases"), "--area", "deeply", "--json"))
      assert_equal [ "deeply/nested/path/concept.md" ], nested.fetch("files").map { |row| row["path"] }
      assert_equal "deeply/nested/path", nested.fetch("files").first.fetch("dir")

      rooted = json(okf("files", fixture("edge-cases"), "--area", "root", "--json"))
      assert_equal 3, rooted.fetch("count")
    end

    test "--dir selects a directory and everything beneath it, and takes `root`" do
      data = json(okf("files", fixture("conformant"), "--dir", "TABLES", "--json"))
      assert_equal %w[tables/customers.md tables/orders.md], data.fetch("files").map { |row| row["path"] }

      nested = json(okf("files", fixture("edge-cases"), "--dir", "deeply/nested", "--json"))
      assert_equal [ "deeply/nested/path/concept.md" ], nested.fetch("files").map { |row| row["path"] }

      rooted = json(okf("files", fixture("edge-cases"), "--dir", "root", "--json"))
      assert_equal 3, rooted.fetch("count") # the root's own files, nothing beneath them
    end

    # The dirs-source rule, pinned for this verb too: hollow's `root/` holds
    # only an index.md, so only Bundle#directories can see it. A regression
    # re-deriving the set from the entries folds the alias and answers the
    # bundle root here — green everywhere except this test.
    test "--dir root yields to a real `root` directory the catalog cannot see" do
      data = json(okf("files", fixture("hollow"), "--dir", "root", "--json"))
      assert_equal 0, data.fetch("count"), "the alias won and answered for the bundle root"
      assert_empty data.fetch("files")
    end

    test "--area still selects, and warns on stderr" do
      result = okf("files", fixture("conformant"), "--area", "tables", "--json")

      assert_equal 0, result.status
      assert_equal "warning: --area is deprecated, use --dir\n", result.err
      assert_equal 2, json(result).fetch("count")
      assert_empty okf("files", fixture("conformant"), "--dir", "tables", "--json").err
    end

    # The row carries no `tags` key, but --tag still filters: the narrowing runs over
    # the catalog metadata behind the view, not over the projected row.
    test "--tag selects concepts carrying a tag, case-insensitively" do
      data = json(okf("files", fixture("conformant"), "--tag", "ORDERS", "--json"))

      assert_equal 1, data.fetch("count")
      assert_equal "tables/orders.md", data.fetch("files").first.fetch("path")
      refute data.fetch("files").first.key?("tags")
    end

    test "a filter composes with a projection" do
      data = json(okf("files", fixture("conformant"), "--area", "tables", "--fields", "path"))

      assert_equal [ { "path" => "tables/customers.md" }, { "path" => "tables/orders.md" } ], data.fetch("files")
    end

    test "a filter matching nothing is an empty list, not an error (exit 0)" do
      result = okf("files", fixture("conformant"), "--tag", "nosuchtag", "--json")

      assert_equal 0, result.status
      assert_equal 0, json(result).fetch("count")
      assert_equal [], json(result).fetch("files")
      assert_match(/\(0 of 3 files\)/, okf("files", fixture("conformant"), "--tag", "nosuchtag").out)
    end

    # The identity contract: `bundle` is always the directory, `slug` only ever a
    # registry slug — so a row's `path` resolves under `bundle` without a second lookup.
    test "a bundle named by path carries no slug key" do
      data = json(okf("files", fixture("conformant"), "--json"))

      assert_equal fixture("conformant"), data.fetch("bundle")
      refute data.key?("slug")
      refute_match(/@/, okf("files", fixture("conformant")).out.lines.first)
    end

    test "best-effort read: malformed files are skipped (stderr), stdout stays valid" do
      result = okf("files", fixture("malformed"))
      assert_equal 0, result.status
      assert_match(/skipped 2 unusable file\(s\)/, result.err)
      assert_match(/good\.md {8}Good/, result.out) # the three that parse still list

      machine = okf("files", fixture("malformed"), "--json")
      assert_equal %w[blank-type.md good.md no-type.md], json(machine).fetch("files").map { |row| row["path"] }
    end

    test "an empty bundle lists zero files, not a crash" do
      result = okf("files", fixture("empty"))
      assert_equal 0, result.status
      assert_match(/\(0 files\)/, result.out)

      assert_equal [], json(okf("files", fixture("empty"), "--json")).fetch("files")
    end

    test "usage errors exit 2: a missing directory, a bad flag, no directory at all" do
      missing = okf("files", File.join(BUNDLES, "does-not-exist"))
      assert_equal 2, missing.status
      assert_match(/is not a directory/, missing.err)

      bad_flag = okf("files", fixture("conformant"), "--nope")
      assert_equal 2, bad_flag.status
      assert_match(/invalid option: --nope/, bad_flag.err)

      banner = okf("files")
      assert_equal 2, banner.status
      assert_match(/Usage: okf files <dir\|@slug>/, banner.err)
    end
    test "--status and --trust narrow the file tree, in both formats" do
      human = okf("files", fixture("v0_2"), "--trust", "human-reviewed")
      assert_equal 0, human.status
      assert_match(/orders\.md/, human.out)
      refute_match(/customers\.md/, human.out)

      machine = json(okf("files", fixture("v0_2"), "--status", "draft", "--json"))
      assert_equal [ "tables/customers.md" ], machine.fetch("files").map { |row| row["path"] }
    end

    test "trust is the catalog's column, not this row's — --fields trust exits 2" do
      result = okf("files", fixture("v0_2"), "--fields", "trust")

      assert_equal 2, result.status
      assert_match(/unknown field/, result.err)
    end

    # ── the file a concept lives in ──

    # An `id:` in the frontmatter moves the concept's identity, not its file.
    # `files` is the "what is on disk" view, so every one of its outputs names
    # the file — the bare `#{id}.md` it used to build sent a pipe to a path that
    # does not exist.
    test "the path is the file's, even when an id: moves the concept" do
      dir = fixture("aliased-id")

      assert_equal "tables/orders.md", json(okf("files", dir, "--json")).fetch("files").first.fetch("path")
      assert_match(%r{^  tables/\n {4}orders\.md {2}Orders$}, okf("files", dir).out)
      assert_equal "tables/orders.md  Orders\n", okf("files", dir, "--flat").out
      assert_equal "#{File.join(dir, "tables/orders.md")}\n", okf("files", dir, "--paths").out
    end

    # ── --flat and --paths ──

    test "--flat prints one line per concept, path then title, and nothing else" do
      result = okf("files", fixture("conformant"), "--flat")

      assert_equal 0, result.status
      assert_equal "datasets/sales.md    Sales\ntables/customers.md  Customers\ntables/orders.md     Orders\n", result.out
    end

    test "--paths prints one path per line, joined to the directory given" do
      dir = fixture("conformant")
      result = okf("files", dir, "--paths")

      assert_equal 0, result.status
      assert_equal %w[datasets/sales.md tables/customers.md tables/orders.md].map { |path| File.join(dir, path) },
        result.out.lines.map(&:chomp)
    end

    test "a trailing slash on the directory does not double in the paths" do
      assert_equal File.join(fixture("conformant"), "datasets/sales.md"),
        okf("files", "#{fixture("conformant")}/", "--paths").out.lines.first.chomp
    end

    test "--paths lists concepts only: no index.md, but a markdown file under references/ is a concept" do
      paths = okf("files", fixture("v0_2"), "--paths").out.lines.map(&:chomp)

      assert_equal 6, paths.size
      assert_includes paths, File.join(fixture("v0_2"), "references/skills/run-on-bigquery.md")
      assert(paths.none? { |path| File.basename(path) == "index.md" })
    end

    test "--flat and --paths narrow with the same filters" do
      assert_equal "tables/customers.md  Customers\ntables/orders.md     Orders\n",
        okf("files", fixture("conformant"), "--flat", "--dir", "tables").out
      assert_equal 1, okf("files", fixture("conformant"), "--paths", "--tag", "orders").out.lines.size
    end

    test "--sort orders the flat list and leads each line with the date it sorted by" do
      lines = okf("files", fixture("v0_2"), "--sort", "generated").out.lines

      assert_equal 6, lines.size, "no header and no blank lines"
      assert_match(%r{\A2026-06-04T14:20:00Z  metrics/orders-daily\.md {2,}\S}, lines.first)
      assert_match(%r{\A2026-01-09T08:00:00Z  tables/legacy-orders\.md}, lines.last)
      assert_equal lines, okf("files", fixture("v0_2"), "--sort", "generated", "--flat").out.lines
    end

    test "--sort orders --paths, and --json keeps the same order" do
      dir = fixture("v0_2")
      paths = okf("files", dir, "--paths", "--sort", "verified", "--order", "asc").out.lines.map(&:chomp)
      rows = json(okf("files", dir, "--json", "--sort", "verified", "--order", "asc")).fetch("files")

      assert_equal File.join(dir, "tables/customers.md"), paths.first
      assert_equal File.join(dir, "tables/orders.md"), paths[1]
      assert_equal paths, rows.map { |row| File.join(dir, row.fetch("path")) }
    end

    test "an undated row says so with a dash in the date column" do
      lines = okf("files", fixture("v0_2"), "--sort", "verified").out.lines

      assert_match(/\A—\s+metrics\/orders-daily\.md/, lines[2])
    end

    test "--flat, --paths and the JSON flags combine with none of each other (exit 2)" do
      dir = fixture("conformant")

      both = okf("files", dir, "--flat", "--paths")
      assert_equal 2, both.status
      assert_equal "error: --flat and --paths are mutually exclusive\n", both.err

      [ %w[--paths --json], %w[--paths --fields path], %w[--flat --pretty], %w[--flat --except title] ].each do |flags|
        result = okf("files", dir, *flags)
        assert_equal 2, result.status, flags.join(" ")
        assert_equal "error: #{flags.first} prints plain text, so it takes none of --json, --pretty, --fields, --except\n",
          result.err, flags.join(" ")
        assert_empty result.out
      end
    end

    test "--order without --sort is a usage error here too" do
      result = okf("files", fixture("conformant"), "--paths", "--order", "asc")

      assert_equal 2, result.status
      assert_match(/order needs sort/, result.err)
    end

    test "a filter matching nothing prints nothing at all (exit 0)" do
      [ "--flat", "--paths" ].each do |flag|
        result = okf("files", fixture("conformant"), flag, "--type", "nope")
        assert_equal 0, result.status
        assert_equal "", result.out, flag
      end
    end

    test "a skipped file is a note on stderr, and stdout stays a clean list of paths" do
      result = okf("files", fixture("malformed"), "--paths")

      assert_equal 0, result.status
      assert_match(/skipped 2 unusable file\(s\)/, result.err)
      assert_equal %w[blank-type.md good.md no-type.md].map { |path| File.join(fixture("malformed"), path) },
        result.out.lines.map(&:chomp)
    end
  end
end
