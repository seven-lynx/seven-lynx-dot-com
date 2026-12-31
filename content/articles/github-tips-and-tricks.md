---
title: "GitHub tips and tricks"
slug: "github-tips-and-tricks"
summary: "Documented GitHub habits that remove repeated work: keyboard shortcuts, precise search queries, issue and pull request templates, saved replies, sub-issues, issue links, auto-merge, and a few CLI aliases."
published: "2026-12-22"
updated: "2026-12-22"
featured: "false"
tags: [github, productivity, cli]
reading_time: "17"
table_of_contents: "true"
---

## Overview

Most GitHub tips arrive as a list of fifty shortcuts and the suggestion that you have been using the site wrong, usually delivered by a stranger with a course to sell. The ones worth keeping are smaller: a shortcut or query that deletes a repeated action. I picked the items here from official GitHub Docs and the local `gh` help output so every command and shortcut can be checked, because a tip you cannot verify is just a rumor with good lighting.

The shortlist covers keyboard shortcuts and search qualifiers, plus templates, saved replies, sub-issues, issue links and auto-merge, and a few CLI habits. Each section names what the feature does and where it lives, because a shortcut with no address is a scavenger hunt. Where a feature is in public preview, I say so, because a preview can change under you; slash commands are the one in this article that carries that warning.

Some adjacent topics are outside this list on purpose. Browser extensions, third-party apps, GitHub Copilot, Actions workflow authoring, and organization administration all have their own documentation. A browser extension's trick is not a GitHub tip, no matter how many people put it in a slide deck. If a feature is not in the official docs or in `gh` help, it does not appear here, no matter how clever it looked in a video.

The article ends with five actions to try this week. Pick the ones that replace a keystroke you already make; a tip only counts once it has removed some work from your day, which means most lists are really just documents of things someone once found interesting.

## Keyboard shortcuts and the command palette

Typing `?` on any GitHub page opens a dialog that lists the keyboard shortcuts for that page. That dialog is the real documentation: the list changes with the page, so you do not need to memorize a poster, which is good because the poster is usually printed in a font size intended for a courtroom. Site-wide, `s` or `/` focuses the search bar, `t` opens the file finder, a quick jump to a file within a repository, and `g n` goes to notifications.

Repository shortcuts start with `g` followed by the tab letter. The docs list `g c` for the Code tab, `g i` for Issues, `g p` for Pull requests, `g a` for Actions, `g w` for Wiki, `g g` for Discussions, and `g s` for the Security and quality tab. On an issue or pull request list, `Ctrl+/` (Windows and Linux) or `Command+/` (Mac) focuses the search bar.

The letters follow the tab names closely enough to be memorable: `c` for Code, `i` for Issues, `p` for Pull requests, and so on down the list. The docs show Mac variants with `Command` or `Option` in place of `Ctrl` or `Alt`; the `?` dialog shows the keys for the machine you are on, which is the safer reference when the two disagree, and they will disagree with the confidence of a customer service robot.

The command palette is a keyboard-driven menu of GitHub pages and commands, a tiny launcher that makes your keyboard feel like it finally learned to read your mind. Press `Ctrl+K` or `Ctrl+Alt+K` on Windows and Linux; on Mac press `Command+K` or `Command+Option+K`. Either combination opens the palette; use the Alt or Option variant while editing Markdown. The palette can jump to top-level pages, run commands, and switch themes, and the Accessibility section of user settings lets you customize its shortcut.

The docs also list a direct shortcut for sub-issues: `Alt+Shift+c` on Windows and Linux, or `Option+Shift+c` on Mac, opens the new sub-issue form. I would learn the `?` dialog, `Ctrl+K`, and `t` first. Those three cover page help, file lookup and navigation, and the rest can wait until a task asks for it, like every other shortcut in every other program you have ever opened.

Shortcuts stick when you attach them to a click you already make. Open the `?` dialog on the page where you are working, pick one shortcut from that page's list, and use it for a day, which is the most boring study method in the world and also the only one that works. The `g` combinations are two presses: press `g`, then the tab letter. The palette covers the commands you run only occasionally, so you do not need a separate memorized key for each of them.

## Search qualifiers that answer real questions

GitHub search accepts qualifiers, keywords with a colon that filter a query, which is a fancy way of saying you can stop scrolling and start asking. `author:nat` limits results to one specific author, `author:@me` means yourself, `is:issue` restricts results to issues, and `is:pr` restricts results to pull requests. The syntax also supports `NOT` and quoted phrases, and search is not case sensitive. Quote a multi-word label, as in `label:"in progress"`, or the spaces will split it and scatter your query to the four winds.

Issue and pull request search adds qualifiers for state and people, and for where text matches. `is:open` and `is:closed` filter by state; `in:title` and `in:body` limit where the text matches; `label:"help wanted"` requires a label and `-label:bug` excludes one. Other documented pieces include `mentions:USERNAME`, `commenter:@me`, `assignee:*`, `team:ORG/TEAM`, `status:"In progress"`, `no:status`, and `-status:Backlog`.

Combining qualifiers turns the search bar into a small to-do list, one that does not judge you for avoiding it. Here are four starting queries, each assembled from documented qualifiers: `is:pr is:open review-requested:@me` finds pull requests waiting for your review; `is:issue is:open assignee:@me` finds issues assigned to you; `author:@me is:pr is:open` finds your open pull requests; and `label:"good first issue" is:open is:issue` finds starter issues.

Qualifiers also make old work findable, which is useful when your memory of last month resembles a fog with a login screen. `author:@me` narrows to things you opened, `commenter:@me` finds conversations you joined, and `mentions:USERNAME` finds places someone named that user. Add `is:open` to show only work that is still open. Because search ignores case, `label:"Help Wanted"` and `label:"help wanted"` behave the same; quoting still matters when a label has spaces.

A query does not need to be clever. Start with the state you want, add the relationship (`review-requested:@me` or `assignee:@me`), and add one qualifier to narrow the list. If the results are too small, remove the last qualifier; if they are too large then add `in:title` or a label filter. That loop is faster than memorizing every qualifier in the docs, and it survives the next time the docs add another one, which they will.

The CLI can run the same kind of query from a terminal. The GitHub CLI quickstart lists `gh search prs --review-requested=@me --state=open`, `gh issue list --assignee "@me"`, `gh issue list --author monalisa`, `gh pr list --author "@me"`, and `gh pr list --label LABEL-NAME`. Use the web query when you want the browser, and the CLI when you are already in a shell, which for some of us is always.

The list search field on an issue or pull request page takes the same qualifiers. On Windows and Linux the key is `Ctrl+/`, while `Command+/` fills the same role on Mac. Either one puts the cursor there from the keyboard, saving you a mouse trip and a small amount of your soul.

Labels are the other half of a useful query. A label filter is easy to type once the label exists, so keep labels few and reuse them instead of inventing a new one for every task. Anyone with write access can create labels, which means a repository can collect near-duplicates if nobody prunes them; a query with `-label:` is one way to see which labels are still worth keeping.

Labels deserve one small note. Every new repository comes with default labels, and anyone with write access can edit or delete them and create new ones; the exact default set was not verified on a freshly created repository here [?]. Issues carrying the `good first issue` label populate the repository's contribute page, so that label is worth using on starter tasks, unless your goal is to keep beginners away.

## Templates, saved replies, and slash commands

Issue templates standardize the information people include when they open an issue, the difference between a bug report and a mystery novel with no ending. They live on the repository's default branch in the hidden `.github/ISSUE_TEMPLATE` directory. A Markdown template needs valid YAML front matter with `name:` and `about:` keys, where YAML front matter is the metadata block between `---` lines at the top of the file. An issue form is a `.yml` file with valid `name:` and `description:` keys.

A `config.yml` file in the same directory customizes the template chooser, the menu contributors use to pick a template. The template builder can commit a template to the default branch and automatically adds the required YAML front matter for you, which is the closest thing GitHub has to a form that fills itself out. A minimal Markdown issue template looks like this:

```markdown
---
name: Bug report
about: Report something that is broken
---

Describe what happened and what you expected.
```

Pull request templates follow the same default-branch rule. GitHub reads them from the repository root, the `docs` folder, or the hidden `.github` directory; the file name is not case sensitive and may end in `.md` or `.txt`. Templates created on another branch are not available for collaborators to use, so create them on the default branch, where GitHub actually looks instead of merely admiring them from a distance. A short pull request template like the one below is enough:

```markdown
## What changed

## Why

Closes #
```

The paths are the part people get wrong, so here is the short version, a map for a territory that has swallowed better developers than you and me. Issue templates live under `.github/ISSUE_TEMPLATE`, the chooser config lives beside them, and the pull request template goes in the root, `docs`, or `.github`.

A Markdown issue template whose front matter lacks a valid `name:` or `about:` key does not meet the documented requirements, so keep the opening block intact, because a missing key turns a template into a decorative text file. A template with ten required fields is a form; a template with two prompts is a conversation, so keep the required metadata and add only the questions you need to reproduce and fix the problem.

Templates handle what contributors send you, while saved replies and slash commands handle what you send back. Keep the jobs separate: the template asks for the details you need to reproduce a problem, and the saved reply tells the person what happens next. Mixing the two produces forms nobody wants to fill out, which is a reliable way to make sure nobody does.

Saved replies solve the other kind of repetition. A saved reply is a stored response you insert into a comment; it belongs to your personal account, works in issues, pull requests, and discussions, and works across repositories and organizations. You can keep at most 100 saved replies, and GitHub provides a built-in "Duplicate issue" reply. That ceiling is generous for normal use and small enough that it is worth deleting replies you no longer type, since a saved reply you never send is just a sentence in a filing cabinet.

Because saved replies belong to your personal account, they follow you across repositories and organizations; a teammate does not inherit them automatically. That makes them a personal vocabulary of responses rather than a shared team macro, which is either a privacy feature or a reason the team's answers drift apart. In a comment, `/saved-replies` inserts one of your stored replies, and `%cursor%` inside that reply marks where the text cursor lands, so put the placeholder where you need to edit a name or a date.

Slash commands insert formatted pieces into a comment from the keyboard. They work in issue, pull request, and discussion descriptions and comments where supported, and they are in public preview and subject to change, which is GitHub's way of saying "enjoy it while it lasts."

The documented commands are `/code` for a code block, `/details` for a collapsible section, `/saved-replies` for inserting a saved reply, `/table` for a Markdown table, and `/template` for choosing an issue or pull request template. In `/saved-replies`, `%cursor%` marks where the cursor lands after insertion. Because these are preview features, check that they still exist before building a habit around them, because a habit is a terrible thing to build on a preview.

Slash commands are text expansion for Markdown. `/code` inserts a code block so you do not have to type the fences, `/details` wraps a long log in a collapsible section, and `/table` starts a Markdown table. They save a little typing rather than changing what a comment can contain; if a preview command disappears, the comment you typed by hand still works, which is the dependable, boring miracle of plain text.

## Task lists and sub-issues

Task lists use Markdown checkboxes: `- [ ]` for an open item and `- [x]` for a completed one. In a comment on GitHub they render as checkboxes, and a task that references an issue, pull request, or discussion unfurls with that item's title and state, a hyperlink that learned to gossip. You cannot create tasklist items in a closed issue or an issue with linked pull requests. The boxes are for quick checklists inside a conversation.

```text
- [ ] Write the migration notes
- [ ] Add the upgrade test
- [ ] Close the tracking issue when the pull request lands
```

That snippet in an issue or pull request comment renders as three checkboxes. Each line can reference an issue, pull request, or discussion; GitHub unfurls the reference with its title and state, so the checklist doubles as a set of links. Keep checklists short enough to scan, because a comment with thirty boxes is a spreadsheet that lost its columns and its will to live.

Tasklist blocks are marked retired in the docs, which point to a 2025-02-18 changelog and name sub-issues as the replacement. The exact scope of the retirement was not verified beyond that docs note, so treat tasklist blocks as legacy before building a process on them [?], unless you enjoy building on a trapdoor.

Sub-issues break larger work into tasks that can themselves have sub-issues, a fractal bureaucracy that is somehow useful. A parent issue supports up to 100 sub-issues, with up to eight levels of nesting. Create one from the parent issue with the "Create sub-issue" control, or press `Alt+Shift+c` on Windows and Linux or `Option+Shift+c` on Mac. Treat those numbers as ceilings rather than targets; a parent with a hundred children is a plan that escaped its author and possibly joined a cult.

Each sub-issue is an issue in its own right, with its own title, its own description, and its own discussion, so a large task can move through labels and assignments without turning the parent into a wall of comments. Use a task list for a quick checklist inside one comment, and use sub-issues when each task needs its own assignee and status, and its own discussion thread, which is the point where a checkbox stops being enough.

Task lists are best for a shared definition of done inside one comment, because every reader sees the same boxes. They are not a project plan: there is no owner or status on a checkbox, so when a task needs either, promote it to a sub-issue. The shortcut and the Create sub-issue control make that promotion cheap, which is the only time in project management anything is cheap.

## Link the issue, then let auto-merge do the waiting

A pull request can close an issue automatically when its description or commit message carries a closing keyword, which is GitHub's version of a door that locks itself behind you. The documented keywords are `close`, `closes`, `closed`, `fix`, `fixes`, `fixed`, `resolve`, `resolves`, and `resolved`. The syntax is `Closes #10` for an issue in the same repository, or `Fixes octo-org/octo-repo#100` for another repository; when several issues are linked, give each one the full syntax. A pull request can link up to 10 issues, and an issue can link up to 10 pull requests.

The syntax is recognized in the pull request description and in commit messages; the docs' examples put it in the description, which is also where a reviewer will look before merging, assuming the reviewer looks at anything. When you have more than one issue to close, put each keyword on its own line:

```text
Closes #10
Closes #11
```

Each linked issue needs the full syntax; the docs note that multiple issues are not handled by a shorthand, so there is no shorthand trick waiting to save you.

One rule catches people, and it catches them with the reliability of a bear trap: closing keywords are interpreted only when the pull request targets the repository's default branch. If the pull request targets a different branch, the keywords are ignored and merging has no effect on the issues, leaving you to explain to your team why the issue is still open. Put the keyword in the body and check the base branch. When the linked pull request merges into the default branch, the linked issue closes automatically.

Draft pull requests pair naturally with auto-merge. A draft cannot be merged, and code owners are not requested automatically to review one until it is marked ready. Auto-merge waits for all required reviews and status checks to pass, then merges the pull request for you, a patient butler who only works when every inspector has signed off.

It must be enabled for the repository, and it is disabled if someone without write permission pushes new changes to the head branch or if the base branch is switched. The CLI exposes the option as `gh pr merge --auto`.

Auto-merge is a repository setting before it is a pull request option. If the setting is off, the command has nothing to queue; if a draft is still marked as a draft, it cannot merge; if someone without write permission pushes to the branch or the base branch changes, the queued merge is disabled. Check those conditions before you walk away from a pull request you expect to land on its own, because a merge you assume happened is a merge that will politely wait forever.

Draft pull requests are the other half of the pair. Open a draft when the code is not ready, or when you want early feedback before the checks finish; a draft cannot be merged, so nobody can land it by reflex. Mark it ready when you want review, and then switch on auto-merge if the required checks and reviews should finish the job without you, which is the whole point of owning a machine.

The combination I use: put `Closes #123` in the pull request body, open it as a draft while the work moves, mark it ready when it is done, and turn on auto-merge so it lands when the requirements pass. That removes the refresh-and-merge step, which is the part of the workflow most likely to go stale and the part most likely to make you refresh a page at midnight. It also means the issue closes itself at the moment the change lands, provided the default-branch rule is satisfied.

## GitHub CLI habits that stick

Use `gh`, the GitHub CLI, because clicking through a website to do the same thing you did yesterday is a hobby for people with unlimited time. `gh status` shows details of your current work across repositories you are subscribed to. `gh repo view OWNER/REPO` shows a repository's description and README, and adding `--web` opens it in the browser. `gh repo clone OWNER/REPO` clones the repository instead of reaching for the website.

`gh pr create` supports `--draft`, `--fill` to use commit information for the title and body, `--fill-first`, `--fill-verbose`, `--label`, `--reviewer`, `--template`, and `--web`. `gh pr checks --watch` watches the checks until they finish, and `--fail-fast` exits watch mode on the first failure it sees. `gh pr merge --auto` queues a merge once checks and reviews pass.

Aliases turn the flags you repeat most often into short commands that are easy to remember. `gh alias set prd "pr create --draft"` defines `gh prd`, and `gh config set editor "code -w"` sets the editor for commands that open one. `gh auth switch` switches between accounts on the same platform. The help system is uniform: append `--help` to any command or subcommand, as in `gh issue create --help`, which answers every time, unlike your team's chat.

The help output is the reference to reach for when a flag is not covered in this article. Run `gh --help`, then `gh pr create --help`, `gh pr checks --help`, or `gh pr merge --help` to see the flags your installed version supports. A one-line example is easier to trust when you have read the list beside it, and the list is the thing that changes between releases, usually without writing to tell you.

For the common case of a draft pull request whose commits already explain the change, `gh pr create --fill --draft` combines the two flags. The `--fill-first` and `--fill-verbose` variants are also listed in the help output. A watcher and a queue flag complete the set: `gh pr checks --watch`, then `gh pr merge --auto`.

I would cap aliases at three. A shell full of aliases you forgot you created is a museum, not a tool, and the exhibits all look like something you typed at midnight. Check flags against the release you install: the local tool used for this research was version 2.92.0 while the latest release was 2.108.0, so confirm the flags in this section on the newer build before quoting output [?]. Exact `gh status` and `gh search` output was not captured here.

### Try five this week

The list is long and nobody remembers a list, including the person writing this one. Pick five actions, do them once, and see which one changed your day. None of these takes more than a minute:

- Open the command palette with `Ctrl+K` or `Command+K` and jump to one page; the point is to stop hunting through bookmarks for a page you already know, like a raccoon rooting through a recycling bin of your own making.

- Run `is:pr is:open review-requested:@me` or `gh search prs --review-requested=@me --state=open`, then bookmark or alias whichever fits your morning triage, which is a nicer word for the part of the morning where you stare at pull requests.

- Add one issue template in `.github/ISSUE_TEMPLATE` with `name:` and `about:` in its front matter so reports arrive with the details you need, instead of a single paragraph that begins "it does not work."

- Save one reply for the comment you type most often; the 100-reply cap leaves plenty of room when you keep only the winners.

- Create one alias, such as `gh alias set prd "pr create --draft"`, so your most common draft pull request is one short command and not a ceremony.

On Friday, keep the action you used more than once and drop the rest. A tip only counts once it has replaced a keystroke that you were already making every day anyway. If you adopt only one item, make it the search query; it pays out every morning, and it does not require you to remember a shortcut while your hands are busy. None of these needs a new tool or an integration; they are already on the pages and in the CLI you installed.

## Further reading

- [Keyboard shortcuts](https://docs.github.com/en/get-started/accessibility/keyboard-shortcuts): The full shortcut tables per page and the `?` dialog behavior.

- [GitHub Command Palette](https://docs.github.com/en/get-started/accessibility/github-command-palette): Command palette shortcuts and customization.

- [Searching issues and pull requests](https://docs.github.com/en/search-github/searching-on-github/searching-issues-and-pull-requests): The qualifier reference behind every search query you will write to find your work.

- [About saved replies](https://docs.github.com/en/get-started/writing-on-github/working-with-saved-replies/about-saved-replies): Saved replies and their limit.

- [About issue and pull request templates](https://docs.github.com/en/communities/using-templates-to-encourage-useful-issues-and-pull-requests/about-issue-and-pull-request-templates): Exact template paths, file types, the default-branch rule, and which extension works.

- [GitHub CLI quickstart](https://docs.github.com/en/github-cli/github-cli/quickstart): The first commands to learn.
