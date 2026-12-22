---
title: "How to set up and structure a GitHub repository"
slug: "structure-a-github-repository"
summary: "Set up a GitHub repository that answers a newcomer's first questions: creation defaults, a README, a license, a .gitignore, special files in the right folders, security settings, and a clean first commit."
published: "2026-12-22"
featured: "false"
tags: [github, git, tutorial]
reading_time: "19"
table_of_contents: "true"
---

## Overview

A repository on GitHub is a project folder plus the complete revision history of every file in it. GitHub calls it the most basic element of the site: it holds your code and files, each file's history, and it is either public or private. Git, the version control system underneath, records snapshots called commits, and commits can be grouped into branches, which are parallel lines of work you can merge later.

Structure is mostly about a handful of paths GitHub actually reads. The repository does not earn points for tidy folder names. What gets judged is the README a visitor lands on, the license that states what others may do, the `.gitignore` that keeps junk out of history, and the hidden `.github` directory where issue templates, workflow definitions, and the rest of the special files live.

For a new repository, start with a short file list at the root. Four entries cover most of what GitHub reads:

```text
README.md
LICENSE
.gitignore
.github/
```

Those four entries are the floor, not a full project. Code has to live somewhere, and tests want a home too, but GitHub itself does not care which folders you pick for them.

No official GitHub page fetched for this article prescribes a general source layout, so treat any `src/` and `tests/` arrangement as a convention while treating the paths GitHub reads as requirements. This guide walks through creation defaults, the README that answers first questions, the license decision, the ignore file and size limits, the special directories, the free security features, and the first commit. Each section ends with something you can do in the browser or the terminal.

## Create the repository with the right defaults

The web form at github.com/new asks for an owner, a name and optional description, visibility, an optional README, an optional `.gitignore`, an optional license, and a hash algorithm. It can also start from a template repository, which is a starter repository GitHub copies for you, and it may offer Copilot-generated files that arrive as a draft pull request.

A draft pull request is a pull request marked as work in progress. Every one of those creation choices is easier to make before the repository exists, because several of them cannot be changed cleanly afterward. If you skip the description field, nothing breaks; put the longer explanation in the README, where a visitor will actually read it.

Names are restricted. A repository name can be at most 100 characters and may contain only ASCII letters and digits plus the punctuation characters `.`, `-`, and `_`. Visibility decides who can reach the repository at all: public repositories are accessible to everyone on the internet, while private ones are limited to the owner, people explicitly shared with, and certain members when the repository belongs to an organization. With GitHub Free, personal accounts and organizations get unlimited public repositories with the full feature set and unlimited private repositories with a limited feature set.

The hash algorithm decides how Git names stored objects. New repositories use SHA-1 by default, and you can choose the more secure SHA-256 when you create the repository. SHA-256 cannot be selected later, and an existing SHA-1 repository cannot be converted in place.

A SHA-256 repository also has 64-character hex object IDs instead of 40-character ones, requires Git 2.30 or later, and needs Git 2.41 or later to clone while it is empty. Repositories using different algorithms cannot push to or fetch from each other.

From a terminal, the GitHub CLI (`gh`), a command-line program for GitHub, creates repositories with the same choices. The short form takes the repository name and a visibility flag, as in `gh repo create project-name --public`. Add `--clone` when you also want a copy of the new repository and its history on your computer. For a folder that is already a Git repository, pass `--source . --push`; that creates the remote from the local directory and pushes your commits. The `--license` value comes from the keywords listed by `gh repo license list` or from choosealicense.com, and `--gitignore` templates come from the `github/gitignore` repository.

```bash
gh repo create my-project --public --add-readme --license MIT --gitignore Node --clone --description "My project"
gh repo create my-project --private --source . --push
gh repo license list
```

`gh repo create --help` lists the full set of flags. Beyond the examples above, the help output captured for this research showed options for starting from a template (`--template repository`), adding a homepage URL (`--homepage URL`), naming the remote (`--remote string`), turning off the issues or wiki tabs (`--disable-issues`, `--disable-wiki`), carrying every local branch on the push (`--include-all-branches`), and naming a team (`--team name`). The quickstart lists `--public`, `--private`, and `--internal` as the visibility flags.

Two cautions apply here. If you are importing an existing Git repository, leave the README, `.gitignore`, and license options unpopulated, because pre-filling them can introduce a merge conflict on the first push. The SHA-256 path also has a version floor: `gh repo create --hash-algorithm sha256` requires GitHub CLI 2.107.0 or later, the local tool used for this research was 2.92.0, and the latest release checked was 2.108.0, so confirm the flag and its prompts on the version you install [?].

The documented commands for a SHA-256 start are below. Success output and interactive prompts were not captured, so check them against gh 2.108.0 before quoting a transcript [?].

```bash
git init --object-format=sha256
gh repo create my-project --public --hash-algorithm sha256
```

To check which object format a local repository already uses, run `git rev-parse --show-object-format`. You do not have to decide the branch model at creation; you do need to know which branch is the default before you add templates or protection rules later.

If the project already lives in a local folder, create the remote from that directory rather than starting with an empty repository and joining the two later. Run `gh repo create my-project --private --source . --push`; by default the repository on GitHub takes the name of the source directory, and the `--push` flag sends the local commits to it. Check `git status` first so you know which commits will leave your machine.

## Write a README that answers five questions

The README is often the first item a visitor sees, so it does the job of a front desk. GitHub's docs say a useful README tells a reader what the project does, why it is useful, how to get started, where to get help, and who maintains and contributes to it. Those five questions make a better outline than a feature list, and each answer can stay short.

In practice that means one plain sentence for what the project does, a short explanation of who it helps, the first command or install step, a pointer to the issues page or chat where help lives, and the names of the people who review changes. If an answer is not ready, write the heading anyway and make the gap obvious; a visible blank is a better map than a missing section.

GitHub looks for the README in up to three places: the hidden `.github` directory, the repository root, or the `docs` directory. If more than one exists, the lookup order is `.github` first, then the root, then `docs`. Put the README at the root unless a documentation-heavy project already keeps its pages in `docs`; the root is the least surprising place for a newcomer. Delete stale duplicates when two copies exist; the hidden one wins.

A README can be long, but GitHub truncates any README content beyond 500 KiB when viewed on GitHub. Markdown rendering gives every heading an anchor and adds an outline menu for jumping between sections. GitHub recommends relative links and image paths over absolute ones, and it requires link text to sit on a single line; a link label split across two lines is broken.

One profile trick sits beside the usual README advice. GitHub surfaces a README from a public repository whose name matches your username on your profile page. Keep project documentation focused on getting started and contributing, and consider a wiki, GitHub's separate set of pages for longer documentation, when the material grows past onboarding.

A README skeleton that follows the five questions looks like this:

```markdown
# Project name

What the project does, in a sentence or two.

## Why it is useful

...

## How to get started

...

## Where to get help

...

## Who maintains this

...
```

Fill each heading with a short paragraph, a code block, or a link to deeper docs. A visitor should not have to read the source to learn how to run the project.

Keep the README proportional to the project. A small library may need only the five sections and a short code sample, while a tool with a complex install may need a prerequisites list and a troubleshooting paragraph. Anything that reads like reference documentation can live in the `docs` directory or the wiki, with a link from the README.

## Choose a license or knowingly keep default copyright

Without a license file, copyright law fills the gap in a way that surprises people. GitHub's docs are direct: you are under no obligation to choose a license, and without one the default copyright laws apply. You keep all rights to your source code, and no one may reproduce the work, distribute it, or create derivative works from it.

A public repository can still be viewed and forked by other GitHub users under the Terms of Service. Making the repository private later does not remove forks or local copies that already exist. If you want other people to reuse your code in their own projects, a license is the mechanism that grants those rights.

A repository without a license is still readable, and the Terms of Service still allow viewing and forking. A reader who wants to copy code into another project, however, has no permission to do so.

Place the license text in a file named `LICENSE.txt` at the repository root, and note that GitHub also accepts license files with the `.md` and `.rst` extensions. Putting license information in the README is common, but GitHub's docs call the separate license file a best practice. GitHub uses a tool called Licensee to compare the file against known licenses, and a complicated or multi-license file may not be detected clearly.

The license picker appears only when you create a new repository. If you skip it then, you can add a license file manually later, but the creation form will not offer the picker again. Before choosing, read choosealicense.com, which GitHub recommends as a starting point; GitHub supplies licensing information as-is and is not a lawyer. If you skip a license on purpose, note that choice in the README.

Deciding early avoids two failure modes. One is publishing with no license and then discovering that nobody may legally reuse the code; the other is adding a license in a hurry because a company's legal review asked for one. Neither needs to happen if you read the options once and write the file you intend.

## Ignore generated files and keep large binaries out of history

A `.gitignore` file in the repository root tells Git which files and directories to leave out when you make a commit. Commit the `.gitignore` itself to share the rules with everyone who clones the repository. The file name starts with a dot, so desktop file browsers hide it by default; that does not make it optional.

An ignored file stays on your disk; Git simply skips it when you make a commit. Because the rules live in the repository, everyone who clones it gets the same list, which is why the file itself belongs in version control.

GitHub keeps recommended `.gitignore` templates in the `github/gitignore` repository, and the create form can add one for you. There is also a global ignore file at `~/.config/git/ignore` for patterns you want in every local repository. Good candidates for a project ignore file are dependency folders, compiled output, logs, local environment files, and anything holding credentials.

```gitignore
node_modules/
dist/
.env
```

Ignoring files matters most before the first commit. Once a 70 MiB build artifact enters history, ignoring it later does not shrink the repository. GitHub warns when a push adds a file larger than 50 MiB but lets the push finish, blocks files larger than 100 MiB outright, and limits browser uploads to 25 MiB.

Large files should go in Git LFS, Git's large-file storage extension, or be attached to a release, the downloadable bundle tied to a tagged version, instead. GitHub recommends keeping repositories small: ideally under 1 GB, and strongly under 5 GB.

The size limits make large binaries a first-commit problem. Removing a file from the newest unpushed commit is a two-command fix; removing it from older history is a rewrite. Decide where the binary belongs before you add it, and the rewrite never becomes necessary. If a large asset only needs to travel with a particular release, attach it to that release; if the file must be versioned alongside the code, use Git LFS. Either route keeps the regular Git history small.

Dependencies and large SQL dumps do not belong in the repository; use a package manager or a file-sharing service, and remember that Git is a version control system rather than a backup service. If a giant file was added in the most recent commit and that commit has not been pushed, remove it from the index and amend the commit:

```bash
git rm --cached GIANT_FILE
git commit --amend -CHEAD
```

That recipe handles only the most recent unpushed commit. If the file sits in older commits, the change needs history rewriting, and GitHub recommends `git filter-repo` for that job.

## Put special files where GitHub reads them

Several files only work from specific paths, and most of them only on the default branch. Templates created on another branch are not available for collaborators to use, so a template parked on a side branch is invisible in practice. Put the special files on the default branch from the start. The leading dot in `.github` makes it a hidden directory, which many file browsers skip by default; GitHub still reads it.

Issue templates live on the default branch in the hidden `.github/ISSUE_TEMPLATE` directory. A Markdown template needs valid YAML front matter with `name:` and `about:` keys; YAML front matter is the small metadata block between two `---` lines at the top of the file. An issue form uses a `.yml` file with valid `name:` and `description:` keys. The template builder can commit an issue template to the default branch and adds the required front matter for you, and a `config.yml` file in the same directory customizes the template chooser that contributors see when they start a new issue.

A minimal Markdown issue template looks like this:

```markdown
---
name: Bug report
about: Report something that is broken
---

Describe what happened and what you expected.
```

The `name:` and `about:` keys are the required metadata, and the text after the closing line is the body a contributor sees. Only the exact directory names work: a misspelled `.github/ISSUE_TEMPLATE` or `.github/workflows` path is just an ordinary folder to GitHub.

Pull request templates also must live on the default branch. GitHub reads them from the repository root, the `docs` directory, or the hidden `.github` directory, and the file name is not case sensitive and may end in `.md` or `.txt`. A common choice is `.github/pull_request_template.md`.

GitHub Actions workflow files must live in `.github/workflows`, with a file name ending in `.yml` or `.yaml`. Actions is GitHub's automation system; a workflow file defines jobs GitHub runs, such as tests or builds. A workflow file in the wrong place is only text to GitHub.

Beyond those paths, GitHub does not enforce a source layout. Here is a plain layout that keeps the GitHub-read files easy to find and the rest boring:

```text
my-project/
  README.md
  LICENSE
  .gitignore
  .github/
    ISSUE_TEMPLATE/
      bug.yml
    workflows/
      ci.yml
    pull_request_template.md
  docs/
    architecture.md
  src/
  tests/
```

Treat the `src/` and `tests/` lines as a convention to adapt, not a requirement from GitHub. The paths under `.github` are the ones that change behavior. If your language or framework has a standard layout, follow that and keep the special files where this section puts them.

## Turn on the free security defaults and push the first commit

Security switches are easier to enable before other people start watching the repository. GitHub's best-practices page puts Dependabot alerts, secret scanning, push protection, and code scanning at the top of its checklist, and notes that these are available for free on public repositories. Dependabot alerts flag vulnerable dependencies, secret scanning looks for credentials and other secrets in a repository, push protection stops a detected secret before it lands, and code scanning analyzes code for vulnerabilities. The security quickstart is the linked starting point for securing a repository.

Add a `SECURITY.md` file with instructions for reporting a vulnerability, and turn on private vulnerability reporting so those reports stay private. The value of `SECURITY.md` is that it gives a researcher a route that does not start with a public issue. Private vulnerability reporting adds a private channel inside GitHub for the same conversation, so the report can be discussed and fixed before details spread.

On a private repository the same features are worth a look, but access control matters more: GitHub's docs recommend strong access controls, multi-factor authentication (a second login check beyond a password), and regular audits for private repositories. The fetched docs describe these features without a click-by-click menu path, so confirm the exact labels on the repository's Code security settings page in the current interface before publishing steps [?].

With security sorted, make the first commit. GitHub's quickstart uses this sequence:

```bash
echo "info about this project" >> README.md
git status
git add README.md && git commit -m "Add README"
git push --set-upstream origin HEAD
```

`git status` shows what is untracked or staged, and the quickstart's documented output for a fresh repository with a new README looks like this:

```text
Untracked files:
  (use "git add <file>..." to include in what will be committed)
	README.md

nothing added to commit but untracked files present (use "git add" to track)
```

`git add` stages changes for the next commit, `git commit` records the snapshot with a message, and `git push --set-upstream origin HEAD` sends the commit to GitHub while setting the upstream branch. Once the push succeeds, the repository exists on GitHub with its history attached. The quickstart's `echo` line is a placeholder so there is something to commit; in a real repository, start with your actual README, add the files from the layout above, and write a commit message that says what changed.

Finally, open the community profile page on a public repository. GitHub checks for a README, a code of conduct, a license, and contributing guidelines in supported locations, and it labels each item "Added" or "Not added yet."

A code of conduct is the document that sets expectations for behavior in project spaces, and a contributing guide explains how to propose changes and report problems. Issue templates count toward the checklist only when they sit in `.github/ISSUE_TEMPLATE` with valid metadata. Maintainers can click "Add" beside a missing item to draft and submit the file from the page, which saves finding the right path by hand.

If the profile shows gaps you did not intend, fill them before announcing the repository. Open the community profile, click "Add" beside the first missing item, and repeat until the list matches what you meant to ship.

## Further reading

- [Best practices for repositories](https://docs.github.com/en/repositories/creating-and-managing-repositories/best-practices-for-repositories): The short official checklist covering the README, security features, branching rules, and LFS files.

- [About the repository README file](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-readmes): Every README rule on one page.

- [Licensing a repository](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/licensing-a-repository): Why no license means all rights reserved, and how GitHub detects a license file in practice.

- [About large files on GitHub](https://docs.github.com/en/repositories/working-with-files/managing-large-files/about-large-files-on-github): The size limits, plainly.

- [About issue and pull request templates](https://docs.github.com/en/communities/using-templates-to-encourage-useful-issues-and-pull-requests/about-issue-and-pull-request-templates): The exact paths and default-branch rules for issue templates, pull request templates, and more.

- [Quickstart for securing your repository](https://docs.github.com/en/code-security/getting-started/quickstart-for-securing-your-repository): The security features to enable first.
