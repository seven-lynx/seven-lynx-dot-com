---
title: "calotype"
slug: "calotype"
summary: "Batch render local image models from prompt templates, one edition at a time, reproducible from the log."
published: "2026-12-22"
status: "in-development"
type: "cli"
accent: "pine"
featured: "false"
tags: [cli, image-generation, prompt-templates, local-first]
links.repository: "https://github.com/seven-lynx/calotype"
version: "0.1.0"
stack: [Node.js, FLUX.2, ComfyUI]
platforms: [Windows, Linux]
images.1.path: "images/calotype/hero.webp"
images.1.alt: "The calotype plan output listing two images, seeds and disk use in a terminal."
images.2.path: "images/calotype/step-01.webp"
images.2.alt: "The calotype graph output naming the 13 nodes and 11 placeholders in the FLUX.2 workflow."
images.3.path: "images/calotype/step-02.webp"
images.3.alt: "The calotype doctor check listing profile, license, engine and disk status."
---

## Overview

calotype renders local image models in batches. One prompt template plus a variable grid
becomes an edition of images, rendered in order, logged as it goes, and reproducible from
that log afterwards.

## Status

In development, at `0.1.0`: no release exists yet, and the command line is the whole
interface.

## What it does

- Expands a prompt template across a grid of variables into a numbered edition.
- Renders each image in order, so an interrupted run resumes where it stopped.
- Logs every render, so an edition can be reproduced from the log rather than remembered.
- Runs against models on the local machine.

## How to try it

Clone the repository and run the command line from the checkout; the README names the models
it expects to find and how a template and a grid are written.
