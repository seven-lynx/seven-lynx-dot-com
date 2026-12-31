---
title: "ClipSpindle"
slug: "clipspindle"
summary: "Local-first video production: a brief and a set of assets become a storyboard, a rough cut and an export."
published: "2026-12-04"
updated: "2026-12-22"
status: "in-development"
type: "application"
accent: "vermilion"
featured: "false"
tags: [nodejs, ffmpeg, storyboard, local-first]
links.repository: "https://github.com/seven-lynx/clipspindle"
version: "0.0.0"
stack: [Node.js, FFmpeg]
platforms: [Windows, Linux, macOS]
images.1.path: "images/clipspindle/hero.webp"
images.1.alt: "The ClipSpindle local page showing the Skyhook project settings and job panel."
images.2.path: "images/clipspindle/step-01.webp"
images.2.alt: "The project settings table and the job panel with its Generate control."
images.3.path: "images/clipspindle/step-02.webp"
images.3.alt: "The scenes table and the timeline strip with six ordered scenes."
---

## Overview

ClipSpindle turns a brief and a collection of assets into a reviewable, editable video
project. It coordinates planning, media generation, assembly and export behind one engine,
and offers that engine two callers: a command line, so a script can drive a whole project,
and a local page, so a person can look at what it built and change it.

## Status

In development, at `0.0.0`: there is no release yet. The engine, the command line and the
local page live in one tree, and the design goal is that they stay one pipeline rather than
three that agree by accident.

## What it does

- Turns a written brief plus a set of assets into an editable storyboard.
- Assembles a rough cut from that storyboard and exports it.
- Drives the same pipeline from a command line and from a local page.
- Keeps its artefacts on the machine that ran it.

## How to try it

Clone the repository and run the command line from the checkout; the README names the
toolchain it expects. There is no published release to install yet.
