---
type: Report
title: Quarterly report
description: Cites one references/ file at each depth — beside it, one level below it, and inside a references/ nested in the root's.
generated:
  by: human:maintainer
  at: 2026-06-04T09:00:00Z
sources:
  - title: The quarterly attester, two levels down
    resource: references/attesters/quarterly.py
  - title: The close checklist, three levels down
    resource: close/references/checklist.txt
  - title: A vendored file inside the root's references/
    resource: /references/vendor/references/inner.txt
---

# Quarterly report

The first source is bare, so §6.2 resolves it beside this file, into
`finance/quarterly/references/`. The second is relative and lands one level
deeper. The third names a `references/` nested inside the root's.
