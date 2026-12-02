# frozen_string_literal: true

require_relative "../cli_integration_case"

# `okf references` end-to-end — the §6.3 inventory: every file under
# `references/`, which concepts cite it through the §6.2 path-valued fields
# (resource, sources[].resource, computation, executor.resource,
# attester.resource), and the pointers into `references/` that resolve to
# nothing — bare paths written from a subdirectory first among them, since §6.2
# resolves those relative to the concept. An advisory read (exit 0): what a
# curator acts on lives in the output, never the status.
module ByDir
  # Bundles named by path — the plain form every verb accepts.
  class CLIReferencesTest < CLIIntegrationCase
    test "inventories the references/ tree with each file's citers (exit 0)" do
      result = okf("references", fixture("v0_2"))

      assert_equal 0, result.status
      assert_match(/References — .*v0_2 \(3 files\)/, result.out)
      assert_match(%r{references/attesters/\n {4}revenue\.py {2}← metrics/revenue \(attester\.resource\)}, result.out)
      assert_match(%r{references/computations/\n {4}orders-daily\.sql {2}← metrics/orders-daily \(computation\)}, result.out)
      refute_match(/dangling/, result.out, "a clean bundle has no dangling section")
    end

    test "a references/ file that is itself a concept is marked, and carries every citer" do
      result = okf("references", fixture("v0_2"))

      assert_match(
        %r{run-on-bigquery\.md {2}\[concept\] {2}← metrics/orders-daily \(executor\.resource\), metrics/revenue \(executor\.resource\)},
        result.out
      )
    end

    test "an uncited file says so, and a bare path from a subdirectory dangles with the leading-slash hint" do
      result = okf("references", fixture("references-trap"))

      assert_equal 0, result.status
      assert_match(/References — .* \(2 files\)/, result.out)
      assert_match(%r{revenue\.py {2}← overview \(sources\[0\]\.resource\)}, result.out,
        "the same bare spelling resolves from the root, so the root concept cites it")
      assert_match(/scratch\.txt {2}\(unreferenced\)/, result.out)
      assert_match(/dangling pointers:/, result.out)
      assert_includes result.out,
        "    metrics/report — sources[0].resource: references/attesters/revenue.py\n      " \
        "resolves to metrics/references/attesters/revenue.py, which does not exist " \
        "— /references/attesters/revenue.py does (missing leading slash?)\n"
      assert_match(
        %r{metrics/report — sources\[1\]\.resource: /references/specs/missing\.md\n {6}resolves to references/specs/missing\.md, which does not exist$},
        result.out
      )
    end

    test "a references/ directory below the root is inventoried too, and a bare path into it resolves" do
      result = okf("references", fixture("references-nested"))

      assert_equal 0, result.status
      assert_match(/References — .* \(3 files\)/, result.out)
      assert_match(
        %r{computations/references/attesters/\n {4}revenue\.py {2}← computations/revenue \(sources\[0\]\.resource\)},
        result.out
      )
      assert_match(%r{computations/references/notes/\n {4}scratch\.txt {2}\(unreferenced\)}, result.out)
      assert_match(%r{^  references/attesters/\n {4}shared\.py {2}← computations/revenue \(sources\[1\]\.resource\)},
        result.out)

      dangling = json(okf("references", fixture("references-nested"), "--json")).fetch("dangling")
      assert_equal(
        [ { "id" => "computations/revenue", "field" => "sources[2].resource",
            "raw" => "references/specs/missing.md",
            "resolved" => "computations/references/specs/missing.md", "hint" => nil } ],
        dangling,
        "only the file never written dangles — the one beside its concept exists"
      )
    end

    test "references/ directories two and three levels down, and one nested in the root's, are each listed once" do
      data = json(okf("references", fixture("references-deep"), "--json"))
      rows = data.fetch("references")

      assert_equal [ "finance/quarterly/close/references/checklist.txt",
                     "finance/quarterly/references/attesters/quarterly.py",
                     "references/vendor/references/inner.txt" ], rows.map { |row| row.fetch("path") }
      assert_equal [ [ { "id" => "finance/quarterly/report", "field" => "sources[1].resource" } ],
                     [ { "id" => "finance/quarterly/report", "field" => "sources[0].resource" } ],
                     [ { "id" => "finance/quarterly/report", "field" => "sources[2].resource" } ] ],
        rows.map { |row| row.fetch("referenced_by") }
      assert_equal [], data.fetch("dangling"), "every pointer lands in a references/ that exists"
    end

    test "a references/ symlinked out of the bundle is not inventoried, at any depth" do
      outside = File.join(@out_dir, "outside", "references")
      FileUtils.mkdir_p(outside)
      File.write(File.join(outside, "secret.txt"), "outside the bundle\n")
      bundle = scratch_bundle("escaping")
      FileUtils.mkdir_p(File.join(bundle, "references"))
      FileUtils.mkdir_p(File.join(bundle, "computations"))
      File.write(File.join(bundle, "references", "kept.py"), "print(1)\n")
      File.symlink(File.join(outside, "secret.txt"), File.join(bundle, "references", "leak.txt"))
      File.symlink(outside, File.join(bundle, "computations", "references"))

      rows = json(okf("references", bundle, "--json")).fetch("references")

      assert_equal [ "references/kept.py" ], rows.map { |row| row.fetch("path") },
        "a symlink whose target leaves the root is outside the bundle, as it is for the reader"
    end

    test "a pointer to a references/ file whose link leaves the bundle dangles" do
      outside = File.join(@out_dir, "outside-target")
      FileUtils.mkdir_p(File.join(outside, "references"))
      File.write(File.join(outside, "secret.txt"), "outside the bundle\n")
      File.write(File.join(outside, "references", "x.py"), "print(1)\n")
      bundle = scratch_bundle("escaping-pointers")
      FileUtils.mkdir_p(File.join(bundle, "references"))
      FileUtils.mkdir_p(File.join(bundle, "c"))
      File.symlink(File.join(outside, "secret.txt"), File.join(bundle, "references", "leak.txt"))
      File.symlink(outside, File.join(bundle, "c", "link"))
      cite(bundle, "m/n.md", "/references/leak.txt", "/c/link/references/x.py")

      dangling = json(okf("references", bundle, "--json")).fetch("dangling")

      assert_equal [ "/references/leak.txt", "/c/link/references/x.py" ], dangling.map { |row| row.fetch("raw") },
        "a file the bundle refuses to read is missing from it, whether the link is the file or a directory above it"
    end

    test "a references/ symlinked to another inside the bundle is not walked twice" do
      bundle = scratch_bundle("aliased")
      FileUtils.mkdir_p(File.join(bundle, "references"))
      FileUtils.mkdir_p(File.join(bundle, "c"))
      File.write(File.join(bundle, "references", "real.py"), "print(1)\n")
      File.symlink(File.join(bundle, "references"), File.join(bundle, "c", "references"))

      rows = json(okf("references", bundle, "--json")).fetch("references")

      assert_equal [ "references/real.py" ], rows.map { |row| row.fetch("path") },
        "a directory symlink is not walked, as the reader does not walk one"
    end

    test "a leading-slash pointer whose .. stays inside the bundle still dangles" do
      bundle = scratch_bundle("dotted")
      FileUtils.mkdir_p(File.join(bundle, "m"))
      File.write(File.join(bundle, "m", "n.md"), <<~MD)
        ---
        type: Note
        title: Dotted
        sources:
          - title: Never written
            resource: /references/sub/../missing.py
        ---

        The .. climbs out of sub/ but not out of references/.
      MD

      dangling = json(okf("references", bundle, "--json")).fetch("dangling")

      assert_equal [ "/references/sub/../missing.py" ], dangling.map { |row| row.fetch("raw") },
        "a .. that stays inside the root names this bundle's references/, so the miss is reported"
    end

    test "a pointer through a references/ link inside the bundle is not dangling" do
      bundle = scratch_bundle("linked-pointer")
      FileUtils.mkdir_p(File.join(bundle, "references"))
      FileUtils.mkdir_p(File.join(bundle, "c"))
      FileUtils.mkdir_p(File.join(bundle, "m"))
      File.write(File.join(bundle, "references", "real.py"), "print(1)\n")
      File.symlink(File.join(bundle, "references"), File.join(bundle, "c", "references"))
      File.write(File.join(bundle, "m", "n.md"),
        "---\ntype: Note\ntitle: Linked\nsources:\n  - resource: /c/references/real.py\n---\n\nThrough the link.\n")

      assert_equal [], json(okf("references", bundle, "--json")).fetch("dangling"),
        "the file opens through the link — left out of the inventory, but not missing"
    end

    test "only a directory named exactly references is inventoried, whatever the filesystem's case rule" do
      bundle = scratch_bundle("cased-references")
      FileUtils.mkdir_p(File.join(bundle, "a", "References"))
      FileUtils.mkdir_p(File.join(bundle, "references"))
      File.write(File.join(bundle, "a", "References", "up.py"), "print(1)\n")
      File.write(File.join(bundle, "references", "kept.py"), "print(1)\n")

      rows = json(okf("references", bundle, "--json")).fetch("references")

      assert_equal [ "references/kept.py" ], rows.map { |row| row.fetch("path") },
        "a case-insensitive glob must not list what the case-exact dangling check never reads as references/"
    end

    test "a pointer is cleaned of . and .. segments before it is looked up or hinted" do
      bundle = scratch_bundle("unclean")
      FileUtils.mkdir_p(File.join(bundle, "references"))
      FileUtils.mkdir_p(File.join(bundle, "m"))
      FileUtils.mkdir_p(File.join(bundle, "a"))
      File.write(File.join(bundle, "references", "real.py"), "print(1)\n")
      File.write(File.join(bundle, "m", "n.md"),
        "---\ntype: Note\ntitle: Unclean\nsources:\n  - resource: /references/sub/../real.py\n  " \
        "- resource: /references/./real.py\n---\n\nTwo spellings of one file.\n")
      File.write(File.join(bundle, "a", "b.md"),
        "---\ntype: Note\ntitle: Dotted bare\nsources:\n  - resource: ./references/real.py\n---\n\nBare, from a/.\n")

      data = json(okf("references", bundle, "--json"))

      assert_equal [ { "id" => "m/n", "field" => "sources[0].resource" },
                     { "id" => "m/n", "field" => "sources[1].resource" } ],
        data.fetch("references").first.fetch("referenced_by")
      assert_equal [ [ "a/references/real.py", "/references/real.py exists — missing leading slash?" ] ],
        data.fetch("dangling").map { |row| [ row.fetch("resolved"), row.fetch("hint") ] }
    end

    test "the leading-slash hint names only a listed file, never a directory or a spelling that climbs out" do
      bundle = scratch_bundle("hint-only-files")
      name = File.basename(bundle)
      FileUtils.mkdir_p(File.join(bundle, "references", "attesters"))
      File.write(File.join(bundle, "references", "attesters", "a.py"), "print(1)\n")
      cite(bundle, "m/n.md", "references/attesters", "../#{name}/references/attesters/a.py")

      dangling = json(okf("references", bundle, "--json")).fetch("dangling")

      assert_equal [ [ "m/references/attesters", nil ], [ "#{name}/references/attesters/a.py", nil ] ],
        dangling.map { |row| [ row.fetch("resolved"), row.fetch("hint") ] },
        "a directory is no file pointer, and /../ is no spelling to suggest, though the disk opens both"
    end

    test "the text hint names the root spelling without the pointer's fragment" do
      bundle = scratch_bundle("fragmented")
      FileUtils.mkdir_p(File.join(bundle, "references"))
      FileUtils.mkdir_p(File.join(bundle, "a"))
      File.write(File.join(bundle, "references", "x.py"), "print(1)\n")
      File.write(File.join(bundle, "a", "b.md"),
        "---\ntype: Note\ntitle: Fragment\nsources:\n  - resource: references/x.py#L10\n---\n\nA line anchor.\n")

      result = okf("references", bundle)

      assert_includes result.out, "which does not exist — /references/x.py does (missing leading slash?)\n"
    end

    test "a pointer to a file that opens under a hidden path is not dangling" do
      bundle = scratch_bundle("hidden-pointers")
      FileUtils.mkdir_p(File.join(bundle, ".claude", "skills", "x", "references"))
      FileUtils.mkdir_p(File.join(bundle, "c", "references"))
      File.write(File.join(bundle, ".claude", "skills", "x", "references", "guide.md"), "# Guide\n")
      File.write(File.join(bundle, "c", "references", ".hidden.py"), "print(1)\n")
      cite(bundle, "m/n.md", "/.claude/skills/x/references/guide.md", "/c/references/.hidden.py")

      assert_equal [], json(okf("references", bundle, "--json")).fetch("dangling"),
        "the inventory leaves hidden paths out, but the files are there"
    end

    test "a pointer through a directory link above or below references/ is not dangling" do
      bundle = scratch_bundle("linked-around")
      FileUtils.mkdir_p(File.join(bundle, "real", "references"))
      FileUtils.mkdir_p(File.join(bundle, "c"))
      FileUtils.mkdir_p(File.join(bundle, "references", "realsub"))
      File.write(File.join(bundle, "real", "references", "x.py"), "print(1)\n")
      File.write(File.join(bundle, "references", "realsub", "y.py"), "print(1)\n")
      File.symlink(File.join(bundle, "real"), File.join(bundle, "c", "link"))
      File.symlink(File.join(bundle, "references", "realsub"), File.join(bundle, "references", "sub"))
      cite(bundle, "m/n.md", "/c/link/references/x.py", "/references/sub/y.py")

      assert_equal [], json(okf("references", bundle, "--json")).fetch("dangling"),
        "both files open through their links — the glob does not walk them, the disk still has them"
    end

    test "a pointer to a directory that exists is not a missing file" do
      bundle = scratch_bundle("directory-pointer")
      FileUtils.mkdir_p(File.join(bundle, "c", "references", "attesters"))
      File.write(File.join(bundle, "c", "references", "attesters", "a.py"), "print(1)\n")
      cite(bundle, "m/n.md", "/c/references/attesters")

      assert_equal [], json(okf("references", bundle, "--json")).fetch("dangling")
    end

    test "on a case-insensitive filesystem, a pointer that opens under References/ is not dangling" do
      bundle = scratch_bundle("case-pointer")
      FileUtils.mkdir_p(File.join(bundle, "a", "References"))
      File.write(File.join(bundle, "a", "References", "up.py"), "print(1)\n")
      skip "needs a case-insensitive filesystem" unless File.exist?(File.join(bundle, "a", "references", "up.py"))
      cite(bundle, "m/n.md", "/a/references/up.py")

      assert_equal [], json(okf("references", bundle, "--json")).fetch("dangling")
    end

    test "a pointer that leaves the bundle is not a dangling references/ pointer" do
      bundle = scratch_bundle("leaving")
      FileUtils.mkdir_p(File.join(bundle, "a"))
      File.write(File.join(bundle, "a", "b.md"), <<~MD)
        ---
        type: Note
        title: Leaving
        sources:
          - title: Beside the bundle
            resource: ../../references/x.py
          - title: Out through a references/ segment
            resource: references/../../../references/y.py
        ---

        Both sources resolve outside the bundle root.
      MD

      assert_equal [], json(okf("references", bundle, "--json")).fetch("dangling"),
        "§6.2 resolves an escaping path nowhere — it names no references/ of this bundle"
    end

    test "a dangling pointer is reported even when the bundle has no references/ tree at all" do
      result = okf("references", fixture("v0_2-uncurated"))

      assert_equal 0, result.status
      assert_match(/\(0 files\)/, result.out)
      assert_match(%r{both-computation — computation: references/computations/both\.sql}, result.out)
      assert_match(%r{dangling-executor — executor\.resource: /references/skills/missing-runbook\.md}, result.out)
    end

    test "a bundle with no references/ directory and no pointers prints an empty inventory (exit 0)" do
      result = okf("references", fixture("conformant"))

      assert_equal 0, result.status
      assert_match(/References — .*conformant \(0 files\)/, result.out)
      assert_match(/\(none\)/, result.out)
      refute_match(/dangling/, result.out)
    end

    test "--json emits the bundle envelope, the row shape, and the dangling pointers" do
      data = json(okf("references", fixture("references-trap"), "--json"))

      assert_equal fixture("references-trap"), data.fetch("bundle")
      assert_equal 2, data.fetch("count")
      rows = data.fetch("references")
      assert_equal %w[path dir kind referenced_by], rows.first.keys
      assert_equal "references/attesters/revenue.py", rows.first.fetch("path")
      assert_equal "references/attesters", rows.first.fetch("dir")
      assert_equal "file", rows.first.fetch("kind")
      assert_equal [ { "id" => "overview", "field" => "sources[0].resource" } ], rows.first.fetch("referenced_by")
      assert_equal [], rows.last.fetch("referenced_by")

      dangling = data.fetch("dangling")
      assert_equal 2, dangling.size
      assert_equal(
        { "id" => "metrics/report", "field" => "sources[0].resource",
          "raw" => "references/attesters/revenue.py",
          "resolved" => "metrics/references/attesters/revenue.py",
          "hint" => "/references/attesters/revenue.py exists — missing leading slash?" },
        dangling.first
      )
      assert_nil dangling.last.fetch("hint"), "a plain miss carries no hint"
    end

    test "--json marks kinds, sorted by path, and never mistakes a URL for a pointer" do
      data = json(okf("references", fixture("v0_2"), "--json"))
      rows = data.fetch("references")

      assert_equal %w[file file concept], rows.map { |row| row.fetch("kind") }
      assert_equal rows.map { |row| row.fetch("path") }, rows.map { |row| row.fetch("path") }.sort
      assert_equal [], data.fetch("dangling"),
        "the https sources across v0_2 are external, not dangling pointers"
    end

    test "--pretty implies --json and indents it" do
      result = okf("references", fixture("v0_2"), "--pretty")

      assert_equal 3, JSON.parse(result.out).fetch("count")
      assert_match(/^\{\n  "bundle": /, result.out)
      assert_match(/^\{"bundle"/, okf("references", fixture("v0_2"), "--json").out)
    end

    test "--fields keeps only the named properties (and implies --json)" do
      data = json(okf("references", fixture("v0_2"), "--fields", "path,kind"))

      assert_equal %w[path kind], data.fetch("references").first.keys
      assert_equal 3, data.fetch("count") # the envelope is never projected away
    end

    test "--except drops the named properties (and implies --json)" do
      row = json(okf("references", fixture("v0_2"), "--except", "referenced_by")).fetch("references").first

      assert_equal %w[path dir kind], row.keys
    end

    test "an unknown field is a usage error naming the shape (exit 2)" do
      result = okf("references", fixture("v0_2"), "--fields", "bogus")

      assert_equal 2, result.status
      assert_match(/unknown field\(s\): bogus \(available: path, dir, kind, referenced_by\)/, result.err)
    end

    test "--fields and --except are mutually exclusive (exit 2)" do
      result = okf("references", fixture("v0_2"), "--fields", "path", "--except", "kind")

      assert_equal 2, result.status
      assert_match(/--fields and --except are mutually exclusive/, result.err)
    end

    private

    # A Note at +path+ in +bundle+ whose sources are +resources+, in order.
    def cite(bundle, path, *resources)
      FileUtils.mkdir_p(File.join(bundle, File.dirname(path)))
      sources = resources.map { |resource| "  - resource: #{resource}\n" }.join
      File.write(File.join(bundle, path), "---\ntype: Note\ntitle: Citing\nsources:\n#{sources}---\n\nCites.\n")
    end
  end
end
