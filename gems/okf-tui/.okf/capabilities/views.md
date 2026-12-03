---
type: Capability
title: The Six Views
description: What each screen answers, whether it is about one bundle or the whole scope, which keys reach it, and which reader supplies its numbers.
tags: [views, keyboard, capabilities]
generated:
  by: human:maintainer
  at: 2026-08-19
---

# The catalogue

`App::TABS` is the source of truth for this table, and a test holds the two
together.

| view | key | answers | reads |
|---|---|---|---|
| `bundles` | `1` | what can I open, which is active, which is the default — the registry's groups, and all registry config | `Workspace` |
| `browse` | `2` | what is in the bundle, in reading order — `index.md`, `log.md`, then each directory; or, with `o`, what changed or was checked last | `Model#rows`, `#dirs`, `Bundle::RowSort` |
| `search` | `3` | which concept covers X, across *every bundle in scope*, ranked together | `Workspace#search` |
| `graph` | `4` | what shape is its knowledge — narrowed by type, tag or dir | `Model#graph`, `#types`, `#tags` |
| `health` | `5` | is it legal, well curated, well structured — findings left, standing right | `Model#validation`, `#lint`, `#hubs`, `#dir_traffic`, `#dir_arcs` |
| `help` | `6` | the keys | — |

# Which of them are about *one* bundle

`browse`, `graph` and `health` are `SINGLE_BUNDLE_VIEWS`: they follow the
**active** bundle, and they have nothing to show when none can be read. `search`
follows the **scope** instead — a different, independent axis, so you can read
one bundle while searching all of them. `bundles` is where both are set.

That two-axis model is the thing most likely to be got wrong by a new view, and
[cross-bundle-scope](/interaction/cross-bundle-scope.md) is the argument for it.

# The two behaviours every view inherits

`health` and `help` are `CONTENT_VIEWS` — a single scrolling page rather than a
selectable list, which changes what the arrow keys mean.

`bundles`, `browse` and `graph` are `FILTERABLE_VIEWS` — `/` starts typing, and
the filter belongs to the view, so switching away drops it. When a browse filter
matches nothing, `Enter` carries the term to search, because that is the query
the reader was already making:
[filter-escalates-to-search](/interaction/filter-escalates-to-search.md).

# Browse, by date

`o` cycles browse from reading order through `generated` and then `verified`,
each newest first and then oldest first — okf's `Bundle::RowSort`, the order
`okf catalog --sort` prints, so undated concepts come last either way and ties
break by id. Three things change with it, and each has a reason:

* **The list goes flat.** A heading per directory would cut a date order back
  into folders, and the order across them is the answer being asked for. Each
  row leads with its day, or `—` when it has none.
* **`index.md` and `log.md` keep a block on top**, named by path, since no
  heading says which folder each belongs to. They have no date to sort by, and
  following a link to an index has to find its entry in the list.
* **The cursor follows the concept**, not the index — the list reorders under
  it, which is the bug [cross-bundle-scope](/interaction/cross-bundle-scope.md)
  already met once.

The order is how the reader asked, like search's mode, so it survives switching
views, bundles and a reload; a jump's trail records it, and `Backspace` puts it
back. It never reaches `Model#rows`, which the graph's orphan list and health
also read in their own order. The detail pane shows `verified` beside `updated`
when the concept recorded a verification.

A seventh view is a real cost on a six-tab bar, and one has already been
withdrawn for not earning its tab. Before adding one, check that an existing
view with a key the reader already has does not answer the same question.
