---
title: "ShotKit"
slug: "shotkit"
summary: "A cross-platform screenshot and recording CLI for agents and CI, returning one JSON manifest."
published: "2026-12-22"
status: "released"
type: "cli"
accent: "teal"
featured: "false"
tags: [cli, screenshot, recording, ci]
links.repository: "https://github.com/seven-lynx/ShotKit"
links.download: "https://github.com/seven-lynx/ShotKit/releases/tag/v1.0.0"
version: "1.0.0"
stack: [Node.js, Playwright, FFmpeg]
platforms: [Windows, Linux, Android]
images.1.path: "images/shotkit/hero.webp"
images.1.alt: "The shotkit recipe output for a two-job smoke run in a terminal."
---

## Overview

ShotKit captures screenshots and short screen recordings of web pages, Android devices and
Windows or Linux desktops through one command line, and returns one JSON manifest describing
every artifact. It is built for a solo developer writing articles and for agents or CI that
need the capture to be a file the caller can trust.

## How it works

A job document names a target, a mode and the viewport or duration. `shotkit run` hands the
job to the matching backend and writes the files plus a manifest into the output directory.
The manifest carries each artifact's path, MIME type, byte count, SHA-256 and probed dimensions,
and the pinned tool versions used. A failure returns `ok: false` with an error object instead
of claiming artifacts it did not write.

Recipes print ready-to-run job documents for the common flows: an article hero and mobile
still, an app demo capture, or a CI smoke run with a still and a short clip.

## Walkthrough

![ShotKit manifest output](images/shotkit/step-01.webp)

Figure 01. A real `shotkit run --json` manifest for a web still and recording, with both
artifacts, byte counts, hashes, dimensions and tool versions printed in one document.

![ShotKit article recipe](images/shotkit/step-02.webp)

Figure 02. The article recipe prints a desktop screenshot job and a mobile screenshot job, so
one command produces the pair an article needs.

## Inside the code

The CLI is a thin adapter over the job parser, the manifest writer and four capture backends.

```js
const USAGE_TEXT =
  'usage: shotkit run --job <job.json> --out <dir> [--json]\n' +
  '       shotkit recipe <article|app-demo|ci-smoke> --url <url> [--device <serial>] [--duration <ms>]';
```

## Measured

| Metric | Value | How it was measured |
|---|---:|---|
| Version | 1.0.0 | `node -p "require('./package.json').version"` in the ShotKit checkout, 2026-12-22 |
| Source modules | 15 JavaScript files | `Get-ChildItem src -Recurse -Filter *.js` in the ShotKit checkout, 2026-12-22 |
| Test files | 22 | `Get-ChildItem test -Recurse -Filter *.test.*` in the ShotKit checkout, 2026-12-22 |

## Limits and choices

> **One manifest, no editor.** ShotKit captures and records; it does not edit, annotate or diff the result, and a job that needs an operation beyond capture is a job this CLI refuses.

## Try it

Clone the repository, install the pinned tools and run the CI smoke recipe:

```powershell
git clone https://github.com/seven-lynx/ShotKit
cd ShotKit
npm install
npm run bundle
node src/cli.js recipe ci-smoke --url https://example.com/ > ci.jobs.json
node src/cli.js run --job ci.jobs.json --out out/ci --json
```
