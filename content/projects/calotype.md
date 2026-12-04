---
title: "calotype"
slug: "calotype"
summary: "Batch render local image models from prompt templates, one edition at a time, reproducible from the log."
status: "in-development"
type: "cli"
featured: "false"
tags: [cli, image-generation, prompt-templates, local-first]
links.repository: "https://github.com/seven-lynx/calotype"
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
