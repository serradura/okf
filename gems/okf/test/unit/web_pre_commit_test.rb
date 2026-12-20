# frozen_string_literal: true

require "test_helper"
require "open3"

# web/hooks/pre-commit, the hook a clone turns on with
# `git config core.hooksPath gems/okf/web/hooks`. When a commit touches what the
# page's template is built from, or the template itself, it rebuilds the
# template and runs the page's node tests, and it refuses a commit it cannot
# check. These run it in a scratch repository whose PATH holds git and nothing
# else, with stand-ins for node and bundle where a case needs them, so they need
# neither, and no setting from the machine's own git config reaches them.
class OKF::WebPreCommitTest < OKF::TestCase
  HOOK = File.expand_path("../../web/hooks/pre-commit", __dir__)
  GIT = ENV.fetch("PATH").split(File::PATH_SEPARATOR).map { |dir| File.join(dir, "git") }.find { |path| File.executable?(path) }
  TEMPLATE = "gems/okf/lib/okf/render/graph/template.html.erb"
  PART = "gems/okf/web/src/js/a.js"
  SCRIPTS = "gems/okf/web/markup-scripts.json"

  setup do
    @repo = Dir.mktmpdir("okf-pre-commit")
    @bin = Dir.mktmpdir("okf-pre-commit-bin")
    File.symlink(GIT, File.join(@bin, "git"))
    git("init", "-q")
    { PART => "a\n", TEMPLATE => "built\n", SCRIPTS => "{}\n", "README" => "r\n" }.each { |path, text| put(path, text) }
    FileUtils.mkdir_p(File.join(@repo, "gems/okf/web/hooks"))
    FileUtils.cp(HOOK, File.join(@repo, "gems/okf/web/hooks"), preserve: true)
    git("add", "-A")
    git("commit", "-q", "-m", "init")
  end

  teardown do
    FileUtils.rm_rf([ @repo, @bin ])
  end

  test "a commit that touches neither the page's sources nor its template passes without building" do
    stage("README", "changed\n")
    assert_hook(true)
  end

  test "a commit that touches the page's sources is refused when node is not on PATH" do
    stage(PART, "b\n")
    assert_hook(false, /node is not on PATH/)
  end

  test "a commit that touches only the template is checked too, so a hand edit cannot pass unbuilt" do
    stage(TEMPLATE, "edited by hand\n")
    assert_hook(false, /node is not on PATH/)
  end

  test "unstaged or untracked changes under web/ are refused, because the hook builds the working tree" do
    stage(PART, "b\n")
    put(PART, "c\n")
    assert_hook(false, /unstaged changes/)

    git("add", PART)
    put("gems/okf/web/src/js/new.js", "n\n")
    assert_hook(false, /untracked files/)
  end

  # The build digests every file under web/src but a dotfile, ignored or not,
  # and CI's checkout has none of the ignored ones: an editor's backup there
  # would pass here and fail the drift test in CI.
  test "a file git ignores under web/src is refused, and a dotfile there is not" do
    put(".git/info/exclude", "*~\n.DS_Store\n")
    stage(PART, "b\n")
    put("gems/okf/web/src/js/a.js~", "a\n")
    assert_hook(false, /ignored files/)

    FileUtils.rm(File.join(@repo, "gems/okf/web/src/js/a.js~"))
    put("gems/okf/web/src/js/.DS_Store", "x")
    assert_hook(false, /node is not on PATH/)
  end

  test "a build or node test that fails refuses the commit" do
    stand_in("node", "exit 0")
    stand_in("bundle", "exit 1")
    stage(PART, "b\n")
    assert_hook(false, /web:build or web:test failed/)
  end

  test "a rebuilt template that is not the one staged refuses the commit, and one that is passes" do
    stand_in("node", "exit 0")
    stand_in("bundle", %(printf 'rebuilt\\n' > lib/okf/render/graph/template.html.erb))
    stage(PART, "b\n")
    assert_hook(false, /git add #{Regexp.escape(TEMPLATE)}/)

    git("add", TEMPLATE)
    assert_hook(true)
  end

  # The build writes the markup's CDN scripts beside the template, and the
  # suite compares the two, so one staged without the other fails in CI.
  test "a rebuilt web/markup-scripts.json that is not the one staged refuses the commit, and one that is passes" do
    stand_in("node", "exit 0")
    stand_in("bundle", %(printf '{"a": 1}\\n' > web/markup-scripts.json))
    stage(PART, "b\n")
    assert_hook(false, /git add #{Regexp.escape(SCRIPTS)}/)

    git("add", SCRIPTS)
    assert_hook(true)
  end

  # The activation gems/okf/AGENTS.md documents: git itself finds the hook there.
  test "git runs it from core.hooksPath, and a refused commit stays out of history" do
    stage(PART, "b\n")
    output, status = Open3.capture2e(env, "git", "-c", "core.hooksPath=gems/okf/web/hooks", "commit", "-q", "-m", "x", chdir: @repo)

    refute status.success?, output
    assert_match(/node is not on PATH/, output)
    assert_equal "init", git("log", "-1", "--format=%s").strip
  end

  private

  def assert_hook(passes, message = nil)
    output, status = Open3.capture2e(env, File.join(@repo, "gems/okf/web/hooks/pre-commit"), chdir: @repo)
    assert_equal passes, status.success?, output
    assert_match message, output if message
  end

  # Nothing but @bin on PATH, and no git configuration but the repository's.
  def env
    { "PATH" => @bin, "HOME" => @bin, "XDG_CONFIG_HOME" => nil, "GIT_CONFIG_NOSYSTEM" => "1",
      "GIT_DIR" => nil, "GIT_WORK_TREE" => nil, "GIT_INDEX_FILE" => nil,
      "GIT_AUTHOR_NAME" => "t", "GIT_AUTHOR_EMAIL" => "t@example.com",
      "GIT_COMMITTER_NAME" => "t", "GIT_COMMITTER_EMAIL" => "t@example.com" }
  end

  def git(*args)
    output, status = Open3.capture2e(env, "git", *args, chdir: @repo)
    raise "git #{args.join(" ")}: #{output}" unless status.success?

    output
  end

  def put(path, text)
    FileUtils.mkdir_p(File.dirname(File.join(@repo, path)))
    File.write(File.join(@repo, path), text)
  end

  def stage(path, text)
    put(path, text)
    git("add", path)
  end

  def stand_in(name, body)
    path = File.join(@bin, name)
    File.write(path, "#!/bin/sh\n#{body}\n")
    File.chmod(0o755, path)
  end
end
