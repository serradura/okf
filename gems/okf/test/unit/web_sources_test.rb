# frozen_string_literal: true

require "test_helper"
require_relative "../../web/build"

# The graph page's template is *built* (web/build.rb): the html and css parts
# under web/src around a script Vite bundles from web/src/js, plus one ERB
# comment stamping what the script was built from. None of these tests needs
# node. The first is the one that guards the repository: a template edited in
# place, or a part edited without a rebuild, fails it. The ones after it pin
# that each way of drifting is named rather than passed.
class OKF::WebSourcesTest < OKF::TestCase
  test "template.html.erb is what web/src builds — edit the part, then run `rake web:build`" do
    problems = WebSources.problems
    assert_empty problems, problems.join("\n")
  end

  test "the shell lists every html and css part, and only those" do
    assert_equal WebSources.shell_files, (WebSources::BEFORE_SCRIPT + WebSources::AFTER_SCRIPT).sort
  end

  test "markup edited in the template itself is caught, at the line it differs" do
    template = current.sub(%(<header id="topbar">), %(<header id="topbar" data-edited>))
    assert_match(/markup or styles .* line \d+/, WebSources.problems(template).join)
  end

  test "a script edited in the template itself is caught by the script's own stamp" do
    template = current.sub("const BOOT=", "const BOOT =")
    assert_match(/script .* edited in place/, WebSources.problems(template).join)
  end

  test "a source changed since the last build is caught by the sources stamp" do
    assert_match(/changed since/, WebSources.problems(current, sources: "0" * 64).join)
  end

  test "a template with no build stamp is caught" do
    template = current.sub(/<%# Built from.*?%>/m, "")
    assert_match(/no build stamp/, WebSources.problems(template).join)
  end

  # The template is ERB, so a script that says `<%` would open a tag. It is
  # written `<%%`, ERB's literal, and renders as the `<%` the source wrote.
  test "a script that says <% reaches the page as written, not as an ERB tag" do
    template = WebSources.build("const s='<%= 1 %>';\n", cdn: STAND_IN).first

    assert_includes template, "const s='<%%= 1 %>';"
    assert_includes ERB.new(template.sub(/<%# Built from.*?%>/m, "")).src, "const s='<%= 1 %>';"
  end

  test "a built script that would close its own element is refused" do
    error = assert_raises(RuntimeError) { WebSources.build("const s='</SCRIPT>';\n") }
    assert_match(/closing script tag/, error.message)
  end

  # A JS part is inlined inside <script> and a CSS part inside <style>, and the
  # HTML parser ends either element at the first matching end tag, wherever it
  # sits: in a string, in a comment, anywhere. One part saying "</script>" in a
  # comment cut the page's script in two, and every check that reads a part on
  # its own — a JS parser included — passes it.
  test "no part closes the element it is inlined into — not even in a comment" do
    closers = { "js/" => "</script", "css/" => "</style" }
    closing = WebSources.files.select do |part|
      closer = closers.find { |prefix, _| part.start_with?(prefix) }
      closer && File.read(File.join(WebSources::ROOT, part), encoding: "UTF-8").downcase.include?(closer[1])
    end
    assert_empty closing
  end

  # Server-side values reach the script through one JSON element
  # (OKF::Render::Graph#boot_json), so every JS part is plain JavaScript that a
  # parser or a bundler can read on its own. ERB stays in the html parts, where
  # the markup needs it.
  test "no JS part carries an ERB tag — server values reach the script through the boot JSON" do
    tagged = WebSources.files.grep(%r{\Ajs/}).select do |part|
      File.read(File.join(WebSources::ROOT, part), encoding: "UTF-8").include?("<%")
    end
    assert_empty tagged
  end

  CDN = WebSources::CDN

  # Stands in for node_modules: every package at 1.0.0, its digest the path.
  STAND_IN = lambda do |path|
    name, file = path.match(%r{\A((?:@[^/]+/)?[^/]+)/(.+)\z}).captures
    [ "#{CDN::URL}#{name}@1.0.0/#{file}", "sha384-#{path}" ]
  end

  # A part names a CDN script by package and file, with a placeholder where the
  # digest goes, in the shape the output takes. The build writes the pinned URL
  # and the digest in their place, and both shapes the page uses keep their own.
  test "a CDN marker pair becomes the pinned URL and its digest, in a script and in a script tag" do
    js = CDN.fill("loadScript('okf-cdn:a/a.js','okf-sri');[[\"okf-cdn:b/b.js\", \"okf-sri\"]]", CDN.lookup(STAND_IN))
    html = CDN.fill(%(<script src="okf-cdn:@s/c/c.js" integrity="okf-sri" crossorigin="anonymous">), CDN.lookup(STAND_IN))

    assert_equal "loadScript('#{CDN::URL}a@1.0.0/a.js','sha384-a/a.js');[[\"#{CDN::URL}b@1.0.0/b.js\", \"sha384-b/b.js\"]]", js
    assert_equal %(<script src="#{CDN::URL}@s/c@1.0.0/c.js" integrity="sha384-@s/c/c.js" crossorigin="anonymous">), html
  end

  # Half a pair would ship a URL with no digest, or a digest placeholder with no
  # URL; neither is left for the browser to find.
  test "a CDN marker without its pair is refused" do
    [ "loadScript('okf-cdn:a/a.js')", "s.src='okf-cdn:a/a.js';s.integrity='okf-sri'", %(<script integrity="okf-sri">) ].each do |part|
      error = assert_raises(RuntimeError) { CDN.fill(part, CDN.lookup(STAND_IN)) }
      assert_match(/without its pair/, error.message)
    end
  end

  test "a CDN script is the installed package's own file, at its pin, by digest" do
    with_modules("x" => "1.0.0") do |modules|
      url, integrity = CDN.script("x/dist/x.js", manifest: manifest("x" => "1.0.0"), modules: modules)

      assert_equal "#{CDN::URL}x@1.0.0/dist/x.js", url
      assert_equal "sha384-9VVp3nSBsVrUZPURMWWvI6lp0roipOf+uLoLv1BcCRB0lVJYur8Idsf23rCW5d1N", integrity
    end
  end

  test "a CDN script the manifest does not pin exactly, or node_modules does not hold, is refused" do
    with_modules("x" => "1.0.0") do |modules|
      {
        [ "x/dist/x.js", { "y" => "1.0.0" } ] => /do not pin/,
        [ "x/dist/x.js", { "x" => "^1.0.0" } ] => /one exact version/,
        [ "x/dist/x.js", { "x" => "1.0.1" } ] => /node_modules has x@1.0.0/,
        [ "x/dist/x.min.js", { "x" => "1.0.0" } ] => /publishes no dist\/x\.min\.js/,
        [ "x/../x/dist/x.js", { "x" => "1.0.0" } ] => /not <package>\/<file>/
      }.each do |(path, pins), message|
        error = assert_raises(RuntimeError) { CDN.script(path, manifest: manifest(pins), modules: modules) }
        assert_match message, error.message
      end
    end
  end

  # The shell is rebuilt without node, so the digests in its <script> tags come
  # from web/markup-scripts.json, which the build writes beside the template.
  # Nothing the template says stands in for it: a digest changed everywhere the
  # template states it, or one the file no longer holds, leaves the two
  # disagreeing.
  test "a CDN digest changed everywhere in the template, or missing from web/markup-scripts.json, is caught" do
    digest = current[/<script src="https:[^"]+" integrity="(sha384-[^"]+)"/, 1]
    edited = current.gsub(digest, "sha384-#{"A" * 64}")
    dropped = JSON.generate(JSON.parse(File.read(CDN::MARKUP)).reject { |_path, (_url, integrity)| integrity == digest })

    assert_match(/markup or styles .* line \d+/, WebSources.problems(edited).join)
    assert_match(/markup or styles .* line \d+/, WebSources.problems(current, markup: dropped).join)
  end

  # What the build writes beside the template is what the check reads.
  test "a template and web/markup-scripts.json built together pass the check, and not apart" do
    template, markup = WebSources.build("const s=1;\n", cdn: STAND_IN)

    assert_empty WebSources.problems(template, markup: markup)
    refute_empty WebSources.problems(template, markup: "{}")
  end

  private

  def current
    File.binread(WebSources::TARGET)
  end

  def manifest(pins)
    JSON.generate("dependencies" => pins)
  end

  def with_modules(installed)
    Dir.mktmpdir("okf-web-modules") do |modules|
      installed.each do |name, version|
        FileUtils.mkdir_p(File.join(modules, name, "dist"))
        File.write(File.join(modules, name, "package.json"), JSON.generate("version" => version))
        File.write(File.join(modules, name, "dist", "#{name}.js"), "window.x=1;\n")
      end
      yield modules
    end
  end
end
