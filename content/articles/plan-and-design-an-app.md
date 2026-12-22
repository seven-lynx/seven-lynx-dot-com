---
title: "How to plan and design an app from the ground up"
slug: "plan-and-design-an-app"
summary: "Turn an app idea into a one-page plan, a scoped design and a first vertical slice you can build."
published: "2026-12-20"
featured: "false"
tags: [planning, design, process]
reading_time: "20"
table_of_contents: "true"
---

## Overview

Planning an app is mostly writing, and the writing is short. Before I open an editor I want a handful of decisions on one page: who this is for, what it will not do, what data it keeps, how the parts talk, how I will know it works, and the smallest slice that proves the riskiest part. That page is the plan. A stack choice can wait; swapping a framework is cheaper than swapping a user, and I have done both.

This article is for a developer with an idea and an empty repository. You can write code, and you have never had to justify a design to anyone but yourself. The method is the same at a company; only the number of people who can veto it changes.

If a term is new, good. I define each one where it first appears, starting now. A **vertical slice** is one thin path through every layer of the app (screen, API, storage) instead of one finished layer. A **walking skeleton** is the thinnest version of that path wired with real parts, so the whole system stands up before any part gets fat.

I did not invent the order below; it falls out of three sources I trust. ISO/IEC/IEEE 29148 (2018) treats requirements as a life-cycle process with defined attributes. Michael Nygard's (2011) architecture decision records (ADRs) run one or two pages each, which is the whole point of a record. Jeff Patton's story map puts the user's path first. Read together, they say one thing: decide a little, write it down, and build the thinnest thing that tests it.

Each decision constrains the next, which is why the order matters. A user you name narrows the features. A non-goal removes a table from the data model before anyone argues about its columns. A risk decides which interface you build first. Skip ahead to the stack and you will pick tools for a product you have not described yet.

```
idea
  |
  v
one user + one problem
  |
  v
non-goals + appetite
  |
  v
data model
  |
  v
interface contracts
  |
  v
risks / rabbit holes
  |
  v
first vertical slice
  |
  v
demo -> re-plan
```

When I say design in this article, I mean the written shape of the thing: the data, the interfaces and the decisions worth recording. Not the visual design, and not the stack. Those are real jobs too, and both come after you know what the app is for.

I will carry one small example through the whole piece: a reading-list app where you save links and get a weekly digest. The example is illustrative; its people and numbers are invented to make the method concrete. It is small enough to hold in your head and real enough to hide a nasty unknown, which is exactly what a plan is for.

## Start with one user and one problem

Write the user as a sentence, not a category. I borrow the tool from the Working Backwards **PR/FAQ**: a short document that pretends the product has already launched, with a one-page press release and a FAQ that answers the awkward questions. The press release carries a headline, a subheading naming the customer and the benefit, a problem paragraph, a solution paragraph and a made-up customer quote. The template asks for that one-sentence subheading on purpose; a benefit with no customer is a slogan.

The FAQ is where you answer the questions that decide the idea: the potential market, what building it will take, the risks, and the conditions under which it succeeds or fails. In practice it reads like a page of honest doubts. A question you cannot answer is a research task, not a failure.

The template's guidance includes "Start with the customer and work backwards." I want a person or a narrow role; "busy professionals" is a category that hides both. The template is blunter about it: "If you think your product is for everyone, you are mistaken."

Then write the problem paragraph from the customer's side of the screen. "I save links all week and never open them again" beats "we need a link manager" because it is the thing that hurts. Write the customer's complaint, not the builder's requirement.

My cheap test is behavioral: would this person actually change what they do to use the solution? If not, the plan is a wish with headings. For the reading-list app I wrote: "People who save links all week want a short weekly digest so that saved links become read links." I write a job in the shape "user wants X so that Y"; that framing is mine, not a quoted standard.

A **user story**, because the term shows up everywhere below, is a short note describing something a user wants. The classic form is "As a <role>, I want <feature> so that <benefit>." Keep stories on the story map (defined in a few sections) so the user's path stays visible.

Keep the user singular for as long as you can. A second user is a second plan, and the first one is not finished yet.

## Make every requirement testable

A requirement is a promise with a check attached. In a story, the promise is the story, and the checks are its **acceptance criteria**, each one a test you could actually run. For the promise itself I still use Bill Wake's (2003) **INVEST** checklist: Independent, Negotiable, Valuable, Estimable, Small, Testable.

Independent means it can ship alone, negotiable means the details are still open to discussion, and valuable means a user gains something. Estimable means you can size it, small means it fits in a short window, and testable means you can check it. The last letter does the work.

Wake builds on Ron Jeffries for the parts of a story: Card, Conversation, Confirmation. The card is a placeholder, the conversation is where you argue, and the confirmation is the test that settles it. If you cannot write the confirmation, you have a topic rather than a story.

**RFC 2119** is the standards document that gives requirement words their force, which is easy to forget. MUST is an absolute requirement, SHOULD a strong recommendation, MAY something optional. It also says imperatives of this type "must be used with care and sparingly", which is the part people skip. A spec where every sentence is MUST reads like a teenager's driving lesson.

I write requirements in one shape: `When <event>, the system MUST <observable response> within <limit>.` For example: "When the digest job runs, the system MUST send one email per user within 60 seconds." You can test that one with a clock and an inbox. ISO/IEC/IEEE 29148 (2018) sits behind the idea that a requirement has attributes and characteristics at all, and it treats the process as iterative rather than one frozen document.

For the criteria themselves, Given/When/Then works well: given a logged-in user, when they post a relative URL, then the response is 400. The words are ordinary English, and the structure forces you to name the setup, the action and the result. If you cannot fill in all three, the story is not ready.

For the reading-list app, one story was "save a link". The confirmation was three checks: a valid URL returns 201 with an id, a malformed URL returns 400 with a field name, and a duplicate URL returns the existing id. Each check maps to one MUST, and each MUST maps to at least one automated test. Write the checks first.

A habit worth stealing: read each requirement aloud with "MUST" replaced by "will, I promise". I do this at my desk and sound ridiculous, which is half the test. If the sentence sounds absurd, the requirement is vague. "The system will, I promise, be user-friendly" is a wish. "The system will, I promise, return 400 with the field name when the URL is relative" is a promise you can keep and someone else can verify.

## Write the non-goals, fix the time

Time is the one input you actually control, so fix it and let scope move. Shape Up (2019) calls that budget an **appetite**, the time you are willing to spend decided in advance, and its shaping chapter says: "Lastly, shaped work indicates what not to do. It tells the team where to stop." Non-goals are the fence, not an apology for a small release.

An estimate and an appetite are different questions. An estimate asks how long this will take; that is a prediction. An appetite asks how long we are willing to give it; that is a budget. The first is usually wrong, and the second is always honored.

A **non-goal** is something you deliberately decide not to build in this round, written down next to the goals. Give each one a reason, because an unexplained cut comes back. "No mobile app in v1, because the digest is an email" survives a meeting; "No mobile app" does not.

The first non-goal I ever wrote felt like arguing myself out of my own product. It was "no login", and the app shipped without one and nobody asked for it back. Shape Up also warns that more specification can make estimation harder: "the more specific the work is, the harder it can be to estimate." I have watched a two-page spec turn into a three-week argument, so I believe it.

Keep the word **MVP** honest. The minimum viable product, in Eric Ries's (2009) definition, is the version that collects the most validated learning about customers for the least effort, and he adds that "MVP, despite the name, is not about creating minimal products." With a weekend appetite, the scope is whatever answers your riskiest question before Sunday night.

Slicing decides what fits in the appetite. Slice **vertically** through the layers instead of building all the database, then all the API, then all the UI. Jeff Patton's **story map** is the tool here: it lays stories left to right in the order a user acts and top to bottom by necessity, so the top row is the smallest end-to-end system. He identifies that row with Alistair Cockburn's walking skeleton and says "I always try to build this first."

For my reading-list app, the appetite was a weekend. That killed accounts and the browser extension before anyone estimated them. The top row was tiny: paste a URL, store it, list it in the terminal. No email yet.

Two more slices made the weekend honest. Slice two added the weekly job that turns saved links into a digest. Slice three added the email send. Each slice ended in something I could show, and the riskiest part, fetching titles, was settled in slice one before the email existed.

## Pick the smallest set of design artifacts

Choose an artifact by the question it answers, and stop when the question is answered. A binder of templates answers none of them faster.

I treat the set as a menu. A weekend app usually gets by with a PR/FAQ and one ADR. A system with a payment provider needs the context diagram too, because the boundary is where money and mistakes live. The four I use most, with the question each one settles:

- **PR/FAQ**: is this worth building at all? The first draft "should take only a few hours, not a few days", and the process is "a funnel, not a tunnel": ideas go in wide and most should come out rejected.

- **ADR** (architecture decision record): why is this part like this? Michael Nygard's format is a short text file with Title, Context, Decision, Status, Consequences. "The whole document should be one or two pages long." Records are numbered, never deleted, and marked superseded when they change, so the history survives the decision.

- **C4 model**: who and what talks to this system? Simon Brown's model draws architecture at four zoom levels, each with its own diagram: context (the system and its neighbors), container (what runs inside it), component (the parts of a container), and code (the classes, usually skipped). Start at the context level.

- **Story map**: what does the user do, in what order? Patton's map is the cheapest way to see the whole product on one wall, and talking it through with users finds what you missed.

Four artifacts in total, and on a small app I often need only two. If the PR/FAQ killed nothing, it was a press release with a hobby, and I have written a few of those.

On the reading-list app, the PR/FAQ killed the browser extension in the first hour. One ADR recorded "mail provider built in, not a queue", and the context diagram had three boxes: the app, the mail provider and the user's inbox. The story map was a napkin. It still counted.

An ADR is short enough to keep in the repo, and a filled one looks like this:

```markdown
# 0007 Use Postgres for the digest

## Status
Accepted

## Context
The weekly digest joins links, users and send times in one query.

## Decision
Use Postgres for storage and for the digest query.

## Consequences
One database to operate. The digest stays a single SQL statement.
Revisit if the digest grows past one query per user.
```

## Decide only what is expensive to reverse

Architecture is a series of decisions made over time, and pretending otherwise produces a big design up front with a smaller name. Nygard says it plainly: "Not all decisions will be made at once, nor will all of them be done when the project begins." Record only the decisions he calls architecturally significant, judged by his terms: structure, non-functional characteristics, dependencies, interfaces, construction techniques. Let the rest wait for evidence.

My sorting rule is reversibility. A two-way door is a decision you can undo cheaply, like a log line or a helper function name. A one-way door is expensive to undo, like the database engine or the public URL shape.

Cheap decisions can be made in code. A one-way door gets a paragraph before it gets a commit. The "significant" filter is a decent proxy for one-way doors, so I write an ADR for the engine, the auth model and the URL shape, and none for the logger.

Interfaces deserve early attention because they are the decisions other people get stuck with. An **interface contract** is the written promise about what a call accepts and returns: the endpoint, the inputs, the outputs and the errors.

The C4 levels help here: the context diagram shows systems, the container level of the C4 hierarchy names what runs inside the system, and the component diagram is where interfaces live. Write each contract with explicit RFC 2119 levels, so "MUST return 400 on a bad field" is a promise and "should be fast" is not.

```
POST /links
request:  { "url": "https://example.com/a" }
201:      { "id": "l_12", "url": "https://example.com/a", "title": null }
400:      { "field": "url", "error": "not an absolute http(s) url" }
200:      { "id": "l_12" }   when the url already exists
```

Write a short data note, even on a weekend app. A **data model** is the entities you store, their fields and how they relate, and I write down who owns each record, how long it is kept and how it is deleted. Treat the whole note as my recommendation. My sources here do not cover retention or privacy specifics, so the numbers are yours to set with someone who knows your obligations.

The reading-list ADR list was two lines long: Postgres, because the digest query is a join, and a signed URL, because the digest is read-only. Everything else was reversible, so everything else waited.

## Find the rabbit holes before you build

A **rabbit hole** is the part you will be debugging at 2 a.m. while the rest of the app is fine. Shape Up makes "Address risks and rabbit holes" one of its four shaping steps, and the pitch is expected to name the problem, the constraints, the proposed solution, the rabbit holes and the limitations. That list is short on purpose. Shaping names the hole and decides it is worth the appetite; it does not solve it.

For each unknown, write four fields: the assumption, what breaks if it is wrong, the cheapest test, and a timebox. A **timebox** is a fixed maximum, not a target, so the test stops when the clock does. Then rank by how much damage a wrong guess does, how likely it is, and how cheap it is to learn, and put the worst one in the first slice. That ranking is my own heuristic.

A **spike** buys information and nothing else: it is a short time-boxed experiment whose only product is an answer. INVEST allows a story to split into a spike that gives the team enough to estimate, plus the implementation. Keep its answer even if you throw the code away.

The **walking skeleton** is the other answer: the thinnest end-to-end path, wired for real. It proves the integration before you have built anything worth integrating. If the app cannot send one email through the real provider, no amount of digest design will save the launch.

For the reading-list app the assumption was "fetching a page title is easy." It is not. Half the pages return a 403 to a plain HTTP client, and the ones that answer take three seconds. The timeboxed test was an afternoon script against twenty saved URLs. The note looked like this:

```
risk: page title fetch is slow or blocked
assumption: any http client can read a title
impact: save hangs, users retry, duplicates pile up
cheapest test: script 20 saved urls, log status and time
timebox: one afternoon
answer: make titles optional, stop waiting on fetch
```

It changed the design: titles became optional, and the save endpoint stopped waiting for the fetch.

## Define done, then build the first slice

Define done first, or every slice ends in an argument. The **Definition of Done** is the shared checklist that says when work counts as finished. Scrum.org (undated) describes it as "a formal description of the state of the Increment when it meets the quality measures required for the product".

It adds that an item which does not meet it "cannot be released yet." Mine for a small app is short: code merged, tests green, the acceptance checks passed by hand once, and the README runs from an empty checkout.

Acceptance criteria and the Definition of Done are different scopes. Acceptance criteria belong to one story and say what it must do. The Definition of Done belongs to the team and applies to everything, so a story can pass its own checks and still fail the Definition of Done.

Write the tests with the story. Wake's checklist already asks for testable stories, and writing the checks as confirmation is the cheapest way to discover that the story was three stories wearing a coat.

Finding defects late is expensive, and everyone says so with numbers. Scott Ambler (2004) illustrates the traditional curve with relative costs near $1 at requirements, $10 at design, $100 at programming, $1,000 at testing and $10,000 or more in production for one requirement error. He calls these illustrative rather than measured, and notes that Kent Beck's flatter curve rested on anecdotal evidence.

I keep a verification plan with one row per requirement: requirement id, the test name or command, the environment, and the evidence (a log line or a screenshot). A MUST with no row is an unfinished promise, so the plan lives in the same file as the scope and the two cannot drift.

Then build the first slice, demo it, and re-plan. Order slices by risk, with the one that can falsify the plan first and the polish last. A milestone should end in something you can show, because a demo is a claim that survives contact with a room.

The one-page checklist I keep for the reading-list app, and the template I now reuse:

- User: one sentence, one person or narrow role.

- Problem: from the customer's side, with an outcome test.

- Non-goals: each with a reason, and the appetite at the top of the page.

- Data: entities, relationships, owner, retention, deletion.

- Interfaces: each endpoint with a MUST-level contract and an error shape.

- Risks: assumption, impact, cheapest test, timebox.

- Done: acceptance checks plus the Definition of Done, checked by hand once.

- First slice: the riskiest end-to-end path, demoable.

Filled in for the reading-list app, the same page looks like this as `PLAN.md` at the repo root:

```markdown
# PLAN.md (repo root)

User: someone who saves links all week and reads none of them.
Problem: saved links pile up unread. I want a weekly digest that turns them
  into read links.
Appetite: one weekend.
Non-goals: no accounts, no browser extension, no tags.

Data note (my recommendation):
  Link: id, url (unique), title (optional), saved_at, owner_id
  Digest: id, user_id, sent_at
  Owner: each link belongs to one user.
  Retention: links and digests stay until the user deletes them.
  Deletion: deleting a user cascades to links and digests.

Endpoint contract:
  POST /links
  MUST return 201 {id, url, title?} for a new absolute http(s) url.
  MUST return 400 {field: "url"} when the url is not absolute http(s).
  MUST return 200 with the existing id when the url already exists.

Verification row:
  req-3 | test/links.test.js "rejects a relative url" | local | log line

Risks: fetching a title is slow. Cheapest test: a script against
  saved URLs. Timebox: one afternoon.
First slice: paste a URL, store it, list it.
```

Eight lines, one page, and just enough to start the first slice. Write them into `PLAN.md` at the repo root before you write the first test. Which line can you not fill in yet?

## Further reading

These are the six sources I would hand a friend who wanted to go deeper. Each one is worth an evening.

- [Working Backwards PR/FAQ Instructions & Template](https://workingbackwards.com/resources/working-backwards-pr-faq/) (Working Backwards, undated). Read it to draft a one-page press release and FAQ before writing code, so the idea is tested on paper first.

- [Minimum Viable Product: a guide](http://www.startuplessonslearned.com/2009/08/minimum-viable-product-guide.html) (Eric Ries, 2009). It explains why the first release exists to learn from users rather than to be the smallest possible product.

- [Shape Up: Principles of Shaping](https://basecamp.com/shapeup/1.1-chapter-02) (Ryan Singer / Basecamp, 2019). It shows how to fix the time budget and cut scope instead, with concrete notes on risks and rabbit holes.

- [INVEST in Good Stories, and SMART Tasks](https://xp123.com/invest-in-good-stories-and-smart-tasks/) (Bill Wake, 2003). A short checklist for turning a vague feature into a story you can actually estimate and test.

- [The C4 model for visualising software architecture](https://c4model.com/) (Simon Brown, undated). It teaches the context diagram, container diagram and component diagram that keep a design readable as it grows.

- [Documenting Architecture Decisions](https://cognitect.com/blog/2011/11/15/documenting-architecture-decisions) (Michael Nygard, 2011). It introduces one-page ADRs so each important choice keeps its context and can be superseded, not lost.
