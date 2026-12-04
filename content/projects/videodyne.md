---
title: "Videodyne"
slug: "videodyne"
summary: "Your own media library, broadcast as real live TV: an EPG guide, channels built from NFO tags, and an Android TV app."
status: "in-development"
type: "application"
featured: "true"
tags: [self-hosted, docker, android-tv, media]
links.repository: "https://github.com/seven-lynx/Videodyne"
---

## Overview

Videodyne points at a media library and turns it into a live television service: an EPG-style
guide, channels assembled automatically from NFO tags, and a native Android TV app to watch
it on. It is self-hosted, and Docker is the way it is meant to be deployed.

## Status

In development. The only release so far is `desktop-v0.1.6`, published as a prerelease, and
a prerelease is not a release: the project is still being built, and the page says so rather
than presenting a first cut as finished software.

## What it does

- Builds channels from the tags already in a media library.
- Serves an EPG-style guide over the whole library.
- Splices in retro ad breaks and "coming up next" announcements between programmes.
- Ships an Android TV app, so the television is the client rather than a browser tab.

## How to try it

Run it with Docker against a library; the README carries the compose file and the layout the
tags have to follow. The prerelease desktop build is the only artefact published so far.
