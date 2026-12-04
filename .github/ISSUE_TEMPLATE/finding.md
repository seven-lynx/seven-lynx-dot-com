---
name: Finding
about: Something a run noticed and did not fix, filed so it outlives the clone
title: "<type>: <the finding in one line>"
labels: enhancement
---

## What the tree does now

The `file:line` and the line it holds, quoted. A finding with no anchor is a preference.

## The command that showed it

```powershell
<the command>
```

and the output, verbatim. If a command did not show it, say how it was seen: a page read at a
width, a link followed, a field the parser dropped.

## Why it is not in this run

What the step owned, and why the finding falls outside it. A note in `.rundown/events.jsonl` dies
with the clone, so this is where the finding stops being local.

## A fix would touch

The module, the test and the doc a change would have to move, one line each.
