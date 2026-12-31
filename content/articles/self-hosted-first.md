---
title: "Self-hosted first"
slug: "self-hosted-first"
summary: "Two tags, one question: whether the machine that holds your data is a machine you run."
published: "2026-12-05"
updated: "2026-12-22"
featured: "false"
tags: [self-hosted, local-first]
reading_time: "5"
table_of_contents: "true"
---

## Overview

Six projects share this site, and four of them answer the same question the same way: the data, the model and the corpus stay on a machine the person using them controls. The other two are not exceptions to that. They simply begin somewhere else, one on a browser and a phone, and one on a robot with servos in it, as if a normal desk had been insulted and the project had walked out.

The question underneath is not ideological. A tool that keeps your material on your own machine costs you the machine: its upgrades, its backups, its failures, and the afternoon its disk fills, which is a funeral nobody dresses for. A tool that keeps it elsewhere costs you the ability to answer those questions at all. Both are real costs, and a project that pretends one of them is zero is arguing rather than describing.

## Two tags, one question

The site labels the difference with two tags. `self-hosted` means the software runs on a server you own and serves other devices from it. `local-first` means the work happens on the machine in front of you and needs no server to be there at all.

Skyhook and Videodyne carry the first. calotype and ClipSpindle carry the second. The split is about where the machine sits rather than how much the software does: a content seeder and a media library are things several devices want to reach, while batch rendering and video assembly happen once, on the machine that already holds the files. Panic not required. The files are already where the work is, which is the least glamorous superpower in computing.

## The corpus is the operator's

Skyhook discovers URLs and enriches and curates them, and it writes into the operator's own database, so the corpus outlives the tool. That single decision is what the rest of the design follows from.

The interesting artefact after a year of seeding is not the software; it is the corpus, and a corpus in someone else's database is a corpus you are renting. Owning the database means the export is the schema, the backup is a file, and the tool can be replaced without losing the work it produced. That is the difference between a library and a landlord.

Videodyne takes the same position about a library that already exists: your media, on your disk, served as live channels or watched on demand, with the channels built from tags you wrote. Nothing has to be uploaded to be watchable, because there is nowhere to upload it to. It installs on Windows or Linux from one download, and a container is one way to run it rather than the way it works.

## The model runs next to the files

calotype batch-renders image models from prompt templates, one edition at a time, and reproduces a run from its log. The models are on the local machine, which makes a run a file on disk rather than a queue on somebody's account: a hundred variations is a wait instead of a bill, and the log is the record because nothing else was watching. A hundred prompts sounds less like a shopping spree and more like a folder that got ambitious, which is exactly the point.

ClipSpindle has the same shape for video. A brief and a set of assets become a storyboard, a rough cut and an export, and the artefacts stay on the machine that ran it. The expensive part of that work is the encode, and an encode on hardware you already own is a cost you can predict before you start. Nobody has to ask a data center for permission to render the thing you already have.

The two differ in maturity (both are in development), but not in the claim. Neither needs a network call to do the thing it exists for, which is a low bar that many products trip over.

## The body is the machine

HoundMind is the clearest case, and it is not about data at all: it is an AI control framework for the SunFounder PiDog, written for the real robot rather than for a simulator. Simulation mode is gone, because a simulated dog does not fall over and the decision that shaped the framework was to drop it.

The environment that counts is the one with a battery in it, and a framework that never touches it is a framework nobody has proved. A robot that cannot knock over a lamp is a PowerPoint with legs.

Roam begins somewhere else again. It is a browser extension and an Android app: press one button, land on a real page, with no feed and no engagement engine. There is no corpus to host, because the point is to leave and read something that is not this. The absence of a server there is the same instinct: the page a reader lands on is the product, and nothing is collected on the way to it. For once the exit sign is the feature.

## Where the line is

Self-hosting is not free, and these projects do not pretend otherwise. Running your own seeder means you own the machine, the disk, the backup and the afternoon it fails. Running your own media server means you are the support desk for everyone in the house, which is a job title that arrives without a salary. That is the bill, and it arrives in hours rather than in a subscription.

In exchange the exit is real. Each of these tools produces artefacts a person can keep: a database, a folder of renders, an export, a log. None of them produces an account. That is the whole of the argument, and it is why the tags on this site read as a description of where the work happens rather than as a slogan.
