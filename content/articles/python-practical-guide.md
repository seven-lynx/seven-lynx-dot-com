---
title: "Python for automation and hardware"
slug: "python-practical-guide"
summary: "Turn repetitive tasks into tested Python scripts, isolate dependencies, and drive GPIO pins or serial devices."
published: "2026-12-22"
updated: "2026-12-22"
featured: "false"
tags: [python, automation, hardware]
reading_time: "19"
table_of_contents: "true"
---

## Overview

I reach for Python when a task repeats and I want the standard library to do most of the work. The standard library is the collection of modules that ships with the interpreter, and it already covers files, subprocesses, command-line arguments, TOML configuration and asynchronous I/O. Install the interpreter and those modules are present without a package manager.

Hardware libraries such as gpiozero and pyserial sit at the edge, where the script talks to a pin or a serial port. It is a language that comes with its own toolbox, its own lunch and a suspiciously large folder of things you did not ask for.

An interpreter is the program that reads your Python source and executes it. A script is the text file you point it at, and Python runs the statements from top to bottom, loading any modules the script imports. On the research host, `python --version` printed `Python 3.14.5`, while `py --version` answered `No installed Python found!` [local].

The Windows `py` launcher is not installed there, so every command in this article uses `python` (or `python3` on a POSIX system). That detail matters when you copy commands from documentation written for another machine. Copying a command from a blog post is how you end up arguing with your own computer about a program that was never installed.

I also keep the version check in any script that runs on a schedule, because the interpreter on that machine may differ from the one on my desk. A script that works in a terminal today can fail on a server next month if the installed version moves and a module changes behavior. Printing `sys.version` at startup turns that silent difference into a line you can read in the log. It is the cheapest witness statement your script will ever provide.

Here is the small demo script the research pack used. It imports `Path` from the standard library, prints the interpreter version, the name of the current directory and a joined path.

```python
from pathlib import Path
import subprocess, sys
print('python', sys.version.split()[0])
print('cwd_name', Path.cwd().name)
print('join', Path('a') / 'b')
```

Running `python demo.py` in a folder named `lang-demo` produced this output [local]:

```
> python demo.py
python 3.14.5
cwd_name lang-demo
join a\b
```

The last line is a Windows path separator. The same expression produces `a/b` on a POSIX system, which is the reason to build paths with `Path` instead of gluing strings together [S4]. The rest of this article follows the same order I use on a new machine: check the version, isolate the environment, then add files and processes. Configuration and async work come next, followed by packaging and a hardware section.

Automation here means the jobs that pile up between the interesting ones. Renaming a folder of exports, running a command against each file, and parsing a config table are all standard-library work in Python. Learning those modules first keeps the hardware section short: the gpiozero and pyserial calls only handle the last few lines where the script meets the board. Nobody ever got a raise for renaming forty files by hand.

The local interpreter is 3.14.5 while the current documentation covers 3.15.3 [S1], [S3], [local]. Examples that use 3.15-only features are marked where they rely on that gap. No physical GPIO or serial hardware was connected during the research run, so the hardware snippets are cited from their documentation rather than executed [?]. I did not hold a blinking LED up to a webcam and call that validation.

The file snippets were read from the documentation as well, and so were the environment and packaging examples, unless a terminal transcript appears beside them; treat those blocks as shapes to try rather than measurements from this host.

## Versions and virtual environments

Python 3.15 was released on 9 October 2026, and 3.14 was released on 7 October 2025 [S1], [S2]. The Developer's Guide lists both 3.15 and 3.14 in bugfix status, which means they still receive fixes, while the `main` branch is the future Python 3.16 [S3]. For automation scripts I pick the newest stable line my target machines can install.

A line in bugfix status receives fixes, which makes it a calmer target than a branch still under development. A branch under development is a construction site with the lights on.

The 3.15 release notes list lazy imports, `frozendict` and `sentinel` builtins, UTF-8 as the default encoding, unpacking in comprehensions, a stable ABI for free-threaded builds and a profiling package with the Tachyon sampling profiler [S1]. The 3.14 notes list template string literals, deferred evaluation of annotations, subinterpreters in the standard library, Zstandard support and REPL syntax highlighting [S2].

A REPL is the interactive prompt where you type Python one line at a time. Lazy imports defer loading a module until it is first used, and a profiling package measures where a program spends its time; both are conveniences rather than requirements for a small automation script.

None of those headline features is required for a small automation script. The practical takeaway is that behavior can shift between minor versions, so record the version a script was written against. The research host's 3.14.5 sits inside the 3.14 bugfix line [S3], [local]. A script that relies on 3.15's `frozendict` will not run there, which is the kind of surprise a version check catches early. "It worked on my machine" is a sentence that has launched a thousand incident reports.

A virtual environment keeps each project's packages separate. The `venv` documentation describes creating "lightweight 'virtual environments', each with their own independent set of packages installed in their site directories" and says the directory is conventionally named `.venv` [S6]. Inside the environment, tools such as pip install packages there "without needing to be told to do so explicitly" [S6]. Create one per project with this command.

```
> python -m venv .venv
```

The command writes a `.venv` folder inside the current project. Activate it with the script the `venv` command creates for your shell; the venv page documents the platform-specific entry points, and I did not exercise activation on the research host [?]. After activation, confirm that pip points inside the project directory rather than at the global installation. A forgotten environment is just a folder with trust issues.

The safe pattern I use is one virtual environment for every project folder you work in. Change directory into the project, create `.venv` there, activate it, and install. If a package shows up in global site-packages and not in the environment, you probably ran the command before activating; `python -m pip --version` points at the active location [S6], [local]. Record the interpreter version from `python --version` and the pip version from `python -m pip --version` in the project notes. When a teammate reports a failure six months from now, those two lines save an afternoon of debugging.

```
> python -m pip --version
pip 26.1.1 from C:\Users\Seito\scoop\apps\python\current\Lib\site-packages\pip (python 3.14)
```

That pip line came from the research host before any environment existed [local]. With the environment active, the path in the same command should name the `.venv` folder instead. The isolation is the whole point: a package you install for one script cannot break another script that needs a different version.

It also gives you a clean way to test an upgrade: remove the environment, recreate it from the same package list, and see whether the script still runs. Rebuilding a virtual environment is the closest thing software has to a clean crime scene.

## Files and paths with pathlib

The `pathlib` module in the standard library offers classes representing filesystem paths with semantics appropriate for different operating systems [S4]. The docs say that for most tasks, `Path` "is most likely what you need" [S4]. A path is the location of a file or folder, and the working directory is the folder a process starts in. Both matter as soon as a script reads or writes anything.

A relative path is interpreted from the working directory, while an absolute path starts from the filesystem root. Running a script from a different folder changes what a relative path points at, which is why the demo prints `Path.cwd().name` before anything else. On the research host that name was `lang-demo`, the folder where the command ran [local].

Passing the folder as an argument or resolving it explicitly makes the dependency on the working directory visible in the output. A relative path is a note that says "the usual place," and the usual place changes when you move.

The demo script printed `Path.cwd().name` for the working directory. Joining a path uses the `/` operator, which reads oddly the first time and then feels natural. The result below is from the Windows research host [local].

```python
from pathlib import Path

print(Path.cwd().name)
print(Path("a") / "b")
```

```
> python path_demo.py
lang-demo
a\b
```

On a POSIX system the second line prints `a/b`. You did not write the separator, which means the same source works on both platforms when the folders exist. That portability is why I replace string concatenation with `Path` when a script takes a path from the user. The operator also chains: `Path("logs") / "2026" / "notes.txt"` builds a nested path one component at a time, and each component is still a Path object you can inspect. Gluing paths together with string addition is a fun way to discover that Windows exists.

Relative paths resolve against the working directory, so the same script can read a different file depending on where you launch it. `Path.cwd()` prints the directory in effect, and `Path("notes.txt")` means that directory plus the file name. When a script must read a fixed location, pass the path as an argument instead of assuming the launch folder [S4].

Reading a file uses the same object. Put a text file named `notes.txt` next to the script and call `Path("notes.txt").read_text()`, which returns the contents as a string. The method is documented on the pathlib page [S4]. I did not run this read on the research host, and the file must exist in the working directory for the relative path to resolve [?].

```python
from pathlib import Path

notes = Path("notes.txt")
print(notes.exists())
print(notes.read_text())
```

`exists()` returns a boolean before the read, which gives you a chance to print a useful error instead of a traceback. The bool type is Python's true or false value. Checking before reading is a small habit that makes a script friendlier when a user points it at the wrong folder.

If the file is missing, `read_text()` does not return an empty string; it reports an error, so use `exists()` when absence is an expected case. A traceback is a fine way to tell someone they mistyped a filename if you enjoy watching them suffer.

The pathlib page is also the reference for the other path operations you will need as a script grows, such as listing a directory or checking whether a path is a file [S4]. I keep those calls behind small helper functions so the rest of the script sees plain strings and Path objects rather than a mix of both. A helper can also print the resolved path when something goes wrong, which turns a vague file error into a line naming the exact location it tried.

A script that reads one file and prints its contents is the simplest useful shape. Wrap the read in a function that takes a folder argument and returns the text, and the caller can pass the folder from the command line. The function body stays the same on Windows and on a Raspberry Pi. When you later add a second file, the pattern already shows where the new path belongs in the folder.

A path that arrives from `argparse` or from a config file starts as a string. Convert it once with `Path(args.path)` at the top of the script, then pass Path objects to the helpers that do the work.

The conversion documents the boundary between text supplied by a person and a location the filesystem understands. Printing the Path objects during a test shows the resolved path and the platform separator, which is the quickest way to spot a folder argument that resolved against the wrong working directory. A path object in a log is worth a thousand guesses.

## Subprocesses, arguments, and config

`subprocess` lets a Python script run another program as a child process and collect what it prints. The documentation says: "The recommended approach to invoking subprocesses is to use the run() function for all use cases it can handle. For more advanced use cases, the underlying Popen interface can be used directly" [S5]. A child process is a separate program started by your script, and an exit code is the number it returns when it finishes. The `run()` function accepts arguments including `args`, `stdin`, `input`, `stdout`, `stderr`, `capture_output`, `shell`, `cwd`, `timeout`, `check`, `encoding`, `text`, `env` [S5].

The example below calls the same interpreter's version command. `capture_output` keeps the printed output so Python can read it, `text` decodes that output as a string, and `check` treats a failing exit code as an error.

```python
import subprocess

result = subprocess.run(
    ["python", "--version"],
    capture_output=True,
    text=True,
    check=True,
)
print(result.stdout.strip())
```

I did not execute this snippet in the research run; the argument names come from the subprocess documentation [S5]. The command itself did run directly on the host and printed `Python 3.14.5` [local], so the string in `result.stdout` would be that line.

I use a list for the command so the program and its arguments stay separate. The `timeout` parameter is worth setting when the child program might hang, because the docs list it among the accepted arguments [S5]. Without it, a stuck child can leave your automation waiting longer than any schedule allows. A subprocess without a timeout is a hostage situation with a progress bar.

`stdout` is the standard output stream, the normal text a command prints, and `stderr` is the separate stream for error messages. `capture_output` collects both so they do not spill into your terminal. The `check` flag then looks at the exit code and turns a nonzero result into an exception, which is what you want when the rest of the script depends on the command succeeding. `subprocess.run()` handles most of my automation work.

`argparse` handles the arguments a user types after the script name. The docs say it "makes it easy to write user-friendly command-line interfaces. The program defines what arguments it requires, and argparse will figure out how to parse those out of sys.argv" [S7]. `sys.argv` is the list of words the shell passed to the script. A parser declaration also generates help text, so a user can ask the script how to call it.

```python
import argparse

parser = argparse.ArgumentParser(description="Count words in a log file")
parser.add_argument("path")
parser.add_argument("--limit", type=int, default=10)
args = parser.parse_args()
print(args.path, args.limit)
```

The positional `path` argument is required, while `--limit` has a default. Both are ordinary argparse patterns built from the module's documented role of parsing `sys.argv` [S7]. I did not run this parser in the research session, so treat the printed line as an illustration of the resulting namespace [?].

A user who runs the script with a path and no flag gets the default limit; adding `--limit 5` overrides it. The help text comes from the description and argument names you declared, which is why those strings are worth writing for a person rather than for the parser. A `--help` message that says only "options" is a customer service desk with the blinds closed.

Configuration files are the other input a script usually needs. `tomllib` parses TOML, a small config format based on key and value lines with table headers in brackets. The docs state that the module parses TOML 1.1.0 and that "This module does not support writing TOML" [S8]. Support for TOML 1.1.0 was added in Python 3.15 [S8], while the research host runs 3.14.5 [local].

```python
import tomllib

with open("settings.toml", "rb") as config_file:
    config = tomllib.load(config_file)

print(config["project"])
```

The matching `settings.toml` might contain a `[project]` table with a `name` and a `limit` value. `tomllib.load()` reads from a binary file, hence the `"rb"` mode. Because the host is on 3.14.5, I could not confirm 3.15's TOML 1.1.0 behavior locally [?]. For a script that runs on older 3.14 machines, stick to TOML features that version supports or read the version notes before shipping.

A small table makes the shape concrete:

```toml
[project]
name = "log-counter"
limit = 5
```

With that file, `config["project"]` is a dictionary holding the two keys, so `config["project"]["limit"]` would be the integer `5` (this parse was not run locally [?]).

The config file pays off the second time you run the script. Flags are fine for a quick check, while values that change per machine, such as a serial port name or a log directory, belong in `settings.toml`. I keep command-line flags for one-off overrides and the file for defaults the script should remember. A config file is just a flag that got tired of being retyped and filed under a name.

`tomllib` hands you a nested dictionary, so `config["project"]` returns the `[project]` table as a dict. A dict is a lookup table of keys to values, the same shape as a JSON object. Print the parsed config once when debugging; it shows which file was read and which keys exist.

## Async when I/O is the bottleneck

`asyncio` is the standard library's library for concurrent code using the `async` and `await` syntax [S9]. The documentation calls it "often a perfect fit for I/O-bound and high-level structured network code" [S9]. I/O-bound means the program spends its time waiting on input or output, such as a network reply, rather than computing. Concurrent code lets other waiting tasks make progress during that wait.

An `async def` defines a coroutine, which is a function that can pause at an `await` and resume later. Calling the function does not run its body immediately; it returns a coroutine object that the event loop can schedule. `asyncio.run(main())` starts the event loop, the scheduler that runs those coroutines. The example below pauses inside `fetch_name` and then prints the result.

```python
import asyncio

async def fetch_name():
    await asyncio.sleep(1)
    return "done"

async def main():
    result = await fetch_name()
    print(result)

asyncio.run(main())
```

I did not run this async snippet on the research host, and the standard library docs are the source for the fit with I/O-bound work [S9]. The shape is the part to remember: define coroutine functions, await them from an async function, and start the loop once at the top level. `asyncio.sleep(1)` yields control for roughly one second, and `fetch_name` resumes at that point to return the string. The printed line is `done`.

Mixing blocking calls into a coroutine would stall the whole loop, so keep the awaited work inside libraries that support async. A blocking call in a coroutine is a person holding the only door while looking for their keys.

The waiting is the reason to bother. A script that opens ten network connections one after another spends most of its time idle. With asyncio, each coroutine yields at its `await`, and the loop runs another task until the first reply arrives. That overlap matters only when the work is waiting on I/O; the documentation's phrase about I/O-bound network code is the clue to reach for it [S9]. A CPU-heavy loop gains nothing from async and can make the scheduler harder to reason about.

Keep the event loop at the edge of a script, the same way a hardware import sits at the edge. The functions that await a reply read like ordinary sequential code, and `asyncio.run()` appears once at the entry point. If a script needs to fetch several things at once, the next thing to read is the asyncio documentation's task section, which the module page links to [S9]. The small example above is enough to recognize the syntax when you meet it in someone else's automation.

## Packaging a small tool

A `pyproject.toml` file tells build frontends such as pip and build how to build your project. The Packaging User Guide tutorial uses Hatchling by default and says the steps work identically with Setuptools and other backends [S10]. A build backend is the tool that turns your source tree into an installable package; the frontend is the command you run, such as pip or build. The `[build-system]` table lists the packages needed to build the project, and extra configuration lives in a `tool` section or a backend-specific file [S10].

```toml
[build-system]
requires = ["hatchling"]
build-backend = "hatchling.build"

[project]
name = "log-counter"
version = "0.1.0"
description = "Count words in a log file"
requires-python = ">=3.14"
```

The `[project]` table carries the package metadata that the frontend reads, and Hatchling is the backend shown in the tutorial [S10]. I did not build or install this example package in the research run [?]. The research host did report pip 26.1.1 under Python 3.14 [local], so a build frontend is present there. Treat the version and the name as placeholders and replace them with the ones your project will publish.

I keep packaging until a script needs to move between machines. While a tool lives in one folder on one machine, `python script.py` is enough. Once another person needs it, the pyproject file turns the folder into something a frontend can install and a backend can reproduce [S10]. That is a smaller step than it looks, and it pairs well with the `.venv` habit from the earlier section.

The tutorial's advice about backends is worth repeating: Hatchling is the default it uses, and swapping in Setuptools or another backend does not change the frontend commands [S10]. That portability is why `pyproject.toml` is the file the tutorial teaches as the place to describe a project. If you only need a script on one machine, skip packaging; when the script travels, the metadata is what the installer reads. The tutorial steps are worth running once in a scratch folder so the build output is familiar before you publish a real package.

One warning about metadata: the version in `pyproject.toml` is part of the package identity. Change the version when you change the installed code. Keep it in one file so a built distribution and the source tree cannot disagree. The `requires-python` line states the interpreter range you tested, which turns the version check from the opening section into something an installer can enforce. The tutorial's example covers a pure-Python package; a project with compiled extensions needs more backend configuration, which is outside what I exercised here [?].

## Hardware: GPIO and serial

gpiozero is "a simple interface to GPIO devices with Raspberry Pi" [S11]. GPIO stands for general-purpose input and output, the pins on the board that a program can set high or low or read as a button input. The documentation example creates an `LED(17)` and turns it on and off in a loop, and a button example uses `Button(3)` with `when_pressed` and `when_released` callbacks [S11].

```python
from gpiozero import LED
from time import sleep

led = LED(17)
while True:
    led.on()
    sleep(1)
    led.off()
    sleep(1)
```

A callback is a function that runs when an event happens. For a button, you assign a function to `when_pressed` and another to `when_released`, and gpiozero calls them as the pin changes state [S11].

The blink loop above sets the pin high for one second and low for one second, then repeats. The `17` in that example is the pin number used by the gpiozero documentation, so check it against your own wiring before you power the board. I did not run either snippet because no Pi or GPIO hardware was connected [?]. A pin number copied from a tutorial is a guess wearing a lab coat.

Serial devices use pyserial. The library opens ports with a device path on POSIX, as in `serial.Serial('/dev/ttyUSB0')`, or a COM port name on Windows, as in `serial.Serial('COM3', 38400, timeout=0, parity=serial.PARITY_EVEN, rtscts=1)` [S12]. The second number is the baud rate, the speed both ends agree on. Parity and flow control are optional settings shown in the documentation example; use them only when your device documentation asks for them.

```python
import serial

port = serial.Serial("COM3", 38400, timeout=1)
line = port.readline()
print(line)
port.close()
```

The pyserial introduction includes a warning about `readline()`: "Do specify a timeout when opening the serial port otherwise it could block forever if no newline character is received" [S12]. That is why the snippet sets `timeout=1` instead of copying the zero from the example. A blocked read would hang the script until somebody unplugged the device or killed the process. I did not test this read against hardware [?].

Keep the two hardware libraries separate in your head. gpiozero works with pins on the local board, while pyserial works with a byte stream from a port. A script that reads a sensor over USB serial may never touch GPIO, and a blink script may never open a port. Check that the port name matches the operating system: the docs show `/dev/ttyUSB0` for POSIX and `COM3` for Windows [S12]. The timeout and port name are the first things to check.

Set the timeout when you open the port so the first read cannot block forever. Print the port name and baud rate before calling `readline()` so a wrong setting appears in the log before the program waits.

If the script runs unattended, a read that times out should leave enough information to tell a missing device from a silent one. The documentation warns about the blocked read, and the fix is one keyword argument at the port [S12]. A timeout turns an eternal hang into a line of text you can argue with.

## Putting it together

I keep the two hardware examples as separate first exercises. Wire an LED to the pin from the gpiozero example and run the blink loop. Then plug in one serial device, change the port name to yours, open it with a timeout, and print a single line. That gives you both ends of the hardware story: a pin you can drive and a stream you can read without hanging.

On the desktop side, the pieces from the earlier sections form one small tool. Make a project folder, create `.venv` inside it, and activate the environment before installing anything. Put the machine-specific values in `settings.toml` and read them with `tomllib`. Take the file path and an optional limit from `argparse`, read the file with `Path.read_text()`, and keep any child command behind `subprocess.run()` with a timeout.

None of these pieces needs a third-party package beyond the interpreter. Not one pip install, not one requirements file, not even one small tear of frustration.

The final check is the same on every machine. Run `python --version` and record the line; then run `python -m pip --version` and confirm the path sits inside `.venv`. Run the script once from its own folder and once from a different directory to see whether the relative path still points where you expect. If the script moves to another machine, compare the two version lines before debugging anything else. That small ritual has caught more environment problems for me than any stack trace.

To finish, take one repetitive job on your desk and turn it into a script with three pieces: a `Path` for the input, an `argparse` entry point for the person running it, and a `tomllib` default for values that change per machine. Then run the blink loop once and read one line from the serial port with a timeout. If every step prints something you can point at, you have an automation you can hand to the next person.

## Further reading

These are the six sources I would hand to anyone automating on Python. Each one backs a section above, and each is worth opening before you write the next script.

- [What's New In Python 3.15](https://docs.python.org/3/whatsnew/3.15.html) - the official release highlights and upgrade notes for the current stable line.

- [Python Tutorial](https://docs.python.org/3/tutorial/) - the official beginner path for learning syntax and data structures, plus modules and errors.

- [pathlib documentation](https://docs.python.org/3/library/pathlib.html) - the path reference for automation scripts.

- [subprocess documentation](https://docs.python.org/3/library/subprocess.html) - explains `run()` versus `Popen` and the timeout options.

- [Packaging Python Projects](https://packaging.python.org/en/latest/tutorials/packaging-projects/) - walks through `pyproject.toml` and building a distributable package with the default Hatchling backend.

- [gpiozero documentation](https://gpiozero.readthedocs.io/en/stable/) - the simplest starting point for Raspberry Pi GPIO components.
