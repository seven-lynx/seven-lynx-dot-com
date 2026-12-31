---
title: "Rust for tooling and systems work: a practical guide"
slug: "rust-practical-guide"
summary: "Create a Cargo project, understand ownership and borrowing, handle errors with Result, add tests, and use editions and tooling without fighting the compiler."
published: "2026-12-22"
updated: "2026-12-22"
featured: "false"
tags: [rust, cargo, systems, cli]
reading_time: "18"
table_of_contents: "true"
---

## Overview

Rust is a systems programming language whose ownership system provides memory safety without a garbage collector. Systems programming here means code close to the machine, such as command-line tools and services that manage their own resources. Memory safety means the program does not read or write memory it no longer owns, and a garbage collector is a runtime feature that frees unused memory for you. Rust removes the babysitter and hands you a clipboard of signed forms instead.

The **compiler** is the program that turns source text into an executable, and in Rust it is also the main enforcement point for ownership. Rust's ownership rules are checked by the compiler before the program runs. In a language with a garbage collector, the runtime watches allocations and frees what is no longer reachable. Rust moves that decision into the compiler, which asks you to say who owns each value. The compiler is extremely interested in your intentions and will not let you leave the room until you explain them.

The trade is unusual. Ownership rules move a large class of memory and concurrency bugs to compile time, and the Book says that violating any of the rules means the program will not compile. The same rules add no runtime cost. In exchange, the compiler asks you to model ownership explicitly instead of cloning strings and unwrapping results until the warnings go away. Rust will happily let you clone everything; it makes you type one clone at a time, which is its own form of code review.

The order below follows the toolchain rather than the language reference. You create a package with Cargo, meet ownership when the compiler objects to a second use of a moved string, and then use `Result` and tests to make failures visible. Editions and Clippy sit on top as ways to keep a growing tool consistent.

Cargo is the package manager and build system that ships with Rust. A new package contains a manifest named `Cargo.toml` and a source file, and `cargo new` defaults to the newest stable edition, which is currently 2024. The research host ran rustc and cargo 1.100.0, and the Rust Blog announced 1.100.0 on November 12, 2026, followed by 1.100.1 on November 27, 2026.

This article covers project creation; ownership and borrowing; `Result`; tests; editions; the tooling around the compiler; and what Rust 1.100 changed. It leaves out async runtimes; embedded and `no_std` work; GUI frameworks; unsafe code patterns; and cross-compilation. The host had rustc and cargo 1.100.0, but neither Clippy nor rustfmt was installed, and no `cargo build --release` run was recorded. A clean bill of health for tools nobody installed is a very cheap exam.

## Your first Cargo project

`cargo new hello_world --bin` creates a binary package, meaning a package that builds an executable program. The `--lib` flag creates a library package instead, which is code meant to be used by other crates. A **package** is the unit Cargo manages: its manifest names the package, declares its edition, and lists its dependencies.

A **crate** is the unit of code Cargo compiles; a binary package produces an executable crate, and a library package produces a crate other code can import. Cargo also initializes a new git repository by default, and the Cargo Book says to pass `--vcs none` when you do not want that. A git repository you did not ask for is a small surprise gift from a very eager robot.

On the research host, `cargo new rustdemo --bin --vcs none` printed a single line:

```
     Creating binary (application) `rustdemo` package
```

The package is ready to run as soon as the command returns. The generated `Cargo.toml` had no dependencies and an edition of 2024:

```toml
[package]
name = "rustdemo"
version = "0.1.0"
edition = "2024"

[dependencies]
```

A **manifest** is the file that describes a package, including its name and version, its edition, and its dependencies. The `[package]` table holds the package metadata, and `[dependencies]` is where external crates go when you add them. A TOML table is a named block of keys, so `[package]` groups the fields that apply to the package itself. The Cargo Book's generated `src/main.rs` contains the usual entry point, and the local package matched it:

```rust
fn main() {
    println!("Hello, world!");
}
```

Running the package compiled it and then executed the binary. The exact local output was:

```
> cargo run
   Compiling rustdemo v0.1.0 (...)
    Finished `dev` profile [unoptimized + debuginfo] target(s) in 1.81s
     Running `target\debug\rustdemo.exe`
Hello, world!
```

Two details matter for a beginner. Cargo's default `dev` profile is unoptimized and includes debug info, and the executable lands under `target\debug\` on Windows. A **profile** is a named set of build settings, and the `dev` profile is the one `cargo run` uses by default.

The path in the output is the one Cargo printed on that host, so it reflects a Windows build rather than a universal layout. `cargo run` compiles first and runs the result, which is why the first run takes a noticeable moment. Cargo prints three progress lines before the program says anything, like a butler announcing your own guest.

The output lines are worth reading as a checklist. `Compiling rustdemo v0.1.0` names the package and version being built. `Finished` reports which profile was used and how long the build took. `Running` gives the executable that Cargo then launched.

`target/` is Cargo's scratch and build output directory. It is regenerated from source and the manifest, and Cargo manages the bookkeeping; you rarely edit it by hand. I have not reproduced the directory tree here; the evidence pack records console output, not a listing.

The `--bin` flag is the right default for a tool the user runs directly. The `--lib` flag is the right choice when the code is a reusable component, because other crates can import a library. For the first project, pick one and keep it simple.

## Ownership and borrowing

Ownership is the set of rules the compiler uses to decide which variable is responsible for a value and when that value's memory is released. The Rust Book says memory is managed through this system, the compiler checks the rules, and a program that violates them will not compile. The Book also says none of the ownership features slow down the program at runtime. That combination is the promise: memory management checked at compile time rather than at runtime.

The check happens before any executable exists. The compiler compares every use of a value against the ownership rules, and a violation produces an error rather than a runtime crash. That is why the Book can promise no runtime cost: there is no bookkeeping for ownership left in the compiled binary.

A **move** transfers ownership from one variable to another. After a move, the old variable can no longer be used, and the compiler rejects code that tries. A **borrow** lets code use a value without taking ownership; the `&` symbol makes a **reference**, a value that points at data owned somewhere else. When the borrow ends, ownership has not moved at all, so the original variable remains usable as before.

The clearest move failure takes only a few lines:

```rust
fn main() {
    let s = String::from("hello");
    let moved = s;
    println!("{}", s);
}
```

The assignment `let moved = s;` moves ownership of the string to `moved`. The later `println!` tries to use `s`, so this program does not compile. The exact compiler diagnostic was not captured on the research host, so treat the error wording as unverified `[?]`.

The rule itself is documented in the Book's ownership chapter. If you remove the last line, the program compiles: `moved` now owns the string, and the compiler no longer lets you treat the old name as a handle to that value. The old name is a dead phone number, and the compiler disconnects it at the exchange.

A borrow keeps the original usable by passing a reference instead:

```rust
fn measure(value: &String) -> usize {
    value.len()
}

fn main() {
    let s = String::from("hello");
    let len = measure(&s);
    println!("{} has {} bytes", s, len);
}
```

`measure` takes `&String`, a borrowed reference to a string, and returns a `usize`, an unsigned integer sized for indexing. The call `measure(&s)` borrows `s` for the duration of the call, then the `println!` still owns and uses `s`. No copy of the string is made. The Book's slices section extends the same idea to borrowed views of part of a collection: a slice does not own its elements and cannot outlive the data it points into. The short borrow above is the shape you will use constantly.

The move is cheap because the `String` handle holds a pointer to the heap text, and the move transfers the handle rather than copying the letters. A **pointer** is a value that records where some data lives in memory, and the `String` handle uses one to reach its text. The borrow is cheap for the same reason: `&String` passes a pointer that the compiler checks. Together those facts explain why Rust code can pass strings around without a garbage collector, defensive clones, or a borrow outliving its owner.

The Book builds its explanation on stack versus heap because `String` stores its text on the heap. The **stack** is a fast last-in-first-out region for values with a fixed size at compile time. The **heap** is where dynamically sized data lives, reached through a pointer, which is why copying a `String` is a move rather than a silent duplicate. Without a garbage collector, ownership is what decides when the heap allocation is freed; the compiler inserts those frees based on the rules it checked.

A diagnostic from the move example would point at the later use of `s` and explain that the value was moved. When you see that error, the fix is usually one of two choices: use a borrow if the function only needs to read the value, or clone if both places truly need their own copy. The compiler is asking which owner should keep the string, and it will wait all day for an answer.

Answering that question in the code is the skill the ownership chapter teaches. The compiler is not being difficult; it is making you sign for the parcel.

Slices add one more borrowed shape to recognize. A slice is a view into part of a sequence, and a `&str` is a borrowed string slice, which is why `check_name` in the next section takes `&str` rather than `String`. The slice does not own the characters; it points at text owned elsewhere and reports how much of it to read. That makes a `&str` parameter cheap to pass and keeps the caller as the owner.

## Error handling with Result

Rust does not have exceptions. Instead, the language provides the type `Result<T, E>` for recoverable errors and the `panic!` macro for errors the program should not try to recover from. A **recoverable error** is one the caller can reasonably handle, such as a missing file, and an **exception** is a language mechanism that interrupts normal control flow to unwind the stack, which Rust does not use.

`Result<T, E>` is an **enum**, a type whose value is one of a fixed set of variants. The standard library defines it with two variants: `Ok(T)` represents success and carries a value of type `T`, while `Err(E)` represents failure and carries an error of type `E`. `T` and `E` are type parameters, placeholders supplied at each use site; a function returning `Result<String, String>` returns either a string or an error string.

The standard library documentation describes `Result` as the type used for returning and propagating errors. Propagating means passing the error up to a caller instead of handling it at the point of failure, and returning `Result` is how a signature advertises that a function can fail. A signature with `Result` in it is a promise about failure, which the caller can read before opening the function body. Treating errors as values means the caller can see `Result` in the signature and then decide whether to handle it, propagate it upward, or panic.

```rust
fn check_name(name: &str) -> Result<String, String> {
    if name.is_empty() {
        Err(String::from("name is empty"))
    } else {
        Ok(String::from(name))
    }
}

fn main() {
    match check_name("Widget") {
        Ok(name) => println!("ok: {}", name),
        Err(message) => println!("error: {}", message),
    }
}
```

A `match` expression selects a branch based on which variant the value holds, and the compiler requires both `Ok` and `Err` to be handled. Each arm names a variant and binds its payload to a local name, which is how the two names `name` and `message` become available inside the branches. Here the success branch prints the returned name and the failure branch prints the error message.

Calling `check_name("")` takes the `Err` branch, while `check_name("Widget")` takes `Ok`; the `match` is exhaustive because `Result` has exactly two variants, so the compiler will reject a `match` that omits one. Missing a case in Rust is not a runtime surprise; it is a compiler appointment.

The `&str` parameter is a borrowed string slice, a view into text that the caller still owns somewhere else. That keeps the function from taking ownership, so the caller can keep using the name for as long as it likes, no questions asked. This example was never compiled on the research host, which means the exact compiler diagnostics for mistakes in it still remain unverified `[?]`.

A small program can print errors in `main`; a larger tool will define its own error enum and convert other errors into it before the program grows another module. The Book's error handling chapter covers that next step and when `panic!` remains right.

For unrecoverable problems, `panic!` stops the program and prints a message. The exclamation mark marks a **macro**, a call that expands into more code at compile time rather than a normal function call. The Book draws the line clearly: `Result` is for errors a caller might handle, and `panic!` is for bugs or impossible states where continuing would be worse than stopping. A parser should return `Err` for bad input; a violated internal invariant can panic. An **invariant** is a condition code assumes is true.

A practical rule is to start with `Result` at every boundary where outside data enters the program. File contents, user input and arguments from the command line can all be wrong in ways the program cannot prevent. Once the value is inside and checked, a panic marks a bug in your own logic rather than a condition the caller was supposed to handle. That split keeps the error path explicit and the panic path short.

## Tests with Cargo

Cargo runs tests with `cargo test`, and it looks for them in two places. Tests written in your `src` files are unit tests, which can exercise private code next to the code they test. Tests in the `tests/` directory are integration tests, compiled as separate crates that use your library's public interface. Integration tests need a library target to import, so a binary-only package gives them nothing public to call; library crates are the usual home for a `tests/` directory.

Inside a source file, test code usually lives in a module marked `#[cfg(test)]`, which tells the compiler to include the module only during test builds. The `#[test]` attribute marks a function as a test, and `assert_eq!` compares two values and reports failure when they differ. In the example below, `use super::*;` imports the parent module so the test can call `add`. A **module** is a named region of code that groups items, and `super` refers to the enclosing module.

```rust
fn add(left: i32, right: i32) -> i32 {
    left + right
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn adds_two_numbers() {
        assert_eq!(add(2, 3), 5);
    }
}
```

I did not compile that test on the research host, and the Cargo Book does not print its output in the passage checked here, so the test attributes and assertion above are illustrative `[?]`. What the host did run was `cargo test` on the freshly generated package with no tests. The exact output was:

```
> cargo test
   Compiling rustdemo v0.1.0 (...)
    Finished `test` profile [unoptimized + debuginfo] target(s) in 0.32s
     Running unittests src\main.rs (...)

running 0 tests

test result: ok. 0 passed; 0 failed; 0 ignored; 0 measured; 0 filtered out; finished in 0.00s
```

A green run with zero tests is a heartbeat, not a health check. The result line reports `0 passed` because the package had no test functions, so it proves the test runner works rather than proving your code is correct. The `Running unittests src\main.rs` line names the binary that carried the tests. Cargo also reports counts for ignored and filtered-out tests, which stay at zero until a test is marked to skip or a filter is applied. A test suite of zero tests is a very confident shrug.

One practical quirk from the same run: PowerShell reported a nonzero shell status because Cargo writes progress lines to stderr, while the test result itself was `ok`. Read the `test result:` line rather than trusting the shell exit status alone. A script that checks the shell status will see a failure where the test runner saw success.

Keep that distinction in mind before wiring `cargo test` into an automation that keys on the exit code. A warning stream is not a verdict, and your shell is not the judge, no matter how stern the exit code looks.

The first test is worth writing next to a small function whose behavior you already understand without reading its body. `add` is intentionally small, and the assertion is easy to read, so a failure points at the addition rather than at the test setup or the mood of the author. Once the count moves from zero to one, `cargo test` starts doing what the name suggests. From there, add a test for the empty-name case in `check_name` and watch both `Ok` and `Err` paths get exercised.

## Editions and tooling

Rust uses **editions** to introduce backwards-incompatible changes without breaking old code. An edition is a per-crate opt-in setting written in `Cargo.toml`, and Cargo selects the newest stable edition, currently 2024, for new crates. The Edition Guide says that when a backwards-incompatible change is needed, it is pushed into the next edition; each crate chooses its edition in its manifest.

An edition is not a separate compiler: it is a bundle of rules that apply to one crate. Edition numbers are years rather than semantic versions; a crate on edition 2024 can be built by a much newer compiler, and the compiler still reports a normal version such as 1.100.0. Editions are like lease agreements, not new landmasses; everyone still lives on the same planet.

When a new edition appears, the Edition Guide publishes migration notes, and reading those notes before changing the manifest is cheaper than reading a wall of diagnostics after. The migration notes describe the changes that require edits, so a bump from one edition to the next is a planned task. A crate that never opts in keeps its old edition and still compiles, which is how the language adds rules without breaking existing projects.

```toml
[package]
name = "rustdemo"
version = "0.1.0"
edition = "2024"
```

Clippy is Rust's linter, a tool that reads code and warns about suspicious patterns, and it runs as `cargo clippy`. The Clippy documentation says its default lints are the `clippy::all` group and that it is meant to be used with a generous sprinkling of `#[allow(..)]` attributes. A **lint** is a diagnostic about code shape rather than a compile error, and an attribute is metadata attached to an item; `#[allow(..)]` silences a named lint for the item it annotates. `rustfmt` formats source code, and Cargo invokes it without changing what the program does.

The research host could not run either tool:

```
> cargo clippy --version
error: 'cargo-clippy.exe' is not installed for the toolchain 'stable-x86_64-pc-windows-msvc'
> rustfmt --version
error: 'rustfmt.exe' is not installed for the toolchain 'stable-x86_64-pc-windows-msvc'
```

So the commands are real and documented, while the lint output from this host is unavailable `[?]`. Both components are installed separately from the compiler toolchain, which is why they can be missing while rustc and cargo still work. The error names the `stable-x86_64-pc-windows-msvc` toolchain, which is the one Cargo was using on the host. Install the components before treating a Clippy pass as a release gate on your machine. A missing tool is not a passing grade; it is an empty chair at the review with a name plate.

Clippy warnings are a reading list rather than a verdict. The documentation itself recommends sprinkling allow attributes generously, so a warning is a question about the code. Read the lint, decide whether the code should change, and allow it with a comment when the pattern is intentional. That habit keeps the lint output useful instead of turning the project into a growing pile of unexplained blanket allow attributes on every line.

## What Rust 1.100 changed

Rust 1.100.0 stabilized the **never type**, written `!`, after what the announcement calls 10 years and 5 failed stabilization attempts. Stabilized means the feature is available on the stable compiler rather than behind an experimental switch. Ten years and five failed attempts is a long time for a type that literally means "this never happens."

The never type is the canonical **uninhabited type**, a type with no values, used for a computation that diverges, meaning it never returns normally to its caller. A function that always panics or loops forever can return `!`, and because the return type says no value comes back, callers cannot accidentally use a result that will never exist:

```rust
fn fail(message: &str) -> ! {
    panic!("{}", message);
}
```

The `fail` function takes a message and panics with it. Its return type is `!`, so a caller knows the function never produces a value. When one branch of a conditional diverges and the other returns a value, the type system can use the never type to see that the value-producing branch is the only one that matters. The announcement's count of failed attempts is a reminder that a small type took a long time to settle.

The same release makes the standard `Infallible` error type an alias to the never type. It also changes the never-type fallback from `()` to `!` in editions before 2024, matching edition 2024.

The `()` type is the **unit type**, the type of an expression that returns nothing useful, such as a block ending in a semicolon. That fallback change only affects code whose type inference depended on the old default; for a beginner the practical move is to know it exists and read the migration section of the release post. A fallback is the type a compiler picks when nobody said otherwise, and changing it is like swapping the default font on a whole city.

Other 1.100.0 items in the announcement's summary include the allocator API and `DropGuard`, work on zero-sized types, Cargo reporting unused dependencies, a reduction in Cargo cache collisions, and Cargo's `min-publish-age` dependency cooldowns. A **zero-sized type** is a type that occupies no bytes at runtime; the announcement uses the phrase "dependency cooldowns" for Cargo's `min-publish-age` setting. Those summaries were not read in full detail for this article, so do not treat any API specifics beyond the names as verified `[?]`.

The release dates are clearer: 1.100.0 on November 12, 2026, 1.100.1 on November 27, 2026, and rustup 1.29.4 announced on December 17, 2026. The local rustc build date of November 9, 2026 predates the announcement, so I treat that binary as the 1.100.0 toolchain for command output rather than as proof of release timing. A patch release such as 1.100.1 sits on the same line as 1.100.0, while rustup is the tool that installs and switches toolchains.

If you maintain code on an edition before 2024, the fallback change is the item to check first. Search for places where a block's type was inferred from a diverging expression, then confirm the compiler is still choosing the type you expect. For a new package on edition 2024, the never type is available without a migration step. The release post is the place to confirm which edition a feature landed in.

## Shipping a tool

The pre-ship gate is small: run `cargo test` with real tests, pin the toolchain you built with, and read the edition migration notes before bumping `edition`. The Cargo Book's test guide and the Edition Guide cover each step. Each line maps to a command or a document, so the checklist is easy to run before a tag or a handoff.

Pinning the toolchain means recording in a note which rustc and cargo version produced the build, so that a later release does not change it silently. A note in the project's README does that job, and the recorded versions should match the machine that produced the artifact. The brief for this article names `cargo build --release` as the release build, but the researcher never ran it, so that command and its output remain unverified `[?]`; run it on your own machine before putting it in a script.

Clippy and rustfmt belong before that gate once they are installed. The Clippy docs warn that its default lints are meant to be used with `#[allow(..)]` sprinkled generously, so treat a warning as a question rather than a verdict. The host used for this article had neither component, so a clean Clippy and rustfmt run is still `[?]` here. Install the components separately from the compiler toolchain, then run `cargo clippy` and `rustfmt --version` to confirm both respond.

A practical checklist for a small tool has five lines: tests pass, Clippy is clean, rustfmt has run, the manifest declares the intended edition, and the release build was produced with a pinned toolchain. Here, the Clippy and rustfmt lines remain unverified, and so does the release build `[?]`. The checklist is short enough to paste into a release note, and each line names something a reader can check.

The first useful action is to add one real test to `src/main.rs`, run `cargo test`, and watch the count move from `0 passed` to `1 passed`. That single change turns the green result line into evidence about your code. After that, install the missing components and run `cargo clippy` on the same package so the lint pass has a baseline. A tool with one passing test and one recorded lint state is already easier to hand off than one with a green run and no tests.

## Further reading

- [The Rust Programming Language: Understanding Ownership](https://doc.rust-lang.org/book/ch04-00-understanding-ownership.html) is the core mental model for everything else in Rust.

- [The Rust Programming Language: Error Handling](https://doc.rust-lang.org/book/ch09-00-error-handling.html) explains when to use `Result` versus `panic!`, and it includes worked examples for both error cases.

- [The Cargo Book: Creating a New Package](https://doc.rust-lang.org/cargo/guide/creating-a-new-project.html) shows the exact project layout and manifest generated by `cargo new`.

- [The Cargo Book: Tests](https://doc.rust-lang.org/cargo/guide/tests.html) covers where Cargo looks for tests.

- [The Rust Edition Guide: What are Editions?](https://doc.rust-lang.org/edition-guide/editions/index.html) explains why edition 2024 is opt-in per crate and what editions change.

- [Announcing Rust 1.100.0](https://blog.rust-lang.org/2026/11/12/Rust-1.100.0/) carries the release notes for the never type and the Cargo changes used in this article.
