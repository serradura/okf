---
type: Constraint
title: Three gates keep the template what web/src builds
description: The suite's drift test is the gate every commit meets, CI's included, with no node; `rake build` refuses a release past it; and an optional pre-commit hook rebuilds and checks the page before a commit exists, failing closed where it cannot.
resource: gems/okf/web/hooks/pre-commit
tags: [build, render, testing, ci]
generated:
  by: human:maintainer
  at: 2026-12-19T12:00:00Z
---

# What each gate sees

The graph page's template is built from `web/src` and its manifest
([the server](../structure/the-server.md)), and a template that is not what
they build is a defect, whether it was edited in place or never rebuilt. Three
gates ask that, each where the others cannot.

* **The drift test**, `test/unit/web_sources_test.rb`, runs in every Ruby leg
  of CI and needs no node. It is the only gate that sees a pull request from a
  fork, one Dependabot opens, and a commit made with `--no-verify`, which is why
  it stays in the suite rather than moving to a job of its own. It cannot
  rebuild, so it compares the template with its stamp, and the stamp with the
  sources.
* **`rake build` depends on `web:verify`**, the same check, so a release cannot
  ship a drifted template even from a machine that skipped the suite.
* **The pre-commit hook**, `web/hooks/pre-commit`, turned on per clone with
  `git config core.hooksPath gems/okf/web/hooks`, acts when a commit touches
  anything under `web/` or the template. It rebuilds the template, runs
  `rake web:test`, and refuses the commit unless the rebuilt template is the
  one staged. It is the one gate that rebuilds, so it catches a drift before
  the commit exists, and the only one that checks each CDN digest against
  `node_modules` ([trust boundary](server-trust-boundary.md)).

# The hook is a complement

It runs only where someone turned it on, and `--no-verify` skips it. So the
drift test keeps its place, and a Dependabot pull request arrives red by
design: the maintainer checks it out, runs `rake web:build`, and the hook
checks the commit that carries the rebuilt template.

Two choices make it strict rather than convenient:

* **It builds the working tree, not the index**, so it first refuses unstaged
  or untracked changes under `web/` or in the template. The template it compares
  would otherwise carry edits the commit does not.
* **It fails closed.** With no `node` on the PATH, or a build or node test that
  fails, it refuses. A hook that passed whenever it could not run would turn
  "unchecked" into "checked and fine".

`core.hooksPath` replaces `.git/hooks` for the clone, so any hook kept there
stops running once this one is on. `test/unit/web_pre_commit_test.rb` runs it
in a scratch repository with stand-ins for node and bundle, so the suite checks
it without either.
