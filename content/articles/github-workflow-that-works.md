---
title: "A GitHub workflow for solo builders and small teams"
slug: "github-workflow-that-works"
summary: "Run one pull-request loop that fits a solo builder and a small team: branch, open a pull request, require one check, prefer squash merges, and let auto-merge handle the waiting."
published: "2026-12-22"
updated: "2026-12-22"
featured: "false"
tags: [github, git, workflow]
reading_time: "16"
table_of_contents: "true"
---

## Overview

A GitHub workflow that works is a short loop: create a branch, make a change, open a pull request, wait for checks, then merge and delete the branch. GitHub calls this loop GitHub flow, a name with the excitement level of a mid-level hotel loyalty program, and it needs only a repository and an account. For a solo builder the loop means self-review plus one automated check; for a small team it adds one human approval.

The failure mode is copying the rules of a large project, which is how a two-person garage gets a corporate compliance department. Branch protection stacks, strict review counts, merge queues, and a wall of required checks exist because many people land changes at once on a shared codebase. A two-person repository with ten gates does not move faster; it spends afternoons re-requesting reviews and refreshing the checks page. Every extra gate also has to be maintained, explained to the next contributor, and occasionally overridden when a release is stuck.

What follows is the smallest setup I would defend using documented GitHub features, and I will defend it with the ferocity of a man guarding his last sandwich. Protect `main`, require a pull request, add one CI check, choose squash merging, turn on auto-merge, and require a reviewer only when a second person exists. Each section explains the setting, the behavior behind it, and the `gh` commands that match it.

## Run the loop: branch, change, pull request, merge

GitHub flow's steps are documented plainly: create a short, descriptive branch, make changes, open a pull request, address review comments, then merge and delete the branch. A branch is a named line of work that starts from an existing branch, usually the default branch, which is the branch GitHub shows when anyone visits the repository and the one everyone pretends is sacred.

Branch names should say what the work does at a glance; GitHub's own examples are `increase-test-timeout` and `add-code-of-conduct`, two names that are almost aggressively sensible. Start a separate branch for each unrelated change, because a branch that fixes a typo and rewrites the build script at the same time is two pieces of work wearing one name, and the reviewer has to guess which one you actually care about.

Commits are the unit inside a branch. A commit is a snapshot of the project's files with a message attached, and the message is the note you leave for the poor soul who has to figure out what you were thinking.

GitHub's guidance is to give each commit a descriptive message and keep it an isolated, complete change, so one commit can be reverted without dragging the other along. A variable rename and its test updates could be one commit; a rename plus an unrelated config change should be two. GitHub's Git guide shows the plain branch commands:

```bash
git branch my-branch
git checkout my-branch
```

Deleting the branch after merge is recommended, and it costs no history: the pull request and the commits merged from it remain in the repository. The branch was a label pointing at commits the default branch now contains, so removing the label tidies the branch list without erasing the work, like taking down a yard sale sign after the yard has been sold. Keep the branch while you still expect to push more commits to the same pull request, and delete it once the change lands.

After the branch exists, edit files and commit them, push the branch, then open a pull request. A pull request is a proposal to merge one branch into another, with a page for review comments and automated checks, which makes it the rare proposal that comes with its own audit trail. If you want early feedback before finishing, mark the pull request as a draft. Drafts cannot be merged, and code owners are not requested automatically to review one until it is marked ready.

Two collaboration models change who can push. In the shared repository model, collaborators have push access to one shared repository and create topic branches for their work; GitHub's docs call this more common for small teams and organizations on private projects. Pull requests still earn their keep in the shared model because they start code review and general discussion before changes merge into the main development branch, even when everyone involved sits in the same room.

In the fork and pull model, anyone with read access can fork an upstream repository, which creates their own copy under their account, and contribute through a pull request; this model is popular with open source because it reduces friction for new contributors. For a solo project or a small team, the shared repository removes a hop; reserve forks for people you cannot or should not give push access, such as strangers and contractors, plus that one friend who thinks force push is a personality.

A pull request page has tabs for Conversation, Commits, Checks, Files changed, and Findings, the automated code-review results where available. Its merge area shows blockers and missing approvals, which is the part you will stare at while drinking cold coffee. Reviews come in three documented decisions: Comment means general feedback, Approve means ready to merge, and Request changes means the author should address something first.

Anyone with read access can review and comment, and reviewers can comment on specific lines or suggest exact changes. For a solo builder, the Files changed tab is the best diff view you will get, so open the pull request even when nobody else will approve it, and treat your own review as a meeting with a very familiar idiot. Mark it ready when you want review or merge; a draft that never becomes ready is a branch with extra paperwork.

A useful pull request says what changed and why. Link the issues it closes using GitHub's closing keywords: `close`, `closes`, `closed`, `fix`, `fixes`, `fixed`, `resolve`, `resolves`, and `resolved`, written as `Closes #10` or, for another repository, `Fixes octo-org/octo-repo#100`. A pull request can link up to 10 issues and an issue can link up to 10 pull requests. The keywords only work when the pull request targets the repository's default branch; when it merges there, the linked issues in the pull request close automatically, which is the closest thing GitHub has to a self-closing door that works.

The CLI opens pull requests from the current branch. The `--fill` flag uses commit information for the title and body, while `--draft` opens the pull request as a draft. Use `--base` and `--head` to pick the target and source branches. Other documented flags include `--title`, `--body`, `--label`, `--milestone`, `--project`, `--reviewer`, `--template`, and `--web`, a little armory of flags for people who would rather never touch a dropdown.

```bash
gh pr create --fill --draft
gh pr create --base my-base-branch --head my-changed-branch
gh pr create --title "The bug is fixed" --body "Everything works again"
```

The `--fill --draft` combination and exact success output were not captured in this research run. The local CLI was 2.92.0 while the latest release was 2.108.0, so confirm both on the version you install [?], before you swear at a flag that may not exist.

## Decide what must pass before a merge

A branch protection rule applies settings to branches that match a pattern. By default, every rule disables force pushes to the matching branches and prevents them from being deleted; those two defaults alone stop the most common ways to erase history by accident, which is the digital equivalent of not leaving a loaded lawnmower on a hill. A force push replaces the remote branch's history with your local history, which is exactly the operation you do not want by accident.

Only a single branch protection rule can apply to a branch at a time; rulesets do not share that limit, and the next paragraphs cover which model to pick before you stack two rules on one branch and wonder why one of them is asleep.

The settings list is long enough to hide a few surprises. A rule can require pull request reviews before merging, require status checks before merging, require conversation resolution before merging, require linear history, restrict who can push, require signed commits, require deployments to succeed, or lock the branch. It can also allow force pushes and allow deletions, which is why checking the defaults matters more than skimming the checkboxes with the confidence of a man who has never been bitten.

Repository administrators and custom roles with the edit repository rules permission can require a specific number of approving reviews, and they can require that the most recent reviewable push be approved by someone other than the person who pushed it. Admins bypass branch protections by default unless the rule is set to include them, which is the administrative version of a teacher grading their own exam and giving themselves a gold star.

Required status checks must have a `successful`, `skipped`, or `neutral` status. Once all required checks pass, commits must be pushed to another branch and merged, or pushed directly to the protected branch if that is allowed. Checks come in two flavors: a loose rule accepts any commit whose checks are green, while a strict rule checks the box labeled Require branches to be up to date before merging.

Strict is the documented default behavior for required status checks. It means the branch must contain the base branch's latest commits before merging, which prevents the classic case where two green pull requests break each other on contact, a phenomenon with the social grace of two polite people opening the same door into each other's faces.

A ruleset is a named list of rules that can apply to a repository or to several repositories in an organization on GitHub Team and GitHub Enterprise plans. Rulesets target branches or tags with `fnmatch` patterns such as `releases/**/*`, and they allow bypass for roles, for teams, or for GitHub Apps. They can also include push rules that apply across the fork network, which is useful when you want one policy to follow every copy of the code like a persistent rumor.

A repository supports up to 75 rulesets, and an organization supports up to 75 organization-wide rulesets, which is more rulesets than any reasonable small team needs and about 74 more than it can remember. Choose one model for a small repository and stick with it; the fetched docs do not cover a migration path between branch protection rules and rulesets [?].

Plan availability is another check to do before you promise protection, because a protection you cannot turn on is just a motivational poster. The fetched protected-branches page says branch restrictions can be enabled in public repositories owned by a GitHub Free organization and in all repositories owned by organizations on GitHub Team or GitHub Enterprise Cloud. The plan matrix for personal private repositories was not quoted from the fetched pages, so confirm your plan before assuming a protection rule is free [?].

For a small team, one branch protection rule on `main` with required reviews, required status checks, conversation resolution, and force pushes blocked covers the useful set. Turn on the strict check option unless the team merges many pull requests per day. Not every checkbox earns its place: linear history and signed commits are useful when the project has a rule that needs them, and deployments belong once there is a live deployment to succeed.

The exact checkbox wording and menu path should be confirmed in the current settings interface before publishing click-by-click instructions [?], because interfaces move and your memory is not a source of truth.

## Add one CI workflow that blocks bad merges

Status checks are the join between automation and the merge button, the small piece of plumbing that decides whether your carefully reviewed code actually gets to exist. GitHub defines a status check as a signal that commits meet a condition, usually created by continuous integration builds, tests, code scanning, or deployment checks. If a branch protects a required check, the pull request cannot merge until that check passes.

Two documented caveats matter here, and they both smell faintly of a loophole. Anyone with write permission to the repository can set the state of any status check, and a job that is skipped reports its status as Success, so a skipped job will not block a required check.

That second caveat matters when a workflow skips jobs on purpose. A skipped job shows Success, not a failure, so a required check name that a workflow sometimes skips can turn green without running anything, a haunted test suite that grades itself while napping. Before you mark a job as required, know when it is allowed to skip. Keep required checks narrow: one workflow, one job whose name you recognize, and conditions that do not skip it on pull requests.

One required check is enough to start. A second check should represent a second independent way for the change to fail, such as a separate platform or a security scan, because two checks that run the same tests only add waiting, the most expensive thing a small team can buy.

GitHub Actions is the automation system that runs workflows. Workflow files live in `.github/workflows` and must end in `.yml` or `.yaml`. A workflow file defines a trigger, a runner, and steps; the fetched quickstart uses `on: [push]`, runs on `ubuntu-latest`, and checks out the repository with `actions/checkout@v6`:

```yaml
name: CI
on: [push]
jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v6
      - run: echo "replace with your test command"
```

The `on` key lists events that start the workflow; `runs-on` names the runner image, the virtual machine that executes the job; and `actions/checkout` is a published action that puts your repository's code on that runner. Replace the `echo` step with the project's real test command. The quickstart only shows `on: [push]`, and a required check for pull requests normally needs the `pull_request` event as well, so confirm the current Events reference before shipping a pull-request-triggered workflow [?].

Once the workflow runs on a pull request, the job appears as a status check on the pull request's Checks tab, and its name is what you select as required. `gh pr checks --watch` follows the checks until they finish, and `--fail-fast` exits watch mode on the first failure. Actions also documents a skip instruction in the commit message for `push` and `pull_request` runs; because a skipped job reports Success, read that page before you treat any required check as an unbypassable gate [?].

## Choose a merge strategy and let auto-merge wait

GitHub offers three merge methods, and repository settings decide which ones a pull request can use, GitHub's way of making you choose a philosophy once and then live with it. A merge commit preserves every commit from the pull request branch and adds an explicit merge point; the default Merge pull request option uses `--no-ff`, which forces that merge commit even when fast-forward is possible. Squash and merge combines all commits in the pull request into a single commit on the base branch.

Rebase and merge adds each commit onto the base branch without a merge commit, producing a linear history, and it always updates the committer information and creates new commit SHAs, which is either neat or terrifying depending on how much you enjoyed your original commit hashes. Squashed and rebased pull requests merge as fast-forward, which moves the base branch to the new commits without adding a merge commit of its own.

For a solo builder or a small team, squash is the default I would pick, and I would fight a small polite duel over it. One pull request becomes one commit on `main`, so undoing a feature is one revert, and the history reads as a list of completed changes instead of a diary of review fixes.

Merge commits are fine when you want to preserve individual development commits, and rebase is useful when the project's history rule requires linear history. Whichever you pick, the repository must allow that merge method, and turning off the others keeps the button honest.

One caveat applies to squash: the individual commit messages from the branch disappear into one new commit, so put the useful context in the pull request description or the squash commit body. The documented `gh pr merge` example uses `--body` with the squash message, so the same option is available from the terminal, where you can also avoid a browser tab that has been open since Tuesday.

The CLI takes the method as a flag. GitHub's docs use `gh pr merge 523 --squash --body "my squash commit" --delete-branch`, and `gh pr merge --help` lists `--merge`, `--rebase`, `--squash`, `--auto`, `--delete-branch`, `--admin`, and `--match-head-commit`.

```bash
gh pr merge 523 --squash --body "my squash commit" --delete-branch
gh pr merge --squash --delete-branch
gh pr merge --auto --squash --delete-branch
```

Auto-merge handles the waiting so you can leave the page, which is the feature most likely to save your evening. When it is enabled for the repository, turning on auto-merge for a pull request makes GitHub merge it automatically after all required reviews and required status checks pass. The repository setting must be on first; the flag has nothing to queue without it, so check the setting before you walk away whistling.

The docs are specific about when it turns off: if someone without write permissions pushes new changes to the head branch, or if the base branch is switched, a queued auto-merge is disabled. Auto-merge also depends on repository settings; on a branch that requires a merge queue, the repository auto-merge setting does not apply, and Merge when ready enables auto-merge for a pull request that cannot enter the queue immediately.

That last detail belongs to the merge queue. A merge queue is for branches with a relatively high number of pull requests merging each day from many different users; a user with write access adds a pull request after it passes required checks, and the queue verifies each change against the latest target branch before merging, the difference between a bouncer and a doorman.

For a solo developer or a two-person team, that volume is rare, and strict required status checks with auto-merge cover the same risk with less machinery. The queue exists to serialize merges against the latest target branch when many pull requests arrive each day; two people who merge a few pull requests a week do not have that problem. Turn on auto-merge, let the checks finish, and stop refreshing the page, because the page will not merge faster out of sympathy.

## Write the baseline policy down

The whole setup fits on one index card, which is the test any process should have to pass before it gets a ceremony. Copy this list into the repository's contributing guide or a pinned issue, then apply it in settings:

```text
Protect main: no force pushes, no deletion.
Require a pull request before merging.
Require one status check from CI.
Solo builder: no required approving review.
Team of two or more: one required approving review.
Require conversations to be resolved before merging.
Allow squash merging only. Turn on auto-merge. Delete the branch after merge.
```

Put the card somewhere contributors will see it, and keep it short enough to check in one glance. A list of seven rules is easier to follow than a paragraph explaining the team's philosophy of branches; the philosophy can live in a comment or a link, where it will be ignored just as thoroughly but in a neat format.

The solo variant is intentionally thinner. A single maintainer cannot approve their own pull request in a useful way, so requiring an approval would either block every merge or get bypassed with admin rights, a protection rule that exists only in spirit. Instead, the solo builder opens a pull request for the change, lets the required check run, reads the Files changed tab, and merges. The check is the gate; the pull request is the record.

For a team of two or more, add one required approving review and enable auto-merge so the second person's approval plus the check finishes the merge without the author watching. Turn on conversation resolution before merging as well; a review comment with an unresolved question should hold the merge until someone answers it, which is the only way a comment thread ever gets closure. Keep the required check list to one workflow at first, and add a second check when a real failure slips through the first one.

The switch from solo to team is one setting. When a second maintainer arrives, turn on one required approving review and let auto-merge wait for it; the repository already has the check, the branch protection rule, and the merge method. A required approval is also the cleanest way to give the new maintainer a real review role, because GitHub will block the merge until someone other than the author approves, which turns a title into an actual responsibility.

Issues and projects are optional at this scale. Issues track ideas and tasks, along with bug reports and feedback; they can carry issue types and labels, and they can group work into milestones, while sub-issues and dependencies express hierarchy and blocking. Projects can show issues and pull requests as a table, a board, or a roadmap with custom fields. A two-person team can start with labels on issues and skip a project board until the list outgrows a search query, which is the honest moment a board becomes useful.

Add a gate when it catches a real failure; remove it when it only adds waiting. A second required check should guard a second independent failure mode. A required approval should arrive with a second maintainer. A merge queue should arrive when the branch gets many pull requests a day. Copying another project's protection list skips that reasoning and lands you with rules nobody remembers turning on, which is how a repository ends up with a branch protection rule that blocks merges on a holiday.

Apply the rule to `main` in the repository settings and tick the options above. The fetched docs describe the settings but do not provide a live click path or screenshot set, and the plan matrix for personal private repositories was not quoted, so verify both the checkbox labels and your plan's availability before publishing a step-by-step recipe [?].

Start with the card above and open the next change as a pull request. After a month, look at which gate actually stopped a bad merge; delete any gate that only cost time, and write the remaining list back onto the card, which will by then have earned its place on the wall.

## Further reading

- [GitHub flow](https://docs.github.com/en/get-started/using-github/github-flow): The six-step loop, with branch and commit habits.

- [About protected branches](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches): Every branch-protection setting, including review counts and the difference between strict and loose status checks.

- [About pull request merges](https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/incorporating-changes-from-a-pull-request/about-pull-request-merges): The three merge methods, compared.

- [Automatically merging a pull request](https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/incorporating-changes-from-a-pull-request/automatically-merging-a-pull-request): How auto-merge waits for required reviews and status checks, and the events that disable it.

- [Linking a pull request to an issue](https://docs.github.com/en/issues/tracking-your-work-with-issues/using-issues/linking-a-pull-request-to-an-issue): Closing keywords, explained.

- [Quickstart for GitHub Actions](https://docs.github.com/en/actions/get-started/quickstart): A first workflow file using `actions/checkout@v6`, with the file path and trigger.
