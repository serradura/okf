# frozen_string_literal: true

require "test_helper"
require "okf"

# OKF.parse_time — the one reading of a frontmatter date as an instant, shared
# by the linter's stale cutoff and the catalog's date ordering. YAML hands over
# a Date, a Time or a String depending on quoting; all three must read, and
# anything else reads as no date rather than raising.
class OKF::ParseTimeTest < OKF::TestCase
  test "a Time passes through" do
    time = Time.utc(2026, 6, 26, 2, 0, 0)

    assert_equal time, OKF.parse_time(time)
  end

  test "an ISO 8601 datetime string reads as that instant" do
    assert_equal Time.utc(2026, 6, 26, 2, 0, 0), OKF.parse_time("2026-06-26T02:00:00Z")
    assert_equal Time.utc(2026, 6, 26, 5, 0, 0), OKF.parse_time("2026-06-26T02:00:00-03:00")
  end

  test "a plain date reads as local midnight by default — the linter's cutoff is local too" do
    with_time_zone("America/Sao_Paulo") do
      assert_equal Time.utc(2026, 8, 12, 3, 0, 0), OKF.parse_time(Date.new(2026, 8, 12))
      assert_equal Time.utc(2026, 8, 12, 3, 0, 0), OKF.parse_time("2026-08-12")
    end
  end

  test "utc: reads a value with no zone as UTC in every zone, and leaves a zoned one alone" do
    [ "America/Sao_Paulo", "Asia/Tokyo", "UTC" ].each do |zone|
      with_time_zone(zone) do
        assert_equal Time.utc(2026, 8, 12), OKF.parse_time(Date.new(2026, 8, 12), utc: true), "Date in #{zone}"
        assert_equal Time.utc(2026, 8, 12), OKF.parse_time("2026-08-12", utc: true), "date string in #{zone}"
        assert_equal Time.utc(2026, 8, 12, 1, 0, 0), OKF.parse_time("2026-08-12T01:00:00Z", utc: true), "datetime in #{zone}"
        assert_equal Time.utc(2026, 8, 12, 10, 0, 0), OKF.parse_time("2026-08-12T10:00:00", utc: true), "zoneless datetime in #{zone}"
      end
    end
  end

  test "nothing readable is nil, never an error" do
    assert_nil OKF.parse_time(nil)
    assert_nil OKF.parse_time("")
    assert_nil OKF.parse_time("garbage")
    assert_nil OKF.parse_time("2026-13-45")
    assert_nil OKF.parse_time(42, utc: true)
  end
end
