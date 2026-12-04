---
title: "HoundMind"
slug: "houndmind"
summary: "A unified AI control framework for the SunFounder PiDog, built for real hardware rather than simulation."
status: "released"
type: "application"
featured: "true"
tags: [pidog, raspberry-pi, hardware, ai]
links.repository: "https://github.com/seven-lynx/HoundMind"
links.download: "https://github.com/seven-lynx/HoundMind/releases/tag/v2026.11.16"
---

## Overview

HoundMind is a unified AI control framework for the SunFounder PiDog. PackMind and CanineCore
are one system here, and the target is the robot on the floor: simulation mode is gone, and
every feature expects the hardware.

## Status

Released, at `v2026.11.16`: a published release, and the version is what the download link
above carries. Dropping simulation in favour of real hardware is the decision that shaped
this release, and it is why the status is worth stating plainly.

## What it does

- Runs the dog's behaviours from one system instead of two that had to agree.
- Treats the PiDog as the only target, so a behaviour that works in a diagram and not on the
  robot does not ship.
- Keeps the behaviour set in the repository, so what the dog can do is readable before it is
  run.

## How to try it

Take `v2026.11.16` from the link above and follow the README's setup for a PiDog. The
hardware is a prerequisite rather than an option, so there is nothing to see without one.
