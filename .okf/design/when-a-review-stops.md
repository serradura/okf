---
type: Constraint
title: When a review stops
description: An automated review always finds something, so the review-and-fix loop ends by rule — only a regression the branch itself introduced blocks, a failure class seen twice gets a root-cause fix instead of another patch, and a round with no such regression ends it.
tags: [review, governance, process, testing]
generated:
  by: human:maintainer
  at: 2026-12-01T12:00:00Z
sources:
  - title: Google — The Standard of Code Review
    resource: https://google.github.io/eng-practices/review/reviewer/standard.html
  - title: When Do Changes Induce Fixes? (Śliwerski, Zimmermann, Zeller — MSR 2005)
    resource: https://www.st.cs.uni-saarland.de/papers/msr2005/msr2005.pdf
---

# Why a rule and not judgement

A model reviewer rarely answers "nothing found". Every pass over a diff returns
findings, and the fix written to answer them is itself a change that can induce
the next fix — fix-inducing changes are a measured class of defect, not a
theory. Left to judgement, the loop ends when someone tires of it, which is
either a round too early or several too late. The bar is the one Google's
review standard sets: a change is done when it clearly improves the code, not
when it is perfect.

# Classify before fixing

Every finding gets one label before anything is applied:

| label | what it is | what it earns |
| --- | --- | --- |
| **R** | a regression this branch's own commits introduced | a fix, with a red test first — it blocks |
| **W** | a pre-existing defect the branch widened | a fix only when cheap and in scope |
| **P** | a pre-existing defect the branch left as it was | a board line, not a fix here |
| **N** | a nit or a convention call | optional |

Only R blocks. The reviewer's own severity does not decide: it rates a widened
pre-existing defect "important" relative to the branch, and that is W, not R.

# The loop signal

Two signs mean the fixes are patching symptoms:

- a regression caused by the previous round's fix, in two consecutive rounds;
- the same failure class — one mechanism, different inputs — reported twice.

Either one ends case-by-case patching. Name the class, find the assumption that
produces it, and replace that assumption with one structural fix. A structural
fix that deletes code is evidence it was the right one.

# The stop rule

- **A round with no R finding ends the loop.** What remains is W, P and N,
  triaged by the table above.
- **Three rounds after the first fix without converging go back to the
  maintainer**, with the trend — round, R and W counts, how many were caused by
  the previous fix — rather than into a fourth.
- **Measure before another round.** Compare code lines added with comment lines
  added (`git diff main`, blank and comment lines excluded). Comments outgrowing
  code, or net code growing every round while R does not fall, call for a
  simplification pass first.
- **A fix outside the request that started the branch is scope expansion**:
  name it and ask before applying it.
- **A fix for a W or N finding that causes an R is reverted, not patched.** The
  W or N goes back to being a recorded limitation. When that round found no
  other R, the revert ends the loop: what remains is code the round already
  reviewed.

# The case that taught it

The `references/`-at-any-depth change in `@okf` (December 2026) ran six review
rounds. In the first four, important findings went 3, 1, 2, 3, and every round
carried a regression the previous round's fix had caused. The class — reading
the glob's manifest as proof that a file is absent — surfaced only in the
fourth, and the structural fix (ask the disk) removed code the earlier patches
had added. Across those rounds about 77 comment lines were added against a net
of about 20 lines of code, and a simplification pass cut the net comment growth
to 13 lines against 16 of code.

The last two rounds went back to the maintainer under the three-round rule.
Round five found one R — the disk check followed a link the listing refused —
and the fix gave the inventory a single containment predicate. Round six found
two more, both from routing a nit's leading-slash hint through that predicate.
Reverting that one line ended the loop, and the nit was recorded as a
limitation.

# Nothing runs it

No gate counts rounds or classifies findings. This holds only as far as the
agent running the review applies it, which makes it
[a rule nothing runs](nothing-runs-it.md) — stated in `AGENTS.md` beside the
obligations of [how a change is proven](how-a-change-is-proven.md), and held by
saying so.
