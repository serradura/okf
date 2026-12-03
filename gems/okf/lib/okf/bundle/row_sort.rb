# frozen_string_literal: true

module OKF
  class Bundle
    # The one date ordering every listing surface shares — `okf catalog --sort`,
    # the MCP catalog tool's `sort`, the TUI's browse order. It sits beside
    # RowFilter for the reason that module exists: a rule spelled once per shell
    # drifts, and RowFilter's three recorded divergences are the evidence. Pure,
    # over catalog rows (symbol keys), like everything beside it.
    #
    # The rules, each a decision rather than a default:
    #
    #   dates        read through OKF.parse_time(utc: true), so a plain date and a
    #                datetime of the same day rank the same on every machine;
    #   undated      rows with no readable date come last in *both* directions —
    #                first in a desc list they would read as the newest, first in
    #                an asc list they would bury the oldest dated rows;
    #   ties         break by id ascending in both directions, which is why desc is
    #                not a reversed asc (that would reverse the tie-break too).
    #
    # Its errors are OKF::Error in one sentence, so every surface reports the
    # kernel's words: the CLI as a usage error, the MCP shell as a tool error.
    module RowSort
      BY = %w[generated verified].freeze
      ORDERS = %w[asc desc].freeze
      DEFAULT_ORDER = "desc"

      module_function

      # +rows+ ordered by the date +by+ names, newest first unless +order+ is
      # "asc". Neither given hands the rows back as they came; an order with no
      # sort is an error rather than a silent no-op, since it asked for something.
      def sort(rows, by: nil, order: nil)
        check!(by, order)
        return rows.dup if by.nil?

        key = field(by)
        dated, undated = rows.map { |row| [ OKF.parse_time(row[key], utc: true), row ] }.partition(&:first)
        sign = order == "asc" ? 1 : -1
        dated.sort_by { |time, row| [ sign * time.to_r, row[:id].to_s ] }.map(&:last) +
          undated.map(&:last).sort_by { |row| row[:id].to_s }
      end

      # The row key a sort reads — what a surface prints beside each row.
      def field(by)
        :"#{by}_at"
      end

      def check!(by, order)
        raise Error, "order needs sort (one of: #{BY.join(", ")})" if by.nil? && !order.nil?
        raise Error, "unknown sort: #{by} (one of: #{BY.join(", ")})" unless by.nil? || BY.include?(by)
        raise Error, "unknown order: #{order} (one of: #{ORDERS.join(", ")})" unless order.nil? || ORDERS.include?(order)
      end
    end
  end
end
