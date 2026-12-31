---
title: "Skipparr"
slug: "skipparr"
summary: "One Windows desktop window that bundles, wires and updates Radarr, Sonarr and Prowlarr."
published: "2026-12-22"
status: "in-development"
type: "application"
accent: "brick"
featured: "false"
tags: [windows, desktop, radarr, sonarr, prowlarr, self-hosted]
links.repository: "https://github.com/seven-lynx/Skipparr"
version: "0.0.1"
stack: [Electron, Node.js]
platforms: [Windows]
images.1.path: "images/skipparr/hero.webp"
images.1.alt: "The Skipparr first-run screen with media root, download client and account fields."
---

## Overview

Skipparr is a Windows desktop application that bundles Radarr, Sonarr and Prowlarr into one
window with a tab per service. The three upstream servers ship unmodified; Skipparr is the
supervisor, the window and the wiring between them.

## How it works

The Electron shell owns the window, the tab strip and the service processes. On first run a
wizard asks for a media root, a download client, its URL and credentials, then writes the
service configuration and reads the promised pieces back before it calls the setup complete.

A status bar reports each service as ok, warned, failed or unknown. The log drawer shows the
active service's output without a second console, and the updater rebuilds and republishes the
product when an upstream version moves.

## Walkthrough

![Skipparr first-run form](images/skipparr/step-01.webp)

Figure 01. The first screen asks for the media root and the download client, then reports what
it has read back from the three services.

![Skipparr with the log drawer open](images/skipparr/step-02.webp)

Figure 02. The log drawer holds the active service's tail above the status bar, so a failed
service is read in place.

## Inside the code

The shell keeps the service launch and the chrome in separate modules under `app/`.

```js
// app/chrome.mjs: the fixed heights the renderer and the window share.
const STRIP_HEIGHT = 34;
const BAR_HEIGHT = 28;
const LOG_HEIGHT = 140;
```

## Measured

| Metric | Value | How it was measured |
|---|---:|---|
| Version | 0.0.1 | `node -p "require('./package.json').version"` in the Skipparr checkout, 2026-12-22 |
| App modules | 17 `.mjs` files | `Get-ChildItem app -Recurse -Filter *.mjs` in the Skipparr checkout, 2026-12-22 |
| Test files | 54 | `Get-ChildItem test -Recurse -Filter *.test.*` in the Skipparr checkout, 2026-12-22 |

## Limits and choices

> **Windows only.** Skipparr targets Windows x64 and redistributes three GPL-3.0 programs unmodified. It does not rewrite the service interfaces, install a download client or run outside Windows.

## Try it

Clone the repository, fetch the pinned service assets and start the shell:

```powershell
git clone https://github.com/seven-lynx/Skipparr
cd Skipparr
npm ci
node scripts/fetch.mjs
npm start
```
