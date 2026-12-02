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
end
