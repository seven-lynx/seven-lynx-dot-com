---
title: "Videodyne"
slug: "videodyne"
summary: "Your own media library, broadcast as live TV or watched on demand, with channels built from your own tags."
published: "2026-12-04"
updated: "2026-12-31"
status: "in-development"
type: "application"
accent: "moss"
featured: "true"
tags: [self-hosted, media, live-tv, on-demand, android-tv, windows, linux]
links.repository: "https://github.com/seven-lynx/Videodyne"
links.download: "https://github.com/seven-lynx/Videodyne/releases"
version: "0.8.0"
stack: [Node.js, Fastify, HLS]
platforms: [Windows, Linux, Android TV]
images.1.path: "images/videodyne/hero.webp"
images.1.alt: "The Videodyne TV guide showing channels and programmes for the evening."
images.2.path: "images/videodyne/step-01.webp"
images.2.alt: "The Videodyne settings screen with playback and guide options."
images.3.path: "images/videodyne/step-02.webp"
images.3.alt: "The Videodyne web guide in a modern theme."
---

## Overview

Videodyne points at a media library and turns it into live television: an EPG-style guide, channels
assembled automatically from NFO tags, ad breaks and "coming up next" announcements, and an On Demand
screen that plays anything in the library, with every film, series and episode given a page of its
own. It is self-hosted, and it installs on Windows or Linux from one download; a container is one way
to run it, not the way.

## Status

In development. The newest release is `desktop-v0.8.0`, published on 30 December 2026 at
https://github.com/seven-lynx/Videodyne/releases/tag/desktop-v0.8.0, and the release page names it
a release rather than a prerelease. The project is still being built, so the word above the title
stays `in-development` rather than presenting software mid-flight as finished.

## What it does

- Builds channels from the tags already in a media library.
- Serves an EPG-style guide over the whole library.
- Splices in retro ad breaks and "coming up next" announcements between programmes.
- Plays the same library on demand, from a poster home screen that resumes where a viewer stopped.
- Ships clients for the television, the desktop and the web, so a browser tab is one way in rather
  than the only one.

Android TV, Fire TV and phone clients are built and tested as beta builds, installed directly on the
device rather than downloaded from this page: nothing is published for them, there is no download
link here, and no version of them is out as an app. They sit on a separate line from the desktop
releases, so their version numbers do not share the `desktop-v` tags above. What the beta carries: a
launch opens the guide instead of the last channel, the guide keeps the chip a viewer chose after a
trip to On demand, the page keeps the top margin the safe area asks for, the phone transport waits
for the picture while tuning, the Fire TV live player seeks from the remote, and the music page's
boxes keep their time line.

## How to try it

Take the installer from the releases page: `Videodyne-Desktop-<version>-win-setup.exe` or the portable
build on Windows, the AppImage, `.deb` or `.rpm` on Linux. Its first run asks whether to run the server
on that machine or to use one already on the network, and fetches the encoder it needs. The README
carries the other route - a server from the command line, or a container - and the layout the tags
have to follow.

