---
title: "One step, one commit"
slug: "one-step-one-commit"
summary: "A plan file, a gate and a record: how one step becomes one commit on this site."
published: "2026-12-04"
featured: "false"
tags: [workflow, git, process]
reading_time: "4"
table_of_contents: "true"
---

## Overview

This site does not have a tracker, and it does not need one. What it has is a plan document, a
directory of steps, and a command that turns one step into one commit. The loop is short enough to
hold in your head: read the next step, do it, prove it, commit it, stop.

What follows is the loop with its reasons attached, because each part exists to stop a specific
kind of dishonesty. The tooling is a small command line program, and everything it does could be
done by hand - slower, and less reliably.

## A step is four lines

Every step is a short paragraph, and the paragraph has four parts: a title, the paths it owns,
what done means, and a command that proves it.

- The title becomes the first line of the commit, so the history reads as the plan executed.
- The owned paths are the files the step may touch. A step that adds a page cannot quietly rewrite a
  template, because the diff says so.
- What done means is the claim, written plainly enough that a person can disagree with it.
- The verify command is what settles the disagreement.

A step that needs more than twenty lines to say those four things is usually two steps. Splitting
it costs a minute; discovering halfway through that it owned two outcomes costs the review.

## Prove the gate red first

A command that has never failed is a command nobody has watched. So the gate runs before the work,
and the failure is kept.

Take the step that settled this site's content schema. The command was one test file, and before
any content changed it failed with a sentence rather than a stack trace: the plan never stated the
fields a project page carries. That failure is the evidence the step produced something - the same
command, on the same tree, went green only after the schema was written down and the pages were
held to it.

Two rules follow from that, and both are cheap to keep:

- The command must be able to fail. If it passes on a tree where the work is missing, it is a
  comment with a filename.
- The command must be run in the same moment as the work. A gate run yesterday, quoted today, is a
  memory of a tree that has since moved.

## The commit is the record

The record of a step is not a checkbox. It is the commit.

One step lands as one commit, and the subject carries the step's identity - the segment, the step,
and the step's title. Read `git log` top to bottom and you read the plan in the order it was
executed, with no second document to reconcile against it.

Three rules keep that true:

- The tree is clean when the step ends. A step that leaves changes behind has left a claim nobody
  can review, and the next step inherits both the work and the doubt.
- Every commit carries its own line in the changelog, under the heading the commit's own type
  names. The line rides the commit that makes the change, so the changelog is the fold of the
  history rather than a summary somebody writes afterward and gets slightly wrong.
- The changelog rule is a hook, not a test. A continuous integration checkout holds a single commit,
  so a test can only see the shape of the page. Currency is what the hook sees, at the moment the
  commit is made, before it exists.

The plan's own record is separate: a working note, kept out of the repository, appended to and
never edited. It is where the stalls and the failures are written down. The history is the durable
part; the record is allowed to be a mess.

## Where it costs

None of this is free, and the costs are worth naming so they are chosen rather than discovered.

- One step per run means stopping while the next step is obvious. The alternative is a branch whose
  diff has three unrelated stories in it, and a review that cannot tell which claim was proved.
- A finding is fixed, stepped, or filed. A typo is fixed in the diff that found it, a defect with a
  command becomes a step, and everything else becomes an issue before the turn ends. No finding is
  allowed to survive as a sentence in a report.
- Sometimes the gate is written before the shape of the work is clear. Then the step is amended, on
  the page, where the change is visible - rather than the scope expanding quietly inside a diff.
- Discipline is not judgement. A plan that is right in outline and wrong in a detail has to be
  corrected on the page. Working around it in the diff is how a project ends up with a history that
  describes a site nobody designed.

The loop is not a methodology to adopt wholesale. It is the smallest arrangement that made this
site's history checkable, and it earns its keep one commit at a time.
