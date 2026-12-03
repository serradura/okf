# frozen_string_literal: true

module OKF
  class CLI
    # Every file with its title, grouped by folder — the view for "what is on disk"
    # rather than "what is modelled".
    #
    # So every path it prints is the file's, read from the bundle — never rebuilt
    # as `#{id}.md`, which an `id:` in the frontmatter sends to a file that does
    # not exist. The rows' `id` and `dir` stay the identity the filters match on.
    class Files < Command
      # The JSON flags --flat and --paths turn down, by the names a user types.
      JSON_FLAGS = %w[--json --pretty --fields --except].freeze

      def self.id
        :files
      end

      def self.group
        :read
      end

      def self.help_rows
        [
          [ "files     <dir|@slug> [--flat|--paths|--json] [...]", "list files with titles, by folder — or flat, or as bare paths" ]
        ]
      end

      def call(argv)
        options = { json: false }
        parser = OptionParser.new do |o|
          o.banner = "Usage: okf files <dir|@slug> [--type T] [--dir D] [--tag T] [--status S] [--trust T] " \
                     "[--sort generated|verified] [--order asc|desc] [--flat | --paths | --json]"
          json_flags(o, options, "emit the file tree as JSON")
          projection_flags(o, options)
          o.on("--flat", "one line per concept, path and title, no groups or header") { options[:flat] = true }
          o.on("--paths", "one path per line, joined to the directory given — for a pipe") { options[:paths] = true }
          filter_flags(o, options, :type, :area, :tag)
          sort_flags(o, options)
          help_flag(o)
        end
        dir = positional_dir(parser, argv) or return 2
        bad_flags = plain_error(options) || sort_error(options)
        return bad_flags if bad_flags

        folder = OKF::Bundle::Folder.load(dir)
        report_skipped(folder)
        entries = with_paths(folder.catalog, folder.bundle.paths_by_id)
        selected = filter_entries(entries, options, dir_scope(folder, options))
        selected = OKF::Bundle::RowSort.sort(selected, by: options[:sort], order: options[:order])
        return print_files_json(dir, selected, options) if options[:json]
        return print_paths(dir, ordered(selected, options)) if options[:paths]
        return print_flat(ordered(selected, options), options) if options[:flat] || options[:sort]

        print_files(dir, selected, entries.size)
        0
      end

      private

      # --flat and --paths print plain text for a reader or a pipe, so they take
      # no JSON flag and not each other. Every JSON flag sets `options[:json]`,
      # which is why the message names the four rather than guessing which one
      # was typed.
      def plain_error(options)
        return usage_error("--flat and --paths are mutually exclusive") if options[:flat] && options[:paths]

        return nil unless (options[:flat] || options[:paths]) && options[:json]

        usage_error("#{options[:paths] ? "--paths" : "--flat"} prints plain text, so it takes none of #{JSON_FLAGS.join(", ")}")
      end

      def with_paths(entries, paths_by_id)
        entries.map { |entry| entry.merge(path: paths_by_id.fetch(entry[:id])) }
      end

      # Unsorted, the flat views read like `ls -R` flattened: by path.
      def ordered(entries, options)
        options[:sort] ? entries : entries.sort_by { |entry| entry[:path] }
      end

      def print_files(dir, entries, total)
        @out.puts "Files — #{bundle_label(dir)} (#{counted(entries.size, total, "file")})"
        entries.group_by { |entry| File.dirname(entry[:path]) }.sort_by(&:first).each do |folder, group|
          width = group.map { |entry| File.basename(entry[:path]).length }.max
          @out.puts
          @out.puts "  #{dir_label(folder, slash: true)}"
          group.each do |entry|
            @out.puts "    #{File.basename(entry[:path]).ljust(width)}  #{entry[:title]}"
          end
        end
      end

      # No header, no groups, no blank lines: one concept per line. Sorted, the
      # date it sorted by leads the line, and `—` stands for none.
      def print_flat(entries, options)
        return 0 if entries.empty?

        width = entries.map { |entry| entry[:path].length }.max
        if options[:sort]
          field = OKF::Bundle::RowSort.field(options[:sort])
          dates = entries.map { |entry| entry[field] || "—" }
          date_width = dates.map(&:length).max
          entries.zip(dates).each { |entry, date| @out.puts "#{date.ljust(date_width)}  #{entry[:path].ljust(width)}  #{entry[:title]}" }
        else
          entries.each { |entry| @out.puts "#{entry[:path].ljust(width)}  #{entry[:title]}" }
        end
        0
      end

      # Joined to the directory as given (or as the @slug resolved), so a path
      # reaches its file from wherever the command ran.
      def print_paths(dir, entries)
        entries.each { |entry| @out.puts File.join(dir, entry[:path]) }
        0
      end

      def print_files_json(dir, entries, options)
        files = entries.map do |entry|
          { "path" => entry[:path], "id" => entry[:id], "dir" => entry[:dir], "type" => entry[:type], "title" => entry[:title],
            "description" => entry[:description] }
        end
        emit_list_json(dir, "files", files, options)
      end
    end

    register(Files)
  end
end
