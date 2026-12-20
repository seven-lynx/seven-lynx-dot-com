---
title: "A complete guide to HoundMind"
slug: "a-complete-guide-to-houndmind"
summary: "The whole framework in six pages: the dog, the install, the proof, the console, the API, and the map."
published: "2026-12-05"
featured: "true"
tags: [houndmind, pidog, raspberry-pi]
reading_time: "7"
table_of_contents: "true"
series: "a-complete-guide-to-houndmind"
series.part: "1"
---

## Overview

HoundMind is an AI control framework for the SunFounder PiDog, a four-legged robot built around a
Raspberry Pi. It replaces the scripts that ship with the kit with one runtime: a ten-hertz loop, a
module for each sense and each kind of movement, a watchdog, a browser console on port 8420, and a
REST and WebSocket API that a client can drive the dog through. Two earlier projects, PackMind and
CanineCore, are one system here, and simulation mode is gone: every feature expects a dog on the floor.

This article is the map of that system, written for a person who has the robot and not yet the
vocabulary. It is six pages, and every page opens with the same tree of the others, so you can start
anywhere. The order below is the order a beginner meets the work: what the thing is, getting it onto
the Pi, proving it works, driving it, extending it, and reading the design when something goes wrong.

It was written against HoundMind `v2026.11.16` in December 2026, and every command in it is copied
from the repository at that release with the document it came from named beside it. The framework
moves quickly - the 2026.11 release was a refactor - so where a page and a document disagree, the
document is right and this article is a reading order rather than a second source of truth.

## The map

HoundMind's own documentation is twenty-three files at the top of `docs/` plus a nine-file reference
set under `docs/pidog/`, and its rule is that a file not listed in `docs/README.md` should not exist.
Here is all of it, annotated, in the shape a beginner meets it rather than the shape the folder has:

```text
HoundMind/
|-- README.md                    what it is, the install line, the feature table
|-- ROADMAP.md                   planned and completed work, findings by id
|-- CHANGELOG.md                 every release, newest first: the only history kept
|-- config/
|   |-- settings.jsonc           the defaults, with a comment on every key
|   `-- actions.jsonc            the catalog behavior and the command route draw from
|-- docs/
|   |-- README.md                the index: every file, its status, when to read it
|   |-- QUICKSTART.md            a flashed card to a running dog, ten minutes
|   |-- INSTALL.md               the long way: prerequisites, presets, TLS
|   |-- SSH_INSTALL_AND_BRINGUP.md  no monitor, and the traps that cost time
|   |-- BOARD.md                 Pi 4 or Pi 5, which HAT, what the profile changes
|   |-- HARDWARE_TEST.md         the six-step ladder, read-only first
|   |-- CALIBRATION.md           four measurements that make the body match
|   |-- TOOLS.md                 every device CLI, and which ones move the dog
|   |-- WEBAPP_GUIDE.md          the console on port 8420
|   |-- FEATURES_GUIDE.md        every feature, and the switch for each
|   |-- ROUTINES.md              the files the dog plays
|   |-- REPERTOIRE.md            every action, its class and its cost
|   |-- HOUNDMIND_PROGRAMMING_GUIDE.md  writing a module
|   |-- CONTROL_API.md           REST and WebSocket, v1: the contract
|   |-- MODULES.md               which module reads or writes a context key
|   |-- PIDOG_PROGRAMMING_GUIDE.md  the vendor library, no HoundMind in the loop
|   |-- ARCHITECTURE.md          layers, concurrency, the interlock
|   |-- LOGGING.md               the log fields and the support bundle
|   |-- SECURITY.md              the token, the scopes, the LAN
|   |-- TESTING.md               what the suite proves, and what it cannot
|   |-- TROUBLESHOOTING.md       which file owns the symptom
|   |-- BASELINE.md              what it looked like before 2026.11
|   |-- GLOSSARY.md              one line per word
|   `-- pidog/                   the reference set: nine files, its own index
|-- examples/                    three runnable demos
|-- scripts/                     install_houndmind.sh, install_houndmind.ps1, RTAB-Map notes
|-- packaging/systemd/           houndmind.service
|-- src/houndmind_ai/            the runtime: kernel, hal, behavior, mapping, services
|-- src/tools/                   the device CLIs, run as python -m tools.<name>
|-- tests/                       the hardware-free suite
`-- legacy/                      the pre-refactor scripts, kept and read, not run
```

Nothing in that list is decoration. `QUICKSTART.md` is the ten-minute path and `INSTALL.md` is the
afternoon; `BOARD.md` is the page that decides whether your Pi 5 will brown out; `HARDWARE_TEST.md`
and `CALIBRATION.md` are what turn a process that starts into a dog that walks straight;
`TOOLS.md` is the one place that says which command can move the robot; `WEBAPP_GUIDE.md`,
`FEATURES_GUIDE.md`, `ROUTINES.md` and `REPERTOIRE.md` are the four faces of using it;
`HOUNDMIND_PROGRAMMING_GUIDE.md`, `CONTROL_API.md`, `MODULES.md` and `PIDOG_PROGRAMMING_GUIDE.md`
are the three ways to extend it, one inside the runtime, one over HTTP, one below it;
`ARCHITECTURE.md`, `LOGGING.md` and `SECURITY.md` are the design; `TESTING.md`,
`TROUBLESHOOTING.md` and `BASELINE.md` are for the day it goes wrong; and `GLOSSARY.md` is the word
you did not want to ask about. `ROADMAP.md` and `CHANGELOG.md` are outside `docs/` and are the two
files that say what is planned and what shipped.

## How to read a HoundMind document

Every file under `docs/` opens with a `Status:` line under its title, and the word is the most useful
thing on the page: it says who the file binds rather than how good it is. Seven words are in use, and
`docs/README.md` is where they are defined.

`contract` is a file two clients code against - `CONTROL_API.md` and `ROUTINES.md` - so a change to it
is additive within `v1` and a test fails if it is not. `design` explains the layer boundaries and is
prose rather than code, so the tree is the authority and the file is corrected against it.
`reference` describes behaviour and configuration keys, and is checked against
`config/settings.jsonc`, which holds the defaults with a comment on each. `guide` is a step-by-step
for a person at a keyboard, so a command that does not resolve is a bug in the guide. `runbook` is
what to open when something has already gone wrong. `index` is navigation only and has no facts of
its own. `historical` is a measurement at a fixed commit - `BASELINE.md` - and is appended to, never
rewritten.

That is worth knowing before you trust a sentence. A `reference` page that disagrees with
`config/settings.jsonc` is wrong and the config wins; a `contract` page that disagrees with your client
is a compatibility problem rather than a typo; a `historical` page that looks out of date is doing its
job.

## Five ways through this article

The six pages are listed at the top of each one, in reading order. Which of them you want depends on
what you are holding.

- **A box and a Pi, nothing installed.** *Getting it on the dog*, then *Proving it works*. Do not skip
  the second: the ladder exists because a process that starts is not a dog that walks, and the first
  motion step is where a wrong calibration costs a servo.
- **A dog that runs, and an afternoon to enjoy it.** *Driving it*. The console on port 8420 is the
  fastest way to see everything the framework knows, and the feature table beside it is how you turn
  off the parts you do not want before they surprise you.
- **An idea you want to write code for.** *Extending it*, with *Reading the design* open beside it.
  The runtime model, the context keys and the control API are the three seams, and the interlock is
  the one rule none of them may cross.
- **Something is wrong at eleven at night.** *Reading the design*, and `TROUBLESHOOTING.md` inside it.
  The log fields come before the guess, because a support bundle answers in one read what a
  description of the symptom cannot answer at all.
- **Deciding whether the project is for you.** This page, then the first section of *Getting it on the
  dog* - what the bench has to be - and the layers in *Reading the design*. Those two pages are the
  honest ones about cost.

## What this article will not do

It will not tell you that any of this runs without the robot. Simulation mode was removed in the
2026.11 refactor and every feature expects the hardware, which is the decision that shaped the release
and the reason the status of the project is worth stating plainly.

It will not help a Pi 3. Support was dropped in the same refactor; `v2026.01.18` is the last release
that runs on one, and the framework refuses an older board at load rather than binding to sensors that
are not there.

It will not replace `CONTROL_API.md` for a client, `docs/pidog/` for a servo limit or a register, or
`config/settings.jsonc` for a default. Those three are the references, one is a contract, and an article
that restated them would be a second copy to drift.

It will not make a claim about your hardware that it cannot check. Where a number appears - a port, a
Python range, a release - it was read at `v2026.11.16` in December 2026 and the document it came from
is named beside it, so a number that has moved is a number you can re-read rather than one you have to
trust.

## Where the detail lives

The repository is `https://github.com/seven-lynx/HoundMind`, and the release this article describes is
`https://github.com/seven-lynx/HoundMind/releases/tag/v2026.11.16`. `CHANGELOG.md` in that tree is the
only place history is kept, so "when did the watchdog stop posing the dog" is a question that file
answers and a conversation does not.

For a question the documentation does not answer, the repository is indexed at
`https://deepwiki.com/seven-lynx/HoundMind`, which answers questions such as "where is the watchdog
wired" with links back to the files it read. Bugs and feature requests go to the issue tracker on the
same repository, where the templates ask for the version and the support bundle rather than for a
description of the symptom.

