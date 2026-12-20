---
title: "A preview that cannot publish the repository"
slug: "preview-that-cannot-publish"
summary: "A static preview server whose design is a set of refusals: one tree, one interface, one base, and nothing outside the root."
published: "2026-12-05"
featured: "false"
tags: [self-hosted, nodejs, workflow]
reading_time: "5"
table_of_contents: "true"
---

## Overview

A site that is only files still needs to be looked at before it is published. `node src/serve.js` is the
command this repository uses for that: it answers `http://127.0.0.1:8000/` with the tree
`node src/build.js` wrote, and prints one line per request so a person can see what was asked for and what
came back.

What makes the module worth reading is not what it serves. It is what it refuses. Every static preview that
has gone wrong has gone wrong by being helpful: it listed a directory, so the whole tree was browsable; it
followed a path out of its root, so the repository was readable over the loopback interface; it watched the
source and rebuilt, so the page on screen was not the page on disk. This one does none of that, and its
comments say why rather than only what.

## It serves one tree, and rebuilds nothing

The tree is `dist`, settled once at startup (`src/serve.js:33`), and it is the tree the build wrote. There is
no watcher and no second build (`:6-7`), because a preview whose page came from a different pipeline is a
preview of the pipeline.

A path is mapped to a file in two steps, and the second one is a guard rather than a lookup:

- `requestPath()` at `:181-194` turns a URL into a path under the base, or `null`.
- `target()` at `:202-209` turns that path into a file, with `index.html` for a directory, and `null` for
  anything that resolves outside the root.

So `/` and `/work/` answer from their `index.html`, and `/work/skyhook/` is the same page a host would send.
A miss answers the site's own `dist/404.html` (`:230-232`), which is the page a reader meets in production
rather than a browser's default. A tree that has no `404.html` gets one plain line naming the path and the
tree instead (`:238-246`).

## Three flags, and every one of them folded

`--root` is the tree, `--port` is the port, `--base` is the path the site is served from. Each takes its
value either way a shell writes it, `--port 8123` or `--port=8123` (`:88-124`), and every refusal here exists
because the alternative is silently answering somewhere a person is not looking:

- a flag the command has not got is refused by name rather than ignored (`:119-121`)
- a flag whose value was swallowed by the next flag is refused, because a preview on the wrong port is a
  page from another process (`:127-133`)
- `--port` takes a whole number from 0 to 65535, and `0` asks the machine to pick one; the address printed on
  start is read back from the server, so the line names the port that was actually taken (`:149-155`)
- `--base` is folded the way `src/render.js`'s `url()` folds it, so `/seven-lynx-dot-com/` and
  `seven-lynx-dot-com` are one prefix and an empty base is `/` (`:164-173`)
- a base carrying a scheme is refused, because `https://seven-lynx.github.io` is the origin the build writes
  into a `canonical`, not a path, and a preview matching `/https:/...` would 404 every page with no reason

That last one is the flag that earns its keep on this site. The deployed tree is built with
`--base /seven-lynx-dot-com/`, so a preview told nothing would answer every link in it with a 404 and a
person would blame the build. Folding the base by the same rule the links were built with is what makes the
preview the deployed tree's own view of itself.

## The refusals that are the point

Four things this module will not do, and each one is a sentence in its header rather than a habit (`:18-22`):

**It binds `127.0.0.1` and has no flag that widens it** (`:30`). A preview that answers every interface on a
machine is a deploy nobody reviewed, on a network somebody else controls. The address is a constant, so the
only way to widen it is to edit the file, which is a change a reviewer sees.

**It lists nothing.** A directory with no `index.html` is a miss, not a table of files (`:202-209`). A listing
turns a preview into a browsable copy of the repository, complete with the files the build did not write.

**It answers no range requests.** A file read from a local disk is not a transfer to optimise, and a
partial-content path is a second code path with its own bugs.

**Nothing outside the root is reachable**, however the request is written. `requestPath()` drops the query and
fragment and decodes the path once, so `%2e%2e` meets the same check that refuses `..`; a backslash is refused
because it is the separator that climbs on Windows; a broken percent escape and a null byte are refused
too (`:190-192`). Then `target()` resolves the path and refuses anything that lands outside the tree
(`:206`) - the second of two checks rather than the only one, which is what makes the first one's bugs
survivable.

The module's own line is the argument: a preview that could read the repository would be a way to publish the
repository (`:9-10`). Everything above is that sentence spelled out as code.

Two more small decisions belong with them. Every response carries `cache-control: no-store` and
`x-content-type-options: nosniff` (`:259-260`), because a preview showing yesterday's page is the one failure
the command exists to prevent, and a miss prints the path it was asked for as text. And the type a file is
served as comes from a map of the extensions this build actually writes (`:54-68`), with
`application/octet-stream` for anything else: a file outside that map is a file the build has started writing,
and it is added to the map in the same edit that writes it.

## Proved without a socket

The shape of the module is what makes it testable, and the shape is deliberate. `respond()` at `:223-235`
returns the status, the path, the file, the type and the body as an object - it touches no socket - and
`handle()` at `:254-266` is the few lines that turn one of those into a response, taking `req`, `res` and `log`
as arguments. `createServer()` at `:274-283` builds a server and does not start it.

`test/serve.test.js` uses all three: the mapping, the four answers and the two refusals are proved against
plain objects, and the one real listen is `node src/serve.js` in a terminal. The command cases are proved by a
spawn that exits before it could bind anything, which is the only way to test an argument parser and a startup
refusal without racing a port.

There is one more refusal at startup, and it is the build's own principle in the other direction: a root that
is not a directory is refused in one sentence naming the command that would write it (`:277-281`), rather than
every page answering the same 404 with no explanation. The build refuses to write half a site; the preview
refuses to serve a tree that is not there.

