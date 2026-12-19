# frozen_string_literal: true

require "open3"

require_relative "../cli_integration_case"

# The branch added body-scanning regexes — FOOTNOTE, the Citations URL items,
# the label-capturing INLINE_LINK and the footnote-aware DEFINITION — and the
# em-dash-raises-on-first-regex class has already bitten this ecosystem: under
# a stripped locale Ruby's default_external is US-ASCII, and a regex meeting a
# UTF-8 string read in the wrong encoding raises on first contact. In-process
# runs inherit the suite's own sane locale, so this file is the one place the
# CLI runs as a real subprocess with LANG/LC_ALL/LC_CTYPE unset.
module ByDir
  # Bundles named by path — the plain form every verb accepts.
  class CLILocaleTest < CLIIntegrationCase
    test "non-ASCII source titles and footnote labels survive a stripped locale" do
      dir = fixture("unicode-sources")

      lint = bare_locale("lint", dir, "--json")
      assert_equal 0, lint[:status], "lint raised or failed under US-ASCII default_external: #{lint[:err]}"
      report = JSON.parse(lint[:out])
      refute(report["findings"].any? { |f| f["check"] == "unattributed_claim" },
        "the non-ASCII footnote label must join its non-ASCII sources[].id")

      search = bare_locale("search", dir, "receita", "--json")
      assert_equal 0, search[:status], search[:err]
      assert_equal [ "metricas" ], JSON.parse(search[:out])["matches"].map { |row| row["id"] }

      validate = bare_locale("validate", dir)
      assert_equal 0, validate[:status], validate[:err]
    end

    # Without a locale Ruby hands every non-ASCII ARGV item over as BINARY. A
    # term compiled from one raised against UTF-8 text, and a filter compared
    # with one matched nothing — so the user's own accented word, not the
    # bundle's, has to survive the stripped locale too.
    test "accented arguments search and filter under a stripped locale" do
      dir = fixture("unicode-sources")

      [ [ "Métricas" ], [ "-e", "M.tricas — rec" ] ].each do |query|
        search = bare_locale("search", dir, *query, "--json")
        assert_equal 0, search[:status], search[:err]
        assert_equal [ "metricas" ], JSON.parse(search[:out])["matches"].map { |row| row["id"] }
      end

      [ [ "--type", "Métrica" ], [ "--tag", "métrica-de-receita" ] ].each do |filter|
        catalog = bare_locale("catalog", dir, *filter, "--json")
        assert_equal 0, catalog[:status], catalog[:err]
        assert_equal [ "metricas" ], JSON.parse(catalog[:out])["concepts"].map { |row| row["id"] }, filter.inspect
      end
    end

    test "a term that is not UTF-8 is a usage error, not a crash" do
      search = bare_locale("search", fixture("unicode-sources"), "M\xE9tricas".b)

      assert_equal 2, search[:status]
      assert_match(/not valid UTF-8/, search[:err])
      refute_match(/CompatibilityError|from .*\.rb:/, search[:err])
    end

    # The bundle's own path is an argument too: an accented folder arrived as
    # BINARY and met the UTF-8 paths read back from disk.
    test "a bundle in an accented folder reads under a stripped locale" do
      dir = File.join(@out_dir, "métricas-ção")
      FileUtils.cp_r(fixture("unicode-sources"), dir)

      lint = bare_locale("lint", dir)
      assert_equal 0, lint[:status], lint[:err]

      search = bare_locale("search", dir, "receita", "--json")
      assert_equal 0, search[:status], search[:err]
      assert_equal [ "metricas" ], JSON.parse(search[:out])["matches"].map { |row| row["id"] }
    end

    # Under a UTF-8 locale a Latin-1 byte arrives labeled UTF-8, only invalid,
    # and OptionParser raised on it before any verb ran.
    test "an argument that is not UTF-8 is a usage error under a UTF-8 locale too" do
      search = bare_locale("search", fixture("unicode-sources"), "M\xE9tricas".b, locale: "en_US.UTF-8")
      assert_equal 2, search[:status]
      assert_match(/not valid UTF-8/, search[:err])

      lint = bare_locale("lint", "M\xE9tricas".b, locale: "en_US.UTF-8")
      assert_equal 2, lint[:status]
      refute_includes lint[:err].b, "ArgumentError"
    end

    # The ref is relabeled UTF-8 at the door, but the registry path comes from
    # $OKF_HOME, which a stripped locale hands over as BINARY too — and the
    # "not registered" message joins the two.
    test "an unknown accented ref under an accented OKF_HOME is reported, not raised" do
      home = File.join(@out_dir, "hóme")
      search = bare_locale("search", "@ação", "receita", env: { "OKF_HOME" => home, "OKF_NO_DISCOVERY" => "1" })

      assert_equal 2, search[:status], search[:err]
      assert_includes search[:err], "not a registered bundle: @ação in #{home}/registry.json"
    end

    # A ref that is not UTF-8 stays BINARY past the door, while the accented
    # registry path is UTF-8 — joining them in a message raised.
    test "a ref that is not UTF-8 is a usage error under an accented OKF_HOME" do
      env = { "OKF_HOME" => File.join(@out_dir, "hóme"), "OKF_NO_DISCOVERY" => "1" }

      [ [ "search", "@\xE9".b, "receita" ], [ "lint", "@\xE9".b ] ].each do |argv|
        run = bare_locale(*argv, env: env)
        assert_equal 2, run[:status], run[:err]
        assert_match(/not valid UTF-8/, run[:err])
      end
    end

    private

    def bare_locale(*argv, locale: nil, env: {})
      gem_root = File.expand_path("../../../..", __dir__)
      env = env.merge("LANG" => locale, "LC_ALL" => nil, "LC_CTYPE" => nil)
      out, err, status = Open3.capture3(env, RbConfig.ruby, "-I", File.join(gem_root, "lib"),
        File.join(gem_root, "exe", "okf"), *argv)
      # Captured output carries the *runner's* default_external — US-ASCII when
      # the suite itself runs without a locale — while the CLI writes UTF-8.
      { out: out.force_encoding(Encoding::UTF_8), err: err.force_encoding(Encoding::UTF_8), status: status.exitstatus }
    end
  end
end
