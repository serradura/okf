# frozen_string_literal: true

module OKF
  class CLI
    # Every concept with its metadata, grouped by top-level dir. The widest of the
    # read views, and the one the others narrow down from.
    class Catalog < Command
      def self.id
        :catalog
      end

      def self.group
        :read
      end

      def self.help_rows
        [
          [ "catalog   <dir|@slug> [--json] [--sort] [filters]", "list concepts with metadata, by top-level dir or by date" ]
        ]
      end

      def call(argv)
        options = { json: false }
        parser = OptionParser.new do |o|
          o.banner = "Usage: okf catalog <dir|@slug> [--type T] [--dir D] [--tag T] [--status S] [--trust T] " \
                     "[--sort generated|verified] [--order asc|desc] [--json]"
          json_flags(o, options, "emit the catalog as JSON")
          projection_flags(o, options)
          filter_flags(o, options, :type, :area, :tag)
          sort_flags(o, options)
          help_flag(o)
        end
        dir = positional_dir(parser, argv) or return 2
        bad_sort = sort_error(options)
        return bad_sort if bad_sort

        folder = OKF::Bundle::Folder.load(dir)
        report_skipped(folder)
        entries = folder.catalog
        selected = filter_entries(entries, options, dir_scope(folder, options))
        selected = OKF::Bundle::RowSort.sort(selected, by: options[:sort], order: options[:order])
        return print_catalog_json(dir, selected, options) if options[:json]

        if options[:sort]
          print_sorted_catalog(dir, selected, entries.size, options)
        else
          print_catalog(dir, selected, entries.size)
        end
        0
      end

      private

      def print_catalog(dir, entries, total)
        @out.puts "Catalog — #{bundle_label(dir)} (#{counted(entries.size, total, "concept")})"
        entries.group_by { |entry| entry[:top_dir] }.sort_by(&:first).each do |top_dir, group|
          @out.puts
          @out.puts "  #{top_dir == "(root)" ? "(root)" : "#{top_dir}/"} (#{group.size})"
          group.each do |entry|
            @out.puts "    #{entry[:title]}  ·  #{meta(entry)}"
            @out.puts "      #{truncate(entry[:description], 92)}" unless entry[:description].empty?
          end
        end
      end

      # Ordered by date, the catalog is one list: grouping by top-level dir would
      # cut a bundle-wide order into one order per group. The date it sorted by
      # leads each line, the id stands in for the group heading it lost, and an
      # undated row shows a dash rather than a gap that reads as a misalignment.
      def print_sorted_catalog(dir, entries, total, options)
        order = options[:order] || OKF::Bundle::RowSort::DEFAULT_ORDER
        @out.puts "Catalog — #{bundle_label(dir)} (#{counted(entries.size, total, "concept")}) · " \
                  "#{options[:sort]}, #{order == "asc" ? "oldest" : "newest"} first"
        return if entries.empty?

        field = OKF::Bundle::RowSort.field(options[:sort])
        dates = entries.map { |entry| entry[field] || "—" }
        width = dates.map(&:length).max
        @out.puts
        entries.zip(dates).each do |entry, date|
          @out.puts "  #{date.ljust(width)}  #{entry[:id]}  ·  #{entry[:title]}  ·  #{meta(entry)}"
          @out.puts "      #{truncate(entry[:description], 92)}" unless entry[:description].empty?
        end
      end

      def meta(entry)
        links = entry[:links_out] + entry[:links_in]
        [ entry[:type], (links.positive? ? "↳#{links}" : nil), entry[:status] ].compact.join("  ·  ")
      end

      def print_catalog_json(dir, entries, options)
        emit_list_json(dir, "concepts", entries.map { |entry| stringify(entry) }, options)
      end
    end

    register(Catalog)
  end
end
