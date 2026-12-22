---
title: "BrightScript for Roku channels"
slug: "brightscript-roku-guide"
summary: "Build, sideload, debug, and package a Roku channel with BrightScript and SceneGraph."
published: "2026-12-22"
featured: "false"
tags: [brightscript, roku, tutorial]
reading_time: "17"
table_of_contents: "true"
---

## Overview

A Roku channel is a folder of XML and BrightScript that you zip, upload to the TV over your network, and run. No desktop compiler sits between your editor and the device. BrightScript "compiles code into bytecode that is run by an interpreter" every time a script loads, and "there is no separate compile step that results in a binary file being saved" (S1). Bytecode is the compact instruction format the interpreter executes; the interpreter is the program on the device that reads it. Roku's docs compare it to JavaScript.

That design makes the feedback loop short. You edit a file, zip the folder, upload it through the Development Application Installer, and watch the output on port 8085. The device reports the line number and variable contents when something breaks. Most of the language's power comes from components and SceneGraph nodes rather than from a large standard library, so the tutorial I would hand a beginner stays small. The manifest names the app and carries the version fields; the zipped `source` and `components` tree is what the installer uploads (S3, S7).

I treat BrightScript as glue. The statement syntax is not C-like; Roku's reference lists Python and Lua among its close relatives (S1). Values are dynamically typed unless you declare a type, and platform APIs arrive as BrightScript components with interfaces. SceneGraph handles the UI: every visual element is a node, and so are animations and timers and background tasks, all in one inheritance tree (S5). Once you see the manifest, the `source` entry point and one XML component, the rest of the channel is repetition with different fields.

You need a Roku device and enrollment in the Roku developer program (S4). This guide covers developer mode, the folder layout, the language basics, SceneGraph, sideloading, the debug console, the manifest and signing a package. It does not cover streaming store certification, Roku Pay, or advertising and analytics SDKs. The commands come from Roku developer documentation updated between October and December 2026. No Roku hardware was attached while I wrote this, so device-side behavior still needs a run on a TV [?].

## Turn on developer mode

Developer mode is a hidden settings screen on the Roku device that lets the Development Application Installer accept a zip file from a computer on the same network. You enable it with the physical remote, not with a setting in the normal menu. Roku's developer setup page gives the exact sequence: press Home three times, press Up twice, then press Right, Left, Right, Left, Right (S4). The screen that appears shows a device URL and a few checkboxes.

Enrollment and the device are separate. The developer program account is what you use for packaging and app management, while the TV is the machine that runs the installer and later holds the signing key (S4, S8).

Write down the URL before touching anything else. It is the address you open in a browser to reach the installer, and losing it means repeating the remote sequence. Enable the Development Application Installer, accept the Developer Tools License Agreement, and set a password. The password is case-sensitive, so decide on the exact capitalization before you type it. The device reboots when you finish.

After the reboot, open the URL in a browser on the same network and log in with the user name `rokudev` and the password you just set. Click Upload and choose your channel zip. Roku's setup page recommends choosing **squashfs** when the installer offers a package format, because it sideloads faster (S4). Sideloading means installing an app from outside the store. The packaging format can change later.

A sideloaded app appears "in the bottom row of apps on the Roku home screen by default" (S4). That placement is easy to miss if you expected a tile at the top. It also means you can keep the installer page open in one browser tab while you edit files and zip again.

The Hello World sample is available as a zip from Roku's GitLab project, at `https://gitlab.com/rokudev/hello-world/archive/refs/heads/master.zip` (S3). Download it before you start editing, unzip it on your computer, and keep a clean copy. The sample is the source I would inspect for the exact XML of a minimal SceneGraph component; the docs pages summarize the layout but do not quote a complete custom component in the passages I read [?].

If the installer rejects the upload, check the zip shape before you blame the code. A zip that contains the enclosing folder instead of the folder's contents fails with an installer error (S3). We will look at the layout next.

## Read the channel folder before editing

A channel directory has a small set of folders and files, and knowing which one owns which job saves a lot of scrolling. Roku's Hello World guide lists `components` for SceneGraph XML files, `source` for the main entry point, `images` for splash screens and artwork, `manifest` for attributes and versioning, and an optional `makefile` (S3). Not every sample needs the makefile. The four required pieces are the ones that matter when you zip.

```text
hello-world/
  components/
    helloworld.xml
  source/
  images/
  manifest
  makefile          (optional)
```

The ceiling on directory size is a real constraint. "The maximum number of files inside a single directory should be less than 100 to avoid performance issues" (S3). That rule pushes you toward subfolders once a channel grows past a handful of screens, and it is worth remembering before you dump a hundred XML files into `components`.

The `manifest` file sits at the root of the package, addressed as `pkg:/manifest` (S7). The `pkg:` prefix is the package resource namespace: `pkg:/images/splash-screen.png` means "the image named splash-screen.png inside this app package". You will see the same prefix in manifest attributes that point at graphics (S7).

`source` holds the BrightScript entry point. The Hello World walkthrough does not require you to rewrite the entry point to change the sample's greeting; it sends you to the SceneGraph component instead. In the sample, open `components/helloworld.xml`, change the `Label` node's `text` field on line 5, and optionally change `label.color` inside `init()` on line 27 (S3). That is a useful first edit because the diff is two lines and the result is visible on the TV.

Keep the zip flat. The installer wants the folder contents at the archive root. If your zip tool wraps everything in a `hello-world/` folder, the installer reports an error (S3). On Windows, select the items inside the folder before compressing, not the folder itself. Whatever zip tool you use, open the finished archive and confirm that `manifest` is at the top level before you upload.

## BrightScript in one sitting

BrightScript is small enough to read in an afternoon, and the parts that matter most for a Roku channel are typing and identifiers, plus the way component calls work. Roku's language reference says the statement syntax "is not C-like" and names Python and Lua among the familiar languages (S1). If you have used any of those, the shape of an assignment and a loop will look familiar. If you have only used C-style languages, expect fewer braces and more line-oriented statements.

Identifiers must start with a letter or `_`. After that first character they may use letters and digits and `_`, they are not case sensitive, and they may be any length (S2). The optional suffix is the part that surprises people: `$` declares a string, `%` an integer, `!` a float and `#` a double (S2). A variable named `count%` is an integer, and `name$` is a string. Those suffixes are type designators, not part of the name you print.

Type designators are optional. A codebase can mix declared and dynamic values. The reference's guidance is mechanical: use a suffix or `As` when you want the type fixed, and leave the rest dynamic (S2).

"BrightScript uses dynamic typing", which means "every value also has a type determined at run time" (S2). A variable stops being dynamically typed if it ends in a type designator or if a function declaration uses `As` to pin a parameter or return type (S2). You can write a whole script without a suffix and let the interpreter decide. Add designators where a hot loop or a media value needs a stable type.

The type list is short: Boolean; Integer (32-bit signed); LongInteger (64-bit signed); Float (32-bit IEEE); Double (64-bit IEEE); String (Unicode); Object (a component reference); Function; Interface; Invalid (S2). BrightScript leans on integers. Roku's reference explains why: "many embedded processors don't have floating point units" (S1). Keep that in mind whenever you reach for a float in a loop that runs every frame.

Objects and named entry data structures are associative arrays. An associative array maps a key to a value (S1). Platform APIs are exposed as components with interfaces, and the language reference describes "integrated support for BrightScript components" (S1). When you call `CreateObject("roSGNode", "Font")`, you are asking the runtime for a component instance and giving it a node type.

SceneGraph nodes use the `roSGNode` factory with a node class name.

Unused variables produce warnings on the SceneGraph debug port 8085, and a script can produce up to 100 warnings (S2). Prefix an unused variable with `_` to mark it intentionally unused (S2). If your console fills with warnings while you are mid-edit, that cap is why it stops at 100. Built-in global functions exist, but the built-in function reference page was not fetched for this article, so I have not listed any names beyond the component calls quoted here [?].

## SceneGraph is the UI

SceneGraph is the UI framework for Roku apps, and Roku's overview states the core rule plainly: "Every visual element ... in an app is a node, and every node class belongs to a single inheritance tree" (S5). A node is a self-contained object with fields; an inheritance tree means each class starts with the fields of its parent and adds its own. Once you accept that a button and a timer are both nodes, the XML starts to look less mysterious.

Inheritance is single. Each class has one parent. A class inherits the fields of every class above it (S5).

Most on-screen classes extend `Group`, which adds position and size plus visibility and opacity (S5). Non-visual classes such as `Timer`, `Task` and `ContentNode` extend `Node` directly (S5). The `Label` class extends `LabelBase`, which extends `Group`, which extends `Node` (S5). That chain explains why a label has `text` at the top and layout fields further down; it is a group with text added.

Some classes are abstract, for example `AnimationBase` (S5). Abstract classes cannot be created with `CreateObject()` or as an XML element, but their fields are available on subclasses (S5). If you try to instantiate an abstract class, expect it to fail at load time; use a concrete subclass instead. When you want to know which fields a node actually has, open the Hello World component and compare its fields with the specified class in Roku's node reference; the docs overview leaves the complete custom XML as an exercise [?].

The UI is event-driven at the edges. A node can notify observers when a field changes, which is how a background task updates a label or a `Font` finishes loading. Roku OS 16.1, listed in developer beta under NDA as of December 2026, adds a `Font.loadStatus` field whose values are `none`, `loading`, `ready` and `failed` (S9). The same release notes list `Scene.cullOffscreenNodes` among the new fields (S9).

The release-notes example creates the font with `CreateObject("roSGNode", "Font")` and calls `observeField("loadStatus", ...)` to react when the value changes (S9). Treat that example as beta documentation: 16.1 is not a public release that every viewer's device runs. Roku OS 16.0 is the newest public section on the release-notes page; the page I read does not show its public release date, so I am not giving one [?].

`observeField` is the smallest useful preview of the event model. You create a node, watch one field, and run code when that field changes. The same pattern drives timers and tasks and UI state, which is why the overview puts background steps in the node tree. A `Timer` node handles the timing; a `Task` node runs work; a `ContentNode` carries data. Your job is to wire fields between them.

For a first channel, limit yourself to `Label` and `Group`. Place a label inside a group, set the `text` field through XML or from `init()`, and leave further node types until the sample runs end to end. The fields you touch are the ones the Hello World guide names: `Label.text` in the markup and `label.color` in `init()` (S3). When the text changes on screen after a sideload, you have proved the whole loop, not just the language.

## Edit, zip, sideload, and watch the console

The working loop has four steps: edit, then zip, then upload, then watch the console. Editing is identical in any text editor. Zipping needs the flat archive described earlier in the folder section. Uploading happens in the browser at the device URL. The part beginners skip is the console, and it is the part that turns a blank screen into a line number.

Open a terminal on your computer and run `telnet` against the device IP address on port 8085. Roku's debugging page says "the debug console can be accessed using telnet through a shell application" and gives the command `telnet roku-ip-address 8085` (S6). Telnet here is a remote terminal client; you type the Roku's address and the Roku opens a text session for its console. The console is just text, so it can sit in a second window beside your editor.

The console prints runtime output, crash line numbers and the variable contents at the failure. It also prints compilation errors such as "Syntax Error" (S6). "The developer console should be open whenever an app is sideloaded to catch any possible startup errors" (S6).

```text
telnet roku-ip-address 8085

BrightScript Debugger> bsc
BrightScript Debugger> bscs
```

While the app is running, press `ctrl-C` to break into the debugger. The prompt changes to `BrightScript Debugger>` (S6). You can inspect state there.

A `STOP` statement forces a break at a chosen line. Roku warns that `STOP` statements should be removed before publication (S6). The two console commands worth memorizing are `bsc`, which prints the current BrightScript component instances, and `bscs`, which prints summary counts by component type (S6). Those counts show a leaking component or a duplicate node without a debugger UI.

Roku documents three debug ports: 8080 for the debug server, 8085 for the BrightScript console and 8087 for the screensaver (S6). Port 8085 is the one you open for text output. If the connection is refused, check that the TV is awake and on the same network; this article has not run the command against hardware, so I cannot quote a live session [?].

The Hello World edit shows the whole loop with a two-line diff. Change the `Label` text on line 5 of `components/helloworld.xml`, optionally change `label.color` on line 27 inside `init()`, zip the folder contents, upload through the installer, and watch the console (S3). The app restarts when the upload finishes. If the console shows a syntax error, the line number points at the XML or script file that failed to load. If the app starts and the screen stays empty, put a `STOP` near `init()` and inspect the node fields.

Remove every `STOP` before you package the channel. A forced break left in released code makes the app hang on a debugger that the viewer cannot see. The sideloaded build is the same package shape you will sign later, minus the encryption step, so a clean run here is the gate before packaging.

## Manifest and packaging rules

The manifest is a plain text file where small syntax mistakes break the build before a line of BrightScript runs. It must sit at the app root as `pkg:/manifest` (S7), and the format is one attribute per line as `name=value`.

"Attributes are case-sensitive and must match exactly" (S7). Each pair and the last line must end with a newline, empty lines are ignored, and lines beginning with `#` are comments (S7). Graphics go in the `images` directory and are referenced with the `pkg:` prefix, as in `pkg:/images/splash-screen.png` (S7).

Four attributes are required in every manifest: `title`, `major_version`, `minor_version` and `build_version` (S7). Roku's manifest guide uses these example values for a media player:

```text
title=Roku Media Player
major_version=1
minor_version=2
build_version=00150
ui_resolutions=fhd
```

`ui_resolutions` takes a comma-separated list of up to three values, and its default is `ui_resolutions=sd,hd` (S7). A manifest example in the docs also shows `splash_screen_sd`, `splash_screen_hd`, `splash_screen_fhd`, `splash_color`, `splash_min_time` and `ui_resolutions=fhd` (S7). The full optional-attribute list and certification requirements were not read in full for this article, so stick to these fields until you check the manifest reference for the rest [?].

Packaging is a separate step from sideloading. Roku's packaging page says the process encrypts source code and data on the Roku device using "cryptographic hardware built into Roku devices" and a signing key stored on the device (S8). The development device must be linked to your Roku developer account and connected to the internet for package generation to succeed (S8). The TV does the cryptographic work, so an offline device fails the step.

Create the signing key with `genkey`, a built-in firmware utility reached through a telnet session to a hardware port (S8). Running it prints a password and a Developer ID that you must record (S8). Treat both as credentials: rekeying needs the previous package and its password (S8).

```text
# From the Roku telnet shell (S8)
genkey
```

Reusing the same signing key across updates lets installed devices "keep any existing registry data related to your app" (S8). A different key creates a separate registry, and multiple apps that share one key share registry data on a device (S8). That sharing is convenient when you control both apps. It is dangerous when you do not, so plan one key per publisher identity. If the device no longer holds the old key, upload the previous package, enter its password, and choose Rekey (S8).

Packaging is not the same as store approval. This guide covers generating a signed package and the rules that make it load. Streaming Store certification, static analysis requirements and store metadata are out of scope here [?]. If you only need the sideload loop, you can skip `genkey` until the channel is ready to leave your network.

## Further reading

These five pages cover the same loop in Roku's own words. Each one backs a section above, and each is worth opening before you ship.

- [BrightScript language reference](https://developer.roku.com/docs/references/brightscript/language/brightscript-language-reference.md) - the short definition of how BrightScript compiles and why it fits embedded devices.

- [Building your first app](https://developer.roku.com/docs/developer-program/getting-started/hello-world.md) - the smallest complete walkthrough from edit to zip to sideload, with the downloadable Hello World sample.

- [SceneGraph](https://developer.roku.com/docs/developer-program/core-concepts/scenegraph.md) - the node inheritance tree, useful before you write any UI XML.

- [Debugging](https://developer.roku.com/docs/developer-program/debugging/debugging.md) - how the debug console and `STOP` work.

- [Packaging Roku apps](https://developer.roku.com/docs/developer-program/publishing/packaging-channels.md) - how signing keys and rekeying affect registry data across updates.

Start with the Hello World sample, get one `Label` text change on screen, and open the console before you touch the manifest.
