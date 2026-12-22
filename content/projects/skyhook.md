---
title: "Skyhook"
slug: "skyhook"
summary: "A self-hosted content seeder that discovers, enriches and curates URLs with no cloud required."
status: "released"
type: "application"
featured: "true"
tags: [self-hosted, url-discovery, llm, database]
links.repository: "https://github.com/seven-lynx/skyhook"
links.download: "https://github.com/seven-lynx/skyhook/releases/tag/v0.6.1"
version: "0.6.1"
stack: [Node.js, SQLite, Playwright]
platforms: [Windows, Linux, macOS]
images.1.path: "images/skyhook/hero.webp"
images.1.alt: "The Skyhook dashboard showing seeders, scheduled jobs and the Run Due Now action."
images.2.path: "images/skyhook/step-01.webp"
images.2.alt: "The Skyhook pipeline screen listing the stages of a seeding run."
images.3.path: "images/skyhook/step-02.webp"
images.3.alt: "The Skyhook seeders screen listing configured content sources."
---

## Overview

Skyhook is a self-hosted content seeder. It discovers URLs from across the web, enriches what
it finds, optionally tags it with a local or a remote language model, and pushes the result
into a database the operator owns rather than one a service owns.

## Status

Released, at `v0.6.1`: a published release, not a prerelease. The version is the one the
download link above carries, so a reader can tell which build these notes describe.

## What it does

- Seeds a collection from sources configured in the repository.
- Enriches a URL with the metadata a later search depends on.
- Tags entries with a local or a remote language model, and leaves that step off if the
  operator would rather curate by hand.
- Writes into the operator's own database, so the corpus outlives the tool.

## How to try it

Take `v0.6.1` from the link above, or clone the repository and run it from the checkout. The
README carries the setup: the database it expects, and how a source is configured.
