# frozen_string_literal: true

require "test_helper"
require_relative "../../web/build"

# The graph page's template is *built*: lib/okf/render/graph/template.html.erb is
# the parts under web/src joined in WebSources::PARTS order, plus one ERB comment
# that says so. These two tests are what keep that true. A template edited in
# place fails the first, which is the point — the edit belongs in the part it
# came from — and a part added to web/src but not to PARTS fails the second,
# instead of silently going missing from the page.
class OKF::WebSourcesTest < OKF::TestCase
  test "template.html.erb is exactly what web/src builds — edit the part, then run `rake web:build`" do
    built = WebSources.build
    current = File.binread(WebSources::TARGET)

    assert built == current,
      "template.html.erb differs from what web/src builds, first at line #{WebSources.first_difference(built, current)}. " \
      "Edit the part under web/src and run `bundle exec rake web:build`; never edit the template itself."
  end

  test "PARTS names every file under web/src, and only those" do
    assert_equal WebSources.files, WebSources::PARTS.sort
  end

  # A JS part is inlined inside <script> and a CSS part inside <style>, and the
  # HTML parser ends either element at the first matching end tag, wherever it
  # sits: in a string, in a comment, anywhere. One part saying "</script>" in a
  # comment cut the page's script in two, and every check that reads a part on
  # its own — a JS parser included — passes it.
  test "no part closes the element it is inlined into — not even in a comment" do
    closers = { "js/" => "</script", "css/" => "</style" }
    closing = WebSources::PARTS.select do |part|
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
    tagged = WebSources::PARTS.grep(%r{\Ajs/}).select do |part|
      File.read(File.join(WebSources::ROOT, part), encoding: "UTF-8").include?("<%")
    end
    assert_empty tagged
  end
end
