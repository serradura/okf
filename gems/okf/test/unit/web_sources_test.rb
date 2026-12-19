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
    template = WebSources.build("const s='<%= 1 %>';\n")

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

  private

  def current
    File.binread(WebSources::TARGET)
  end
end
