---
title: "Kotlin for Android and desktop apps: a practical guide"
slug: "kotlin-practical-guide"
summary: "Learn Kotlin basics, null safety and coroutines, then choose an Android, JVM desktop or Compose Multiplatform project and configure the build correctly."
published: "2026-12-22"
updated: "2026-12-22"
featured: "false"
tags: [kotlin, android, desktop, gradle]
reading_time: "17"
table_of_contents: "true"
---

## Overview

Kotlin is a programming language that runs on the JVM and on Android, and version 2.5.0 has been the current stable release since December 2, 2026. That single fact explains the practical case for it: one language covers a phone app and a desktop program, and the same build concepts follow you between them. The catch is picking the target before the project structure hardens. A project layout is like wet cement; argue about the target while it is still pourable.

A beginner has three sensible starting points. An Android app uses Android's APIs and Jetpack Compose, which the Kotlin documentation calls Android's recommended modern toolkit for building native UI in Kotlin. A JVM desktop or console app starts from the IntelliJ IDEA wizard and compiles for the Java Virtual Machine, the runtime that executes Java-compatible code on a desktop. A Compose Multiplatform project puts its UI in common code, a shared source tree that each platform compiles in its own way.

All three share the language and the Kotlin compiler, while their layouts and dependencies differ. I would start with the JVM console project if the goal is to learn the language, and with the Android project if the goal is a phone app. Choose Compose Multiplatform only when two or more platforms genuinely need the same interface. Kotlin's shared language makes a cross-platform project tempting; a second target still has to be built and tested. One download button would be a nice feature, and the toolchain does not offer one.

Before creating a project, install a JDK and an editor that understands Kotlin; IntelliJ IDEA is the one the documentation uses. The JVM console tutorial in the Kotlin documentation uses IntelliJ IDEA and asks you to choose a JDK during project creation.

IntelliJ IDEA and Android Studio both ship with the latest Kotlin bundled, so the compiler itself usually arrives at the same time as the editor. The version written in a build script is the one to bump when you want a newer language release. Installing an IDE is a lot of ceremony to print "hello," but it beats assembling a compiler by hand in a dark room.

This article covers the language basics and null safety; coroutines; the Android story; desktop and shared code; and the Gradle setup for Kotlin 2.5.0. It leaves out advanced Compose layout, iOS-specific code, backend frameworks such as Ktor, and performance tuning. The research host had Java 17.0.19 but no Kotlin compiler or Gradle.

Each section below names the command or declaration it introduces, and every version claim comes from the Kotlin documentation fetched on December 22, 2026. Where the research host could not run something, the text says so and marks the gap with `[?]`. That marker is a promise to check, not a claim.

## Kotlin basics

A Kotlin application starts at the `main` function, and every file that runs as a program needs one. The official basic syntax page describes `main` as the entry point of a Kotlin application, and it says `println` prints its argument followed by a line break. The `readln()` function reads an entire line from standard input, which is the text a user types into the terminal.

A **function** is a named block of code that can take arguments and return a value; `fun` declares one, and the runtime calls `main` first. An **argument** is a value passed into a function call, such as the string in `println("hello")`. `val` and `var` introduce values. Use `val` for a name whose value should not change and `var` for one that will; a program with too many `var` declarations is harder to reason about because any line might have moved the value. Too many `var`s is a detective novel with forty suspects and no alibi.

A **package** is a namespace declared at the top of a file. Kotlin does not require the directory to match the package, and the documentation says source files can be placed arbitrarily in the file system. Package names use dots to separate segments, and the compiler accepts a file whose folder path differs from its package declaration. That flexibility helps when files move between build modules; the package line stays stable. The package is a name tag, not an address, and the compiler refuses to call the post office.

The smallest useful program reads a line and writes it back:

```kotlin
package com.example.demo

fun main() {
    println("What is your name?")
    val name = readln()
    println(name)
}
```

I did not compile that sample here, because `kotlinc` was not installed on the research host, so no executable was produced. The syntax comes from the basic syntax page, so treat the exact compiler error text for a deliberate mistake as unverified `[?]`. A package declaration is a name rather than a filing instruction, which is more freedom than most build tools allow from a directory listing.

The sample runs top to bottom. `package com.example.demo` declares the package at the top of the file, `fun main()` opens the entry function, and `val name = readln()` stores the line the user types. The first `println` asks the question and moves the cursor to a fresh line because `println` adds the line break. The final `println(name)` writes the stored value back, making the program a two-line echo. It is useless for now, yet it has a heartbeat.

A `var` is the escape hatch for values that must change:

```kotlin
fun main() {
    var count = 1
    count = count + 1
    println(count)
}
```

`count = count + 1` reassigns the variable, and `println(count)` prints `2`. The same code with `val count = 1` would be rejected by the compiler, although the exact error text was not captured on this host `[?]`. I use `val` by default and reach for `var` when a later assignment is part of the job. `val` and `var` are keywords, so they cannot be used as variable names. Naming a variable `val` is a short route to a compiler tantrum.

Kotlin infers the type from the assigned value in these examples, which is why no explicit `String` or `Int` appears. A **type** is the label on a value that says which operations the language allows on that value, and Kotlin checks it. Inference means the compiler works out that label from the initializer, so `val count = 1` makes `count` an `Int` without a written declaration. The compiler still knows the type at every use site, and an operation that makes no sense for that type is rejected before the program runs.

## Null safety

Kotlin makes nullability part of the type system, so the compiler can reject a null assignment before the program runs. A **null** value means "no value here", and a **NullPointerException** (NPE) is the error a program raises when it tries to use a null value where a real one is required. Kotlin's documentation says the compiler enforces that a non-null variable cannot hold null.

That enforcement turns a class of runtime crashes into a compile-time error. The NPE is a famous old bug that has ruined more lunches than any missing semicolon.

The type `String` means a string that is always present, while `String?` means a string that may be null. The question mark is how Kotlin spells an optional type. The compiler will not let you assign `null` to a plain `String`. It also will not let you pass a `String?` where a `String` is required without checking first.

```kotlin
fun main() {
    val maybeName: String? = null
    println(maybeName?.length)

    val name: String = "Ada"
    println(name.length)
}
```

The `?.` operator is a **safe call**: it asks for `length` only when `maybeName` is not null, and the whole expression evaluates to null otherwise. That keeps the program running and prints `null`, which is often the right default for display code. The safe call does not change the declared type; it just avoids the crash on that line.

The other everyday form is an explicit check. A condition such as `if (name != null)` lets the compiler treat the value as non-null inside that branch, so you can read `name.length` there while the `else` branch handles the missing case. I did not compile a null-check sample on this host `[?]`. The practical benefit is that the check sits next to the use, so a reader can see why the value is safe at that point.

Not every escape is so gentle. The `!!` operator, called the **not-null assertion**, tells the compiler to assume the value is present; if it is null, the program throws an NPE at that line. Kotlin's null safety page lists the possible NPE causes as an explicit `throw NullPointerException()`, the use of `!!`, and inconsistent initialization data. The compiler removes the accidents and leaves a few deliberate doors open. Those doors are clearly marked as cliff edges.

The listed exceptions matter because they are where the compiler's guarantee stops. An explicit `throw NullPointerException()` is a deliberate choice, `!!` asks the compiler to trust a value, and inconsistent initialization data means construction produced a state the compiler could not reject. In ordinary code I keep nullability visible in the types and unwrap it in one place.

Using `!!` on the sample's nullable value would compile but throw when the program reaches that line:

```kotlin
fun main() {
    val maybeName: String? = null
    println(maybeName!!.length)
}
```

The nullable type remains in the declaration; `!!` only affects that one use. The exact exception message was not captured on this host `[?]`. Use `!!` only where a null means something is already wrong elsewhere in the program; use `?.`, an explicit null check or a non-null type everywhere else. Reaching for `!!` whenever the compiler complains is like removing the smoke detector because it keeps beeping.

A useful habit is to decide at the boundary where a nullable value enters the program. If a missing value has a sensible replacement, `?.` keeps the code short. If it has no sensible replacement, a plain non-null type forces the caller to supply one. The compiler message for assigning null to a non-null type was not reproduced on this research host, so its exact wording remains unverified.

## Coroutines

A coroutine is a suspendable computation that lets you write concurrent code in a clear, sequential style. That definition comes from Kotlin's coroutines basics page. The coroutines overview adds that coroutines are lightweight alternatives to threads: they can suspend without blocking system resources, which suits fine-grained concurrency where many small tasks overlap.

**Concurrency** here means more than one piece of work making progress at the same time. A **thread** is an operating system's unit of execution; a **blocking** call parks that thread until the call finishes. A coroutine can **suspend** instead: it pauses and lets the thread do other work. A **suspending function** is one declared with the `suspend` keyword, and Kotlin allows such a function to call other suspending functions. `kotlinx.coroutines` is the library that supplies most of the coroutine features, including the builders that start coroutines.

```kotlin
suspend fun loadLabel(): String {
    return "Widget"
}

suspend fun main() {
    println(loadLabel())
}
```

The example only shows the `suspend` keyword on a function and on `main`. Kotlin permits `suspend fun main()` as the application entry point, so a program can call suspending functions without a separate bridge function. The `loadLabel` function takes no arguments and returns a string. Because it is marked `suspend`, it can be called from another suspending context, which is what `main` becomes.

Real concurrent work needs a coroutine builder from `kotlinx.coroutines`. A **coroutine builder** is a function that creates and starts a coroutine. I did not run those builders on the research host, and their exact usage is outside the claims checked here `[?]`. The `suspend` keyword is part of the language, while most of the machinery lives in the library, so a project that uses coroutines needs the dependency even when the sample above looks self-contained.

Threads are expensive enough that giving each small task its own is like hiring a full-time employee to nod. Suspending is cheaper because the task keeps its place in line without holding the worker. The result is concurrency that reads like ordinary sequential code: call one suspending function, receive its result, then call the next, while the compiler tracks which calls may suspend. The compiler is the referee, and it has a whistle for every unmarked pause.

A **suspension point** is a line where a coroutine may pause; resuming continues from that line, with local values intact. That preservation is the reason sequential code remains readable: every local variable is still there after the pause, which is the whole trick. Android uses the same model, and Kotlin's Android page lists coroutines among the features KTX brings to Android libraries. The concurrency mechanism is shared between a desktop console program and an Android screen.

I did not compile the sample either, because `kotlinc` was unavailable. A mistake such as calling a suspending function without the `suspend` keyword would be rejected by the compiler, but the exact message is unverified `[?]`. Before writing a large concurrent design, I would get one `suspend fun main()` program compiling so the compiler can teach the rules on a small example.

## Android with Kotlin

Android mobile development has been Kotlin-first since Google I/O in 2019, and Jetpack Compose is documented as Android's recommended modern toolkit for building native UI in Kotlin. I/O here is Google's annual developer conference, and "Kotlin-first" means new Android documentation and tooling lead with Kotlin rather than treating it as an add-on. Kotlin's page on Android reports that more than 50 percent of professional Android developers use Kotlin as their primary language.

The numbers in the same page are worth reading with their source attached. Seventy percent of developers who use Kotlin as their primary language say it makes them more productive, and Google's internal data says Kotlin apps are 20 percent less likely to crash. Those are Google's figures and they describe the Android ecosystem, not a controlled benchmark; still, they explain why Android Studio and the Android documentation assume Kotlin.

A production team adopting Kotlin should read them as vendor data, then measure its own crash rate. A vendor statistic is a weather report from a company that sells umbrellas.

Android Studio is the IDE the Kotlin documentation names for Android work. An **Android SDK** is the software development kit that supplies Android platform libraries and build tools. The research host had no Android SDK, and the Android Developers site redirected too many times to fetch during the research run, so specific Android Studio and SDK versions are not quoted here `[?]`. Without that SDK, an Android project can be read but not built on the host.

**Jetpack Compose** is a declarative UI toolkit: you describe what the screen should show, and the framework updates the rendered view. A minimal Compose screen names a function and marks it with `@Composable`, the annotation that tells Compose the function produces UI. An **annotation** attaches metadata to a declaration; Compose reads it to decide which functions produce UI. The `Text` call below is a Compose element for a text label:

```kotlin
@Composable
fun Greeting(name: String) {
    Text("Hello, " + name)
}
```

The snippet is illustrative only. The research host had no Android SDK, and Android Developers pages redirected too many times to be fetched, so the exact Compose imports and compiler plugin configuration for this version are unverified `[?]`. In this snippet, `Greeting` takes its label as a parameter and returns nothing; Compose calls the function when it needs to draw the label.

**KTX** refers to Kotlin extensions for Android libraries. An **extension function** adds a function to a type without editing that type's definition. **Named parameters** let a call site label each argument, which keeps a call with several arguments readable without opening the declaration. A **lambda** is a function you write inline as an expression, often passed directly to another function.

Kotlin's Android page lists coroutines and extension functions among the Kotlin features that KTX brings to existing Android libraries, plus lambdas and named parameters. Those additions let a Kotlin screen call library functions in the same style as the rest of the language. They do not replace the Android APIs; they make the calls sit more naturally in Kotlin code.

Kotlin Multiplatform is the wider option. The Android page says it supports Android and iOS, plus backend and web targets, and some Jetpack libraries are already multiplatform. For a beginner, the practical line is that Android alone needs only the Android project; add multiplatform when a second platform is actually shipping. The multiplatform documentation linked from that page carries the full target list.

## Desktop and shared code

A JVM desktop or console project starts in IntelliJ IDEA, the Kotlin documentation's JVM console tutorial says. IntelliJ IDEA is what the documentation calls an integrated development environment: an editor with a compiler and a debugger attached, all in a single window. The wizard asks for a build system (IntelliJ, Maven, Gradle), a JDK, and then creates a project where you edit `Main.kt` under `src/main/kotlin`. A **JDK** is a Java Development Kit: the Java runtime and compiler that a JVM project builds against.

The JDK choice sets the Java version the project compiles against, and the build-system choice decides which files appear at the project root. Maven is a build tool in the same role as Gradle, reading a project description to run tasks. If you have no existing build setup, Gradle matches the plugin example in the build section below.

Choosing the IntelliJ build system keeps the setup inside the IDE, while Maven and Gradle leave a project file other tools can read. A build file is a recipe the whole team can argue about; an IDE setting is a secret between you and your laptop.

A local check ran `java -version` and reported OpenJDK 17.0.19 (Temurin). On the same host, `kotlinc` and `gradle` were not found, so the tutorial's terminal build could not be run there `[?]`. The tutorial's wizard handles the first build inside the IDE. Kotlin 2.5.0's JVM target supports Java 28 according to the release notes, but the local check used Java 17.0.19 and did not test a Java 28 combination `[?]`. A documented range is not a test result, and I do not own a Java 28 machine.

The project layout follows the source-set convention:

```
project/
  build.gradle.kts
  src/
    main/
      kotlin/
        Main.kt
```

The exact generated files depend on the build system you select, and I have not reproduced them here. The tutorial's essential artifact is `Main.kt` in `src/main/kotlin`, which is where the `main` function lives. That path is a convention the JVM tooling understands: `src/main/kotlin` marks the Kotlin sources that belong in the main build, as opposed to test sources.

**Compose Multiplatform** is the shared-UI option. Kotlin's tutorial says the UI is implemented in common code using Compose Multiplatform, while functionality comes from multiplatform libraries. A project can target every supported platform or pick only the platforms you care about. **Common code** is source compiled for several targets; each target then compiles that source with its own platform rules.

The tutorial builds a time zone picker app, and its point is that the UI lives in common code while platform-specific behavior stays behind the multiplatform libraries. A project can start with every supported platform or a short list, so shared code does not force untested targets. Compose Multiplatform uses the Kotlin plugin and the Gradle build as well, though its project template adds dependencies that were not inspected for this article `[?]`. A project template is a box of gifts you only recognize after the build starts smoking.

Shared UI is a real requirement or it is overhead. If you ship only an Android app, a plain Android project has fewer moving parts. If the same screen must appear on desktop and Android, Compose Multiplatform is the reason the shared code exists. Packaging a desktop installer was not researched, so treat installer claims as unverified `[?]`.

## Build setup and versions

The Kotlin Gradle plugin is applied in the `plugins` block with `kotlin("jvm") version "2.5.0"` for the Kotlin DSL, or `id 'org.jetbrains.kotlin.jvm' version '2.5.0'` in Groovy syntax. **Gradle** is a build tool that runs tasks described in a `build.gradle.kts` or `build.gradle` file. A **plugin** is a module that adds tasks or behavior to Gradle; Kotlin's plugin adds compilation of Kotlin sources, and the Android Gradle plugin (AGP) adds Android build tasks.

```kotlin
plugins {
    kotlin("jvm") version "2.5.0"
}
```

The Groovy DSL version is just as short:

```groovy
plugins {
    id 'org.jetbrains.kotlin.jvm' version '2.5.0'
}
```

The Kotlin DSL file is named `build.gradle.kts`; the Groovy form uses single quotes around the plugin id and version. Both forms apply the same plugin, so pick the DSL the rest of the project already uses and stay consistent. A DSL is just the syntax the build file is written in; the tasks Gradle runs are the same either way. Mixing both styles in one repository is how a build file becomes a constitutional crisis.

The `plugins` block sits at the very top of the build file, where the version string names the Kotlin release you are running for that project. If the project also applies the Android plugin, the compatibility ranges below keep the two plugins from disagreeing about supported versions. The documented ranges are more useful than trial and error, because a plugin mismatch shows up as a build failure before any Kotlin source file has a chance to compile.

The compatibility table for Kotlin Gradle plugin 2.5.0 lists Gradle 8.14 through 9.8.1 and AGP 8.8.2 through 9.4.1. Those ranges are the ones that the documentation vouches for; running outside them is how a build fails before any Kotlin code compiles. Check both numbers before changing either plugin, and change them one at a time so the failing version is obvious. Two version bumps in one commit is a locked-room mystery with two suspects.

The Kotlin release page dates 2.5.0 at December 2, 2026, after 2.4.21 on October 8, 2026, 2.4.20 on September 7, 2026, and 2.4.0 on June 3, 2026. The release page also dates the earlier 2.4 releases, which helps when a project is pinned to an older version and needs to know how far behind it is. A pinned project can read the list and decide whether a jump is one release or several.

Kotlin 2.5.0 also carries changes beyond the compiler itself. The "What's new" page says Kotlin/Wasm is Stable in this release, Kotlin/JVM adds support for Java 28, Kotlin/Native Swift export moved to Beta, Kotlin Multiplatform libraries get a new publication format, and Kotlin/JS supports the `es2020` target. The same page lists stable name-based destructuring, an unused return value checker, and improved compile-time constants among the language and tooling changes.

Kotlin/Wasm is the target that compiles Kotlin for WebAssembly, and Stable means the feature is no longer a preview; Beta for Swift export means it can still change. An unused return value checker is a compiler check that reports a return value nobody uses. IntelliJ IDEA and Android Studio ship with the latest Kotlin, so the version in a build script is the thing you bump, and the "What's new" page tells readers to update it to 2.5.0.

I verified the local Java version as 17.0.19, and I could not run Gradle here because it was not installed `[?]`. Kotlin 2.5.0 supporting Java 28 is only a documentation claim from the release notes, and Java 28 behavior was not tested on this host. Match the Gradle and AGP versions to the documented ranges first, then bump the Kotlin version in the build file.

## Further reading

These are the sources the evidence pack recommends for going deeper, each with a line on why it is worth opening.

- [Kotlin for Android](https://kotlinlang.org/docs/android-overview.html) gives the concise case for Kotlin on Android and the links from Kotlin to Jetpack Compose and KTX.

- [Kotlin release process](https://kotlinlang.org/docs/releases.html) is the authoritative list of release dates for every Kotlin version.

- [What's new in Kotlin 2.5.0](https://kotlinlang.org/docs/whatsnew25.html) covers the feature and tooling changes in the version used here.

- [Coroutines basics](https://kotlinlang.org/docs/coroutines-basics.html) is the clearest first explanation of suspending functions and coroutine builders.

- [Configure a Gradle project](https://kotlinlang.org/docs/gradle-configure-project.html) lists the plugin block and the compatibility table.

- [Fully shared code: Time zone picker app](https://kotlinlang.org/docs/multiplatform/compose-multiplatform-new-project.html) is a full Compose Multiplatform walkthrough for desktop targets.
