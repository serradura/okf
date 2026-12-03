# frozen_string_literal: true

require "test_helper"
require "okf/cli"
require "json"

module Integration
  # Browse, ordered by date: `o` cycles the list from reading order through the
  # two dates okf's catalog sorts by, each newest first and then oldest first.
  #
  # The order is okf's (Bundle::RowSort), so these never write one down: each
  # compares against `okf catalog --sort … --json` asked in the same process,
  # which is how the TUI is held to the library rather than to a fixture — and
  # how a date-only `generated:`, which reads as a different instant in every
  # time zone unless both sides agree how to read it, stays out of the answer.
  class OrderTest < OKF::TUI::TestCase
    ESCAPE = OKF::TUI::App::ESCAPE
    DELETE = OKF::TUI::App::DELETE

    CYCLE = [
      "reading order",
      "generated, newest first",
      "generated, oldest first",
      "verified, newest first",
      "verified, oldest first"
    ].freeze

    def concept_ids(app)
      app.list_entries.select { |entry| entry[:kind] == :concept }.map { |entry| entry[:row][:id] }
    end

    def okf_order(name, by, order)
      out = StringIO.new
      status = OKF::CLI.start([ "catalog", fixture(name), "--sort", by, "--order", order, "--json" ],
        out: out, err: StringIO.new)
      assert_equal 0, status, "okf catalog --sort should succeed on the fixture"
      JSON.parse(out.string)["concepts"].map { |row| row["id"] }
    end

    test "o cycles reading order, generated newest and oldest, verified newest and oldest, and back" do
      app = app_for(dirs: "provenance", keys: "2")

      seen = (CYCLE.length + 1).times.map do
        label = app.order_label
        app.handle("o")
        label
      end
      assert_equal CYCLE + [ CYCLE.first ], seen
    end

    test "each order is the one okf catalog --sort answers, undated and tied rows included" do
      %w[provenance conformant].each do |name|
        app = app_for(dirs: name, keys: "2")

        CYCLE.drop(1).each do |label|
          app.handle("o")
          by, order = app.order.values_at(:by, :order)
          assert_equal okf_order(name, by, order), concept_ids(app), "#{name}: #{label}"
        end
      end
    end

    test "an ordered list is flat: the index and log files on top, then the concepts, no headings" do
      app = app_for(dirs: "provenance", keys: "2o")
      kinds = app.list_entries.map { |entry| entry[:kind] }

      refute_includes kinds, :dir, "a heading would cut a date order into folders"
      reserved = kinds.count(:reserved)
      assert_operator reserved, :>, 0
      assert_equal ([ :reserved ] * reserved) + ([ :concept ] * (kinds.length - reserved)), kinds
      assert_includes app.list_entries.first(reserved).map { |entry| entry[:path] }, "records/index.md",
        "a nested index has to stay reachable, or following a link to it lands on the first row"
    end

    test "the cursor stays on the concept it was on when the order changes" do
      app = app_for(dirs: "provenance", keys: "2")
      index = app.list_entries.index { |entry| entry[:kind] == :concept && entry[:row][:id] == "sweep" }
      app.instance_variable_set(:@cursor, index)

      CYCLE.length.times do
        app.handle("o")
        assert_equal "sweep", app.selected_row && app.selected_row[:id], app.order_label
      end
    end

    test "a link into an index still lands on it in an ordered list" do
      app = app_for(dirs: "provenance", keys: "2o")
      app.open_reserved("records/index.md")

      assert_equal "records/index.md", app.selected_browse_entry[:path]
    end

    test "o typed into the filter is filter text, and in the bundles view it orders nothing" do
      typed = app_for(dirs: "provenance", keys: "2/o")
      assert_equal "o", typed.filter
      assert_equal CYCLE.first, typed.order_label

      bundles = app_for(dirs: "provenance", keys: "1o2")
      assert_equal CYCLE.first, bundles.order_label
    end

    # The filter matches tags and titles too (draft-note is tagged records), so
    # what it admits is asked of the unordered list rather than guessed.
    test "a filter narrows an ordered list and keeps its order" do
      admitted = concept_ids(app_for(dirs: "provenance", keys: "2/records"))
      app = app_for(dirs: "provenance", keys: "2o/records")

      assert_operator admitted.length, :>, 1
      assert_equal okf_order("provenance", "generated", "desc") & admitted, concept_ids(app)
    end

    test "the order survives switching views, reloading, and Backspace restores the one a jump left" do
      app = app_for(dirs: "provenance", keys: "2o4" + "2")
      assert_equal CYCLE[1], app.order_label, "switching views"

      app.handle("r")
      assert_equal CYCLE[1], app.order_label, "reload"

      app.open_concept("ledger")
      app.handle(ESCAPE)
      app.handle("o")
      assert_equal CYCLE[2], app.order_label

      app.handle(DELETE)
      assert_equal CYCLE[1], app.order_label, "Backspace goes back to the list as it was left"
    end

    # ── on screen ───────────────────────────────────────────────────────────

    test "an ordered row leads with its date, and a concept without one says so" do
      frame = plain(render(dirs: "provenance", keys: "2ooo", size: [ 120, 30 ]))

      assert_includes frame, "concepts · verified, newest first"
      assert_match(/● 2026-08-12  Ledger/, frame)
      assert_match(/● —\s+Draft/, frame, "an undated row should show a dash where the date goes")
    end

    test "the footer names the order and the key, and pressing it says what changed" do
      reading = plain(render(dirs: "provenance", keys: "2", size: [ 140, 30 ]))
      assert_match(/o\s+reading order/, reading)

      pressed = plain(render(dirs: "provenance", keys: "2o", size: [ 140, 30 ]))
      assert_includes pressed, "order: generated, newest first"
    end

    test "the list title is clipped to the pane rather than breaking the frame" do
      frame = plain(render(dirs: "provenance", keys: "2oooo/records", size: [ 80, 24 ]))

      frame.split("\n").each { |row| assert_operator row.length, :<=, 80 }
      assert_includes frame, "concepts · verified"
    end
  end
end
