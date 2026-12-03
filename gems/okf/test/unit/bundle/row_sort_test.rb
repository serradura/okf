# frozen_string_literal: true

require "test_helper"
require "okf"

# OKF::Bundle::RowSort — the one date ordering the CLI, the MCP catalog tool and
# the TUI share, over in-memory catalog rows.
class OKF::Bundle::RowSortTest < OKF::TestCase
  def row(id, generated_at: nil, verified_at: nil)
    { id: id, generated_at: generated_at, verified_at: verified_at }
  end

  def ids(rows)
    rows.map { |entry| entry[:id] }
  end

  ROWS = [
    { id: "b/middle", generated_at: "2026-06-02T10:00:00Z", verified_at: nil },
    { id: "a/oldest", generated_at: "2026-01-09", verified_at: "2026-06-26T02:00:00Z" },
    { id: "c/newest", generated_at: "2026-06-04T14:20:00Z", verified_at: "2026-06-27T11:00:00Z" }
  ].freeze

  test "desc puts the newest first, and is the default order" do
    assert_equal %w[c/newest b/middle a/oldest], ids(OKF::Bundle::RowSort.sort(ROWS, by: "generated", order: "desc"))
    assert_equal %w[c/newest b/middle a/oldest], ids(OKF::Bundle::RowSort.sort(ROWS, by: "generated"))
  end

  test "asc puts the oldest first" do
    assert_equal %w[a/oldest b/middle c/newest], ids(OKF::Bundle::RowSort.sort(ROWS, by: "generated", order: "asc"))
  end

  test "verified sorts by verified_at" do
    assert_equal %w[c/newest a/oldest b/middle], ids(OKF::Bundle::RowSort.sort(ROWS, by: "verified", order: "desc"))
    assert_equal %w[a/oldest c/newest b/middle], ids(OKF::Bundle::RowSort.sort(ROWS, by: "verified", order: "asc"))
  end

  # An undated row has nothing to rank by. At the front of a desc list it would
  # read as the newest; at the front of an asc list it would hide the oldest
  # dated rows behind every concept nobody dated. So: last, both ways.
  test "rows with no readable date come last in both directions, by id" do
    rows = [ row("z/none"), row("y/blank", generated_at: "  "), row("x/garbage", generated_at: "garbage"),
             row("m/dated", generated_at: "2026-03-01") ]

    assert_equal %w[m/dated x/garbage y/blank z/none], ids(OKF::Bundle::RowSort.sort(rows, by: "generated", order: "desc"))
    assert_equal %w[m/dated x/garbage y/blank z/none], ids(OKF::Bundle::RowSort.sort(rows, by: "generated", order: "asc"))
  end

  # Reversing an ascending sort would reverse the tie-break with it, and the
  # same two concepts would swap places between `asc` and `desc`.
  test "equal dates break by id ascending in both directions" do
    rows = [ row("b/two", generated_at: "2026-06-04T14:20:00Z"), row("a/one", generated_at: "2026-06-04T14:20:00Z") ]

    assert_equal %w[a/one b/two], ids(OKF::Bundle::RowSort.sort(rows, by: "generated", order: "desc"))
    assert_equal %w[a/one b/two], ids(OKF::Bundle::RowSort.sort(rows, by: "generated", order: "asc"))
  end

  # Read as local midnight, the plain date would be 03:00Z in São Paulo — after
  # the 01:00Z datetime — and the previous day in Tokyo: two orders for one bundle.
  test "a plain date ranks as UTC midnight against a datetime of the same day, in every zone" do
    rows = [ row("a/date", generated_at: Date.new(2026, 8, 10)), row("b/datetime", generated_at: "2026-08-10T01:00:00Z") ]

    [ "America/Sao_Paulo", "Asia/Tokyo", "UTC" ].each do |zone|
      with_time_zone(zone) do
        assert_equal %w[b/datetime a/date], ids(OKF::Bundle::RowSort.sort(rows, by: "generated", order: "desc")), "in #{zone}"
      end
    end
  end

  test "no sort and no order hands the rows back in the order they came" do
    assert_equal ids(ROWS), ids(OKF::Bundle::RowSort.sort(ROWS, by: nil, order: nil))
  end

  test "the input is left alone" do
    rows = ROWS.dup
    OKF::Bundle::RowSort.sort(rows, by: "generated", order: "asc")

    assert_equal ids(ROWS), ids(rows)
  end

  test "an order with no sort, or a value outside the lists, is an error in one sentence" do
    error = assert_raises(OKF::Error) { OKF::Bundle::RowSort.sort(ROWS, by: nil, order: "asc") }
    assert_equal "order needs sort (one of: generated, verified)", error.message

    error = assert_raises(OKF::Error) { OKF::Bundle::RowSort.sort(ROWS, by: "updated") }
    assert_equal "unknown sort: updated (one of: generated, verified)", error.message

    error = assert_raises(OKF::Error) { OKF::Bundle::RowSort.sort(ROWS, by: "generated", order: "newest") }
    assert_equal "unknown order: newest (one of: asc, desc)", error.message
  end

  test "field names the row key a sort reads, for a surface that prints the date beside the row" do
    assert_equal :generated_at, OKF::Bundle::RowSort.field("generated")
    assert_equal :verified_at, OKF::Bundle::RowSort.field("verified")
  end
end
