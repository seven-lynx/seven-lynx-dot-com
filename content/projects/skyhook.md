---
title: "Skyhook"
slug: "skyhook"
summary: "A self-hosted content seeder that discovers, enriches and curates URLs with no cloud required."
published: "2026-12-04"
updated: "2026-12-22"
status: "released"
type: "application"
accent: "plum"
featured: "true"
tags: [self-hosted, url-discovery, llm, database]
links.repository: "https://github.com/seven-lynx/skyhook"
links.download: "https://github.com/seven-lynx/skyhook/releases/tag/v0.6.1"
version: "0.6.1"
stack: [Node.js, SQLite, Playwright]
platforms: [Windows, Linux, macOS]
images.1.path: "images/skyhook/hero.webp"
images.1.alt: "The Skyhook dashboard showing seeders, scheduled jobs and the Run Due Now action."
---

## Overview

Skyhook is a self-hosted content seeder. It discovers URLs from configured sources, enriches
each one with the metadata a later search depends on, optionally tags it with a local or remote
language model, and writes the result into a database the operator owns. The version these
notes describe is `v0.6.1`.

The design decision that shapes the rest is that the corpus outlives the tool: Skyhook is a
pipeline over your own store, not a hosted index you rent.

## How it works

Seeders configured in the repository discover candidate URLs. The shared `upsertUrls` path
normalises each URL, drops duplicates and dead links, fetches missing Open Graph metadata and
batch-upserts through the configured storage adapter. Tagging is a separate, optional stage, so
an operator who would rather curate by hand can leave it off.

The same path runs in a stage-only mode for the Raspberry Pi: the Pi harvests and enriches URLs
into JSONL under `.skyhook/staged/` with no database access, and the PC pulls them over the LAN,
tags them with the local model and performs one tagged write. The engine, CLI, TUI and desktop
window all call that one core rather than each carrying a copy of the pipeline.

## Walkthrough

![The Skyhook pipeline screen](images/skyhook/step-01.webp)

Figure 01. The pipeline screen lists the stages of a run. A reader can see which seeder ran and
where a failed stage stopped before looking in the logs.

![The Skyhook seeders screen](images/skyhook/step-02.webp)

Figure 02. The seeders screen lists the configured sources and when each is next due. The
dashboard's Run Due Now button drives the same engine call as the scheduled run.

<video controls preload="none" muted loop poster="images/skyhook/hero.webp" src="video/skyhook/demo.mp4" alt="A short silent tour through the Skyhook dashboard, pipeline and seeders screens."></video>

Figure 03. An eight-second silent tour of the dashboard, pipeline and seeders screens. The
recording is click-to-play and the stills above carry the same information as text.

## Inside the code

The staging decision lives at the top of `upsertUrls` in `src/core/seed.js`, before the storage
adapter is created. The caller can force stage-only mode, or the seeder's own flag or environment
can choose it.

```js
export async function upsertUrls(rows, {
  fetchOg          = true,
  verbose          = true,
  checkLive        = true,
  requireTitle     = true,
  maxPerDomain     = undefined,
  checkpointId     = undefined,
  bypassCloudflare = false,
  stageOnly        = resolveStageOnly(),
} = {}) {
  if (stageOnly) {
    const staged = await stageUrls(rows, { fetchOg, verbose, checkLive, requireTitle, maxPerDomain, checkpointId, bypassCloudflare });
    return { inserted: staged.staged, skipped: staged.skipped ?? 0, dead: staged.dead ?? 0, staged: true };
  }
```

## Measured

<dl class="metric-strip">
<div><dt>Version</dt><dd>0.6.1</dd></div>
<div><dt>Source files</dt><dd>37</dd></div>
<div><dt>Source size</dt><dd>619,156 bytes</dd></div>
<div><dt>Runtime dependencies</dt><dd>5</dd></div>
</dl>

Measured 2026-12-22 in the Skyhook checkout:

| Metric | Command |
|---|---|
| Version | `node -p "require('./package.json').version"` |
| Source files and size | `Get-ChildItem src -Recurse -Filter *.js \| Measure-Object Length -Sum` |
| Runtime dependencies | `node -e "const p=require('./package.json'); console.log(Object.keys(p.dependencies||{}).length)"` |

## Limits and choices

> **Operator-owned storage.** Skyhook does not host an index or promise a managed service. The database is the operator's, the seeders are configured in the repository, and an optional LLM stage is the one external dependency a run takes.

## Try it

Skyhook needs Node.js 22 or newer and a place for its database and data directory. From a
checkout:

```powershell
git clone https://github.com/seven-lynx/skyhook
cd skyhook
npm ci
node bin/skyhook.js --help
```

Take the published `v0.6.1` release from the link at the top of the page, or follow the README's
setup for the database and a first seeder. The desktop build and the CLI speak to the same engine.
