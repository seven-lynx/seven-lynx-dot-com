---
title: "PowerShell for Windows automation"
slug: "powershell-practical-guide"
summary: "Use PowerShell objects, functions, scheduled tasks, PSScriptAnalyzer, and Pester to automate Windows tasks safely."
published: "2026-12-22"
updated: "2026-12-22"
featured: "false"
tags: [powershell, windows, automation]
reading_time: "15"
table_of_contents: "true"
---

## Overview

PowerShell is "a cross-platform task automation solution" and it is three things wearing one trench coat: a command-line shell; a scripting language; a configuration management framework (S1). It runs on Windows and on Linux and macOS. What separates it from the text shells most people learn first is the data model. "Unlike most shells that only accept and return text, PowerShell accepts and returns .NET objects" (S1). A .NET object is a structured value with named properties and methods, produced by the .NET runtime that PowerShell is built on.

That one difference changes how you write automation. You do not cut fields out of a line of text with a regex and hope a filename never contains a space. You ask for the property you want and pipe the object to the next command. I have parsed enough column-aligned output to know that hope is not a data type.

"All inputs and outputs are .NET objects. No need to parse text output to extract information from output" (S1). Built-in support exists for CSV and JSON and XML through `ConvertFrom-Csv`, `ConvertFrom-Json` and `ConvertTo-Xml` (S1), so the object survives the trip to and from files.

To follow along you need a Windows machine with PowerShell 5.1, which is what the captured commands used, and optionally a PowerShell 7 install for the cross-platform checks (S11).

You do not need a background in .NET to use the pipeline. The word object sounds abstract until a command prints properties by name; the examples below use objects you already recognize, such as the operating system and a list of numbers.

On this writing machine, Windows 11 Pro reports OS version 10.0.26300 and `PSVersion 5.1.26100.10248` with `PSEdition Desktop` (S11). `pwsh` is not installed, and the CurrentUser execution policy is `RemoteSigned` (S11). Those details matter because Windows ships one PowerShell and expects you to install the other, which is like a restaurant handing you a fork and pointing at the hardware store. By the end of this article you should be able to read and write a small script, pipe objects through it, schedule it, and check it with a static analyzer and a test file.

PowerShell runs commands interactively and runs saved scripts the same way. A script is a text file of commands; when a pipeline is worth typing a second time, saving it as a `.ps1` file and giving it parameters is the next step. The rest of this guide follows that path from a one-line pipeline to a tested script.

This guide covers versions and execution policy; objects and the pipeline; functions; scheduled tasks; PSScriptAnalyzer; Pester; safety habits; and the places where the evidence stops. It does not cover WinRM remoting in depth, DSC, module publishing, Azure automation or credential vault design. The commands were run or quoted on 2026-12-22; PowerShell 7 behavior was not tested locally because `pwsh` was not installed on this machine [?].

## Pick your PowerShell

Windows ships Windows PowerShell 5.1 as an OS component. "Windows PowerShell is a component of the Windows operating system and is subject to the Windows support lifecycle" (S2). PowerShell 7 is the cross-platform line and installs separately. I would leave 5.1 in place and install 7 beside it; the two have separate version numbers and separate lifecycles (S2). Installing 7 does not remove 5.1; the two live side by side [I].

Run `$PSVersionTable` first when a script behaves differently on two machines. The table prints the edition and version for the engine in front of you, and the local sample shows `PSEdition Desktop` (S11). Checking it before debugging a pipeline saves a round of guessing about which PowerShell answered. On this machine `pwsh` was not found, which is why every command here uses the built-in Windows PowerShell 5.1 syntax unless the text says otherwise (S11).

Both lines share the same cmdlet names and object model, but they have separate version numbers. A script that relies on 7-only behavior will fail on 5.1; this machine had no `pwsh` binary, so those checks were not run locally [?].

Version labels move like a raccoon that found the espresso machine, and the Microsoft lifecycle page is still reading the menu. The Support Lifecycle page updated 2026-09-09 lists PowerShell 7.5.11 as current Stable, PowerShell 7.6.6 as current LTS, PowerShell 7.4.20 as previous LTS supported until 10-Nov-2026, and 7.7-preview.3 as preview (S2).

The GitHub releases feed accessed 2026-12-22 lists v7.7.1 and v7.6.11, both published 2026-12-08, plus v7.7.0 published 2026-11-10 (S3). I read the mismatch as the docs page trailing the release feed, so treat 7.6 as the LTS line and 7.7 as the newest stable line, then check the lifecycle page before you pin a patch version [?]. When a script pins a version, record the date you checked both pages.

```powershell
$PSVersionTable
Get-ExecutionPolicy -List
```

```text
PSVersion=5.1.26100.10248
PSEdition=Desktop
OS=Microsoft Windows NT 10.0.26300.0
pwsh=not found
ExecPolicy=RemoteSigned
```

The captured output collects the version and edition, the OS name and the execution policy in five lines (S11).

Execution policy is the most confidently misunderstood safety setting in Windows. Microsoft's doc says the execution policy "isn't a security boundary" and calls it "defense in depth" (S4). It also notes that a user can bypass a policy by typing the script contents at the command line when they cannot run a script (S4). Picture a bike helmet bolted to a lamppost: it is there to make a point about care, and it will not stop a truck.

Scopes are local computer, current user, and a particular session; the session policy lives only in memory (S4). Values include `AllSigned`, `Bypass` and `RemoteSigned`. Enforcement happens only on Windows; on other systems the policy is `Unrestricted` and cannot be changed, and behavior matches `Bypass` because Windows Security Zones do not exist there (S4).

On this machine the policy list printed `CurrentUser RemoteSigned` and marked every other scope `Undefined` (S11). Setting CurrentUser scope is enough for your own scripts and does not change the machine for other users. The documented scopes are the local computer, the current user and the current session; the session value disappears when that session ends (S4). If you copy a script to another machine, expect its policy to differ.

```text
        Scope ExecutionPolicy
        ----- ---------------
MachinePolicy       Undefined
   UserPolicy       Undefined
      Process       Undefined
  CurrentUser    RemoteSigned
 LocalMachine       Undefined
```

The Linux and macOS story is different. There the policy defaults to `Unrestricted`, cannot be changed, and behaves like `Bypass` because Windows Security Zones do not exist (S4).

## Objects and the pipeline

A cmdlet is one named command, written verb-noun, such as `Get-CimInstance`. Think of it as a sentence with a verb so the shell knows what you want done and a noun so it knows what to do it to. It produces objects, and the pipeline passes those objects to the next command instead of converting them to text.

The canonical example on Windows starts with `Get-CimInstance Win32_OperatingSystem`. The docs say `Get-CimInstance` "gets the CIM instances of a class from a CIM server"; it is available only on Windows and uses local WMI when no `ComputerName` or `CimSession` is given (S7).

CIM is the query interface; WMI answers it locally, which is two acronyms for one chore and very much the Windows way of saying good morning. `Get-CimInstance` comes from the `CimCmdlets` module, version 1.0.0.0 on this machine, and that is the module that answers the call (S11). Running `Get-Command Get-CimInstance | Select-Object Name,Version,Source` printed a name of `Get-CimInstance`, a version of `1.0.0.0` and a source of `CimCmdlets` (S11). That check saves you from debugging the wrong module, which is a hobby nobody needs.

```text
Name    : Get-CimInstance
Version : 1.0.0.0
Source  : CimCmdlets
```

```powershell
Get-CimInstance Win32_OperatingSystem | Select-Object Caption,Version,OSArchitecture | Format-List
```

That command printed `Caption : Microsoft Windows 11 Pro`, `Version : 10.0.26300` and `OSArchitecture : 64-bit` on this machine (S11). The command names describe the work: `Get-CimInstance` returns the object, `Select-Object` picks properties, and `Format-List` prints each property on its own line for a human. Swap `Format-List` for `Format-Table` when you want columns. Pipe the object to `Get-Member` when you do not know which properties exist; it shows the type and members instead of guessing.

`Get-Member` is the inspection half of the pipeline. Send any object to it and it prints the type with its properties and methods, so you can learn the field names before you put them in `Select-Object`. It is the difference between reading the label on a jar and licking the jar to find out what is inside.

Print the same object for a machine. `ConvertTo-Json` turns the object into JSON, the text format that most automation tools accept. On this machine, a five-item list of objects produced `[{"N":1,"Square":1},{"N":2,"Square":4},{"N":3,"Square":9},{"N":4,"Square":16},{"N":5,"Square":25}]` with `-Compress` (S11). The command built each item with `ForEach-Object` and `[pscustomobject]`.

```powershell
$items = 1..5 | ForEach-Object { [pscustomobject]@{ N=$_; Square=$_*$_ } }
$items | ConvertTo-Json -Compress
```

A round trip through JSON turns objects into text and back. The values you get after `ConvertFrom-Json` have whatever names and types the JSON carried, so inspect the result once before parsing it further.

`Select-Object`, `Sort-Object`, `Where-Object` and `ForEach-Object` are the four you will use most. `Where-Object` filters; `Sort-Object` orders; `ForEach-Object` runs a script block per item; `Select-Object` chooses properties or a count. None of them parses text; each receives objects and returns objects. When a command prints a formatted table, remember that the formatting is for you and the object is still upstream.

Common parameters are the second tool for inspecting behavior. They include `Verbose`; `Debug`; `ErrorAction`; `ErrorVariable`; `WarningAction`; `InformationAction`; `OutVariable`; `PipelineVariable` (S9). They are available on any cmdlet and on advanced functions that use `CmdletBinding` or `Parameter` (S9). `OutVariable` lets you capture the output while still seeing it, which is handy when you want to inspect an object without rewriting the pipeline.

Common parameters are a small contract: a command that accepts `-ErrorAction` handles errors the same way as every other command that accepts it, so a script does not need custom error plumbing per cmdlet (S9).

## Write a reusable function

A function turns a pipeline into a named command you can call again. Microsoft's PowerShell 101 guidance says to use "a Pascal case name with an approved verb and a singular noun" and to run `Get-Verb` for the approved list (S8). It also says to avoid "aliases and positional parameters" in reused code, format for readability and not hardcode values (S8). That is a compact style guide: `Get-Square` beats `gs` or `squares`. Every variable called squares you have ever pasted into a terminal should be embarrassed.

Functions can be added to a script module placed in a `$env:PSModulePath` location and then called without locating the saved file (S8). A script module is one or more `.psm1` files that export functions; the module path is the list of directories PowerShell searches. `PowerShellGet` ships with PowerShell 5.0 and higher (S8), so you can install modules without a separate download. For a single-machine script, a `.ps1` file works; move the function into a module once other scripts need it.

Here is a small function that returns one object per item. The pack recommends this shape: `[CmdletBinding()]`, a mandatory `[string]` parameter and one output object per item. I have not run this exact function on the writing machine, so treat it as a template to test [?].

```powershell
function Get-Square {
    [CmdletBinding()]
    param(
        [Parameter(Mandatory)]
        [int]$Count
    )

    foreach ($n in 1..$Count) {
        [pscustomobject]@{ N = $n; Square = $n * $n }
    }
}
```

`[CmdletBinding()]` is what makes common parameters such as `-ErrorAction` available to the function (S9). The `param()` block declares the inputs; `Mandatory` makes PowerShell prompt when you omit `-Count`. The `foreach` loop emits a `[pscustomobject]` for each number in the range, and the pipeline collects them. A function that writes text with `Write-Host` does not send objects downstream; returning objects keeps the caller in the object model.

Parameters also document the function for whoever calls it. Use a type such as `[string]` or `[int]` where the value must be one kind of data, and add `[Parameter(Mandatory)]` so an empty call fails at the prompt instead of inside the loop. Read the function later and the parameter block should tell you what it needs before you read the body.

Use `Get-Verb` to pick a verb that exists in the approved list. Dropping aliases and positional parameters is a deliberate readability choice: a reader on another machine may not share your profile aliases, and a parameter name documents intent at the call site. If a value appears twice in the function, make it a parameter instead. That advice also makes the function testable, which is the next section but one.

Use an approved verb because the list is the vocabulary the community searches; a singular noun keeps a function that returns many objects readable at the call site (S8).

## Files, JSON, and scheduled tasks

The object pipeline reaches files through conversion cmdlets. `ConvertTo-Json` serializes an object, and `ConvertFrom-Json` reads JSON text back into objects; `ConvertFrom-Csv` and `ConvertTo-Xml` cover the other two formats the overview names (S1). A common pattern builds objects, exports JSON and imports it later. The `-Compress` switch produces the compact one-line output shown earlier; omit it when a person needs to read the file. Pick the format the receiving tool understands; the output looks different in each one.

```powershell
$items = 1..5 | ForEach-Object { [pscustomobject]@{ N=$_; Square=$_*$_ } }
$items | ConvertTo-Json | Out-File .\items.json
$readBack = Get-Content .\items.json -Raw | ConvertFrom-Json
```

The pack captures the `ConvertTo-Json` output; the file write and read-back lines were not run when this was written [?]. Check the result on your machine before wiring the file into a scheduled task.

Exports stay objects all the way down.

The scheduled task stores the definition; the XML export is the copy you can diff between machines.

Scheduled tasks are where an object pipeline turns into something Windows runs without you, like a Roomba that only knows one route. `Register-ScheduledTask` "Registers a scheduled task definition on a local computer" (S6). Its parameter sets accept `-Action`; `-Trigger`; `-Principal`; `-User`; `-Password`; `-TaskName`; `-TaskPath`; `-Description`; `-Settings`; `-RunLevel`; `-Force` (S6). The cmdlet comes from the `ScheduledTasks` module that ships with Windows. On this machine, `New-ScheduledTask`, `Get-ScheduledTask`, `Enable-ScheduledTask`, `Disable-ScheduledTask` and `Export-ScheduledTask` are available (S11).

A task definition has three parts: an action, a trigger and a principal. The cmdlet can also take a name and a description, plus settings and a run level. The local module check means you can create a task, inspect it, toggle it and export it without opening the graphical Task Scheduler (S11). The `-Force` parameter is listed for re-registering a task with the same name; check its help before you rely on it [?].

`-TaskPath` puts the task in a folder, and `-Settings` carries behavior options (S6). Keeping the action and trigger in variables lets you reuse them across tasks.

Build the task from objects. An action says what runs, a trigger says when, and a principal says under which account. The pack did not quote the exact `New-ScheduledTaskTrigger` parameters or the `-RunLevel` enum values, so check `Get-Help` for those before you paste a full command [?]. The shape looks like this:

```powershell
$action = New-ScheduledTaskAction -Execute 'powershell.exe'
$trigger = New-ScheduledTaskTrigger       # trigger parameters [?]
Register-ScheduledTask -TaskName 'Demo' -Action $action -Trigger $trigger
```

A single-line `Register-ScheduledTask` call hides which object each parameter belongs to. Splitting the action and trigger into variables makes the task readable and lets you reuse the action across tasks. `Export-ScheduledTask` returns the definition as XML, which is useful when you want to compare two machines or keep the task in version control. For a first task, keep the action to one script path and the trigger to a time you can watch; after it fires, use `Get-ScheduledTask` to confirm the state.

## Check the script before it runs

Static analysis checks source without running it, which is the only kind of coworker who will read your code before it sets anything on fire. "PSScriptAnalyzer is a static code checker for PowerShell modules and scripts. PSScriptAnalyzer checks the quality of PowerShell code by running a set of rules" (S5). Those rules are PowerShell best practices (S5).

Built-in rules flag uninitialized variables, use of the `PSCredential` type and use of `Invoke-Expression`, among others; you can include or exclude rules, and the tool can fix formatting (S5). It requires Windows PowerShell 5.1 or greater, or PowerShell 7.2.11 or greater on Windows as well as macOS and Linux (S5). Run the analyzer before the tests.

Rule results are easier to act on when you run the analyzer from the project folder, because the paths it prints are relative to that folder. The module can fix formatting, but treat an auto-fix like any other edit and review the diff.

Install it with `Install-PSResource -Name PSScriptAnalyzer -Reinstall` on PSResourceGet 1.x, or `Install-Module -Name PSScriptAnalyzer -Force` on PowerShellGet 2.x (S5). On this machine, `Get-Module -ListAvailable PSScriptAnalyzer` returned no output, so the module was not installed (S11). No analyzer output was captured because of that; the usual invocation is `Invoke-ScriptAnalyzer -Path .`, and its exact flags were not verified here [?].

Pester covers behavior rather than style. "Pester is a testing and mocking framework for PowerShell" (S10). Test files use the naming pattern `*.Tests.ps1` and the vocabulary `Describe`; `Context`; `It`; `Should`; `Mock` (S10). Install it with `Install-Module Pester -Force`; the quick start shows `Import-Module Pester -PassThru` returning a Script module at version 6.1.0 (S10, page undated, accessed 2026-12-22).

The vocabulary maps to how a test reads. `Describe` names the thing under test; `Context` groups related cases; `It` states one behavior; `Should` asserts; `Mock` replaces a dependency. A mock replaces a command with a controlled version so a test does not depend on the real disk or network.

Pester's names are plain enough to read without a manual: a test file describes a system and each item asserts one expectation. Keep test data small so a failure points at one value.

The analyzer page lists the rules and install commands; the Pester quick start shows the file naming and test syntax.

A test runner reports a pass or fail per `It` block; keep the test file beside the script it covers so the path is obvious.

A minimal test file looks like this. Run it with `Invoke-Pester` and confirm the command on the quick start page [?]. The reporter prints one line per `It` block and marks failures. I have not run it here [?].

```powershell
Describe 'Get-Square' {
    It 'returns squares for each number' {
        $result = Get-Square -Count 3
        $result[2].Square | Should -Be 9
    }
}
```

The test demonstrates one passing assertion. A failing test differs only in the expected value; the reporter shows the actual value beside the expected one. Start with one `Describe` block per function and one `It` block per behavior. When a test needs a file, add a mock.

## Safety habits

Execution policy is the first safety habit because getting it wrong creates false confidence. Microsoft calls it "defense in depth" and says the execution policy "isn't a security boundary" (S4). Values include `AllSigned`, `Bypass` and `RemoteSigned`; the about page explains what each one permits, and the policy is enforced on Windows only (S4). Treat the policy as a guardrail against accidental double-clicks, not as a lock on the machine.

On a machine where other people run scripts, set the policy at the scope that matches the audience; the local example sets it for CurrentUser and leaves the machine scope alone (S11).

Cmdlets that involve risk to the system or user data usually offer risk mitigation parameters; `-WhatIf` and `-Confirm` are common examples from about_CommonParameters (S9). Use `-WhatIf` before the real run. `-WhatIf` shows what the command would do without doing it; `-Confirm` asks before each change. Neither replaces a backup.

`-ErrorVariable` is the common parameter that stores errors in a named variable while the command continues; pair it with `-ErrorAction` when a catch block needs the error text (S9).

Inside a script, `-ErrorAction Stop` turns a non-terminating error into a terminating one so a `try/catch` can handle it. The `try` block holds the step and the `catch` block holds the recovery code. The pack recommends this pattern for scripted steps and suggests checking `Get-Help` for each command's error behavior before you rely on a catch [?]. A script that keeps running after a failed copy has done half a job and reported success, which is worse than stopping.

Keep secrets out of `.ps1` files and transcript logs. Scripts get copied into repositories and chat windows, and logs get attached to tickets. If a scheduled task needs a password, the `Register-ScheduledTask` parameter set accepts `-Password` (S6), which puts the secret in the task definition rather than the script. Exact logging paths and `Start-Transcript` behavior were not researched for this article [?].

Logging deserves a separate pass. The pack did not research `Start-Transcript` or exact log paths, so a script that must leave an audit trail needs a verified logging design before it ships [?]. Until then, write a line to a file you control or capture console output from the task runner.

Before you schedule anything, run the script by hand and read the analyzer output. If a step needs a value you would not paste into a ticket, it does not belong in the script.

## Further reading

These five pages back the sections above and are worth opening before you schedule your first script. Read the overview first if the object pipeline is new, then pick the page that matches the step you are on.

- [What is PowerShell?](https://learn.microsoft.com/en-us/powershell/scripting/overview) - the shortest explanation of the object pipeline and why it differs from text shells.

- [about_Execution_Policies](https://learn.microsoft.com/en-us/powershell/module/microsoft.powershell.core/about/about_execution_policies) - explains every policy value and the scope model, plus the warning that it is not a security boundary.

- [Functions - PowerShell 101](https://learn.microsoft.com/en-us/powershell/scripting/learn/ps101/09-functions) - practical function naming and parameter advice for reusable scripts.

- [PSScriptAnalyzer module](https://learn.microsoft.com/en-us/powershell/utility-modules/psscriptanalyzer/overview) - shows the static checks and install commands to run before scheduling a script.

- [Pester Quick Start](https://pester.dev/docs/quick-start) - a short introduction to Pester's file naming and test syntax.

Run `Get-CimInstance Win32_OperatingSystem | Select-Object Caption,Version` on your own machine, then wrap the next repeated task in a function with a parameter and a test.
