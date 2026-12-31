---
title: "HoundMind"
slug: "houndmind"
summary: "A unified AI control framework for the SunFounder PiDog, built for real hardware rather than simulation."
published: "2026-12-04"
updated: "2026-12-22"
status: "released"
type: "application"
accent: "ochre"
featured: "true"
tags: [pidog, raspberry-pi, hardware, ai]
links.repository: "https://github.com/seven-lynx/HoundMind"
links.download: "https://github.com/seven-lynx/HoundMind/releases/tag/v2026.11.16"
version: "v2026.11.16"
stack: [Python, PiDog]
platforms: [Raspberry Pi]
images.1.path: "images/houndmind/hero.webp"
images.1.alt: "The HoundMind PiDog robot in dark teal lighting."
images.2.path: "images/houndmind/step-01.webp"
images.2.alt: "A three-quarter rendered study of the robot head and ears."
images.3.path: "images/houndmind/step-02.webp"
images.3.alt: "A low-angle rendered study of the robot on its feet."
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
