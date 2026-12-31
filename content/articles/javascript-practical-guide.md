---
title: "JavaScript from syntax to shipped features"
slug: "javascript-practical-guide"
summary: "Learn the JavaScript core that browsers and Node.js share, then test and ship a small feature in either runtime."
published: "2026-12-22"
updated: "2026-12-22"
featured: "false"
tags: [javascript, nodejs, tutorial]
reading_time: "19"
table_of_contents: "true"
---

## Overview

I treat JavaScript as one language with two main runtimes, and I pick the runtime before I pick the APIs. A runtime is the program that executes your code: a browser tab gives you page tools and `fetch`, while Node.js gives you filesystem access and modules such as `node:test`.

MDN describes JavaScript as "a cross-platform, object-oriented scripting language used to make webpages interactive" and points to server-side versions such as Node.js [S1]. The language underneath is the same; the built-ins at the edges are what change. One language, two landlords, and they agree on almost nothing.

A two-line script shows the shared part. Save this as `hello.mjs` and run it with `node hello.mjs`; the same console call works in a browser console.

```javascript
const runtime = "JavaScript";
console.log(runtime, "runs here");
```

The split matters because the language now lives well beyond the page. Browser code reaches for the DOM, the page's object tree, and Web APIs such as `fetch` [S10]. Node code imports built-ins and namespaced modules such as `node:test` [S11]. A built-in is a module or object that ships with the runtime; you do not install it separately.

Learn the core first, then check which globals exist in the runtime you are shipping to. Skip that check and a script that purred on your laptop will detonate on the build server at 2 a.m.

One quick test tells you which runtime a line belongs to. If the line uses only the language itself, such as `const`, a function or an object literal, both runtimes can execute it. If it names the DOM, `fetch` or another browser API, it belongs to the page [S10]. If it imports a `node:` module or reads the filesystem, it belongs to Node [S11].

Write that check down as a comment in the first module you publish; it saves the next reader a guess. The next reader is usually you, six months older and noticeably less wise.

The runtime choice also decides how you start a file. In Node you type a command in a terminal, which is the text window where the shell runs programs; in a browser you load a page and the script runs as part of it.

That difference is why the same function declaration can need two different loading instructions even though its body never changes. A `console.log` call is a convenient example: both runtimes provide the console, so the call itself does not tell you where the code is meant to live. It is the programming equivalent of a house cat: perfectly happy in either building, and useless for telling you which address you are at.

The rest of the article covers modules and async code before testing and shipping.

The version checks and test runs below come from a Windows host with Node v24.24.0 and npm 12.0.2 unless I say otherwise. Browser-only examples are cited from MDN and were not executed in that run, which I mark where it matters. Snippets without a quoted terminal transcript are illustrations from the documentation; change the inputs and read the result rather than treating every comment as a recorded measurement.

## Values, variables, and functions

Start with `const`, a few primitive values and function declarations; those cover most small scripts. JavaScript is case-sensitive and uses the Unicode character set [S3]. Statements are separated by semicolons, and the language has rules for automatic semicolon insertion; MDN still recommends writing them [S3].

A variable is a named slot that holds a value, and `const` says you will not point that name at a different value later. A primitive is a single value that is not an object, such as a string or a number. That whole system is simple enough to fit on a sticky note, provided you actually read the sticky note.

```javascript
const price = 12;
const label = "widget";
console.log(price, label);
```

A function groups statements under a name so you can call them again. The declaration below takes one parameter, a named input in the parentheses, and returns a value with `return`. Parameters are the names in the declaration; arguments are the actual values you pass at the call site. Forget one parenthesis and the console explains your error in pure contempt.

Here `price` holds a number and `label` holds a string, which is text inside quotes. The `console.log` call prints both values on one line. You can declare as many constants as you like, and the name on the left is the handle you use later. The quotes themselves are not printed; they only mark where the string starts and ends.

```javascript
function square(number) {
  return number * number;
}
console.log(square(5)); // 25
```

Calling `square(5)` passes `5` as the argument and returns `25`. The `// 25` comment records that result; comments are ignored by the runtime and are there for the next reader. Try another argument and it still works. Add more parameters and pass a matching argument for each one.

Arguments are evaluated before the call enters the function body. The runtime computes the inner call before it hands the result to the outer function. Read nested calls from the inside out; that order explains why a function can use the result of another function without a temporary variable. It is like opening a box that contains another box, except the second box might divide by zero.

Parameters are passed by value, so the function receives a copy of each value [S4]. That rule has a wrinkle worth remembering: changing an object's properties inside a function is visible outside it [S4]. Watch what happens next.

```javascript
function rename(user) {
  user.name = "Ada";
}
const account = { name: "Grace" };
rename(account);
console.log(account.name); // Ada
```

Reassigning `user` inside `rename` would leave `account` alone, because the parameter copy would point at a new value. Setting `user.name` mutates the shared object, so the caller sees the new name. That distinction explains a large share of beginner bugs: the name is local, while the object behind the name is shared. One is a paper name tag. The other is the actual building, and you just painted it.

The rule catches people who expect a function to swap two variables. Write a `swap(a, b)` that reassigns its parameters and the caller's variables stay as they were, because only the local copies moved. Return the swapped values or mutate an agreed object instead. A function can hand back one value with `return`, and a small object can carry more than one field when you need to move several values together. Hoping JavaScript will quietly rewrite the caller's variables is a charming theory with a zero percent survival rate.

Reading a declaration aloud helps when the syntax looks dense. The word after `function` is the name, the parenthesized list holds the inputs, and the braces hold the steps. A `return` ends the call and hands its value back to the line that called it. Once that shape is familiar, the difference between changing a property and replacing a whole object is the part worth slowing down for.

## Objects, arrays, and iteration

Objects and arrays carry most data in everyday JavaScript, and literal syntax is the normal way to create both. An object literal is a set of key and value pairs inside braces [S5]. An array literal is a list inside square brackets; MDN notes it is shorter than `new Array(...)` and "generally preferred" [S6]. Both are so easy to type that people create new ones by accident and then wonder where their data went.

```javascript
const task = { name: "parse", done: false };
const tags = ["automation", "node"];
const tasks = [
  { name: "fetch", done: false },
  { name: "parse", done: true },
];
```

You read a property by name with a dot, as in `task.name`. You read an array element by its index, the numeric position that starts at zero, as in `tags[0]`. Keeping every item in an array of objects with the same shape makes the loop that follows predictable. It also spares your coworkers from discovering a surprise `undefined` at dinner.

A loop repeats a block for each element. The `for...of` form below visits the array in order and binds the loop variable to the current object.

```javascript
for (const item of tasks) {
  console.log(item.name, item.done);
}
```

That loop prints two lines, one per task. Notice that the object literal syntax from the top of the section carries straight into the array. When a loop body grows past a screen, move it into a named function so the loop reads as a list of steps. The by-value rule from the previous section still applies to the object you pass in.

The loop variable holds a copy of the element reference, so changing a property such as `item.done = true` updates the object inside `tasks`. Assigning a fresh object to `item` only changes the local copy for that pass. That is the same two-part rule from `rename`, repeated inside a loop. Print `tasks` after the loop when you want to confirm whether the array or only the loop variable changed. If you never check, the array will keep its silence and its wrong values.

Index values make the order explicit. `tasks[0]` is the fetch task and `tasks[1]` is the parse task, because counting starts at zero. If you later reorder the array, those positions move with it, so prefer a named property when the order is not the point. Index zero is a decision, not a personality, and your data should not depend on it.

A record can also hold a nested array or object, because the literal syntax composes without a special call. Keep each level small enough to read at a glance; a deeply nested literal is usually a sign that a named function or a separate constant would help.

```javascript
const project = {
  name: "lang-demo",
  tags: ["javascript", "node"],
  tasks,
};

for (const tag of project.tags) {
  console.log(project.name, tag);
}
```

The `project` object reuses the `tasks` array declared above and adds a second list of its own. Walking `project.tags` prints two lines, one per tag. Because the data sits behind names, a later change from a fixed list to a loaded list only touches the loop's input. The loop body does not need to know where the array came from. Data can move in from a file, a server or a pigeon, and the loop goes on with its life.

One small discipline pays off early, mostly about names: keep `task` and `tasks` apart. A single object is one record, while an array is an ordered list of records. Mix the two shapes and every caller has to guess. Confusing a noun with a pile of nouns is how a codebase grows a swamp, and then a second swamp nobody audits.

## Modules and packages

A module is a file that exports values for other files and imports what it needs [S7]. Modern browsers load ES modules natively; MDN states that "All modern browsers support module features natively without needing transpilation" [S7]. Transpilation means converting newer syntax into older syntax for an environment that lacks it. Bundlers still help with jobs such as splitting output into chunks, shrinking text and removing unused code [S7]. A bundler is a tool that reads the files you wrote and produces the files a browser downloads.

Node decides whether a file counts as an ES module from its extension or from the manifest in the nearest parent folder [S8]. A file ending in `.mjs` is always treated as a module. A `.js` file is treated as one when that `package.json` contains `"type": "module"` [S8]. A package is a folder with a `package.json` manifest, and npm is the package manager that ships with Node and reads that manifest.

```javascript
// math.mjs
export function add(a, b) {
  return a + b;
}
```

```javascript
// app.mjs
import { add } from "./math.mjs";
console.log(add(2, 3));
```

The import names the sibling file directly, so both files sit in the same folder. The braces in `import { add }` select a named export that must match the other file's export. For a project that mixes `.js` files and modules, put this manifest at the root:

```json
{
  "name": "lang-demo",
  "type": "module"
}
```

The `package.json` does two jobs here. It names the project, and its `type` field settles the module question for every `.js` file under it [S8]. A subfolder can carry its own manifest if you need a different answer in that subtree, because Node looks in the nearest parent [S8].

That nearest-parent rule explains a surprising error: a file can look correct and still be loaded with the wrong module rules because a stray manifest sits one level above it. A single forgotten JSON file, lurking like a landmine in a filing cabinet, can ruin an afternoon.

A small folder layout shows the rule in practice:

```
lang-demo/
  package.json
  math.mjs
  app.mjs
  scripts/
    package.json
    helper.js
```

Here `app.mjs` and `math.mjs` sit beside the root manifest, while `scripts/helper.js` follows the manifest inside `scripts/`. The `.mjs` files do not need the `type` field to be modules, because their extension decides the question first [S8]. When an import fails, check which manifest is nearest. Do not debug the import syntax for an hour while a manifest three folders up is quietly running the show.

In that layout `add(2, 3)` returns `5`; I did not record a separate local run of `app.mjs` [?]. The same two files work in a browser page that loads modules, because the `export` and `import` syntax is the standard the browser implements [S7]. What changes between runtimes is how the module is found and loaded. Node reads the filesystem and the manifest, while the browser follows the URL you give it.

Bundlers are optional for small projects and useful once you have many modules. MDN lists the jobs they still do despite native module support, including splitting output into chunks, shrinking text and removing unused code [S7]. If you ship a single script to a browser, you may never need one. I did not install or benchmark a bundler for this article, so treat bundle-size claims as out of scope [?]. A bundler for a forty-line script is a freight train hauling a sandwich.

Keep module boundaries at the level of a feature rather than a line count. One module that exports `add` is easy to test in isolation, and a test file can import it without loading the rest of the application. That habit becomes more valuable as a script grows.

## Asynchronous JavaScript

Asynchronous code starts work that finishes later, and promises give that later result a value you can pass around. A promise is an object standing in for a result that is not ready yet. MDN notes that `then()` returns a new promise, different from the original, which is what makes chaining work [S9]. Chaining means feeding one step's result into the next `.then()` call. I picture it as a relay race where every runner hands off a sealed envelope and refuses to say what is inside.

```javascript
Promise.resolve(2)
  .then((n) => n + 1)
  .then((n) => console.log(n)); // 3
```

Each `.then()` hands its return value to the next link in the chain. Because every call returns a fresh promise, you can attach another step without mutating the one before it. MDN's point is structural: `then()` never edits the original promise, so each link is its own object [S9]. That is the whole trick behind longer promise pipelines. Every link gets its own clean copy of the paperwork, stapled twice for luck.

Read the chain as a sequence of values. `Promise.resolve(2)` starts with the value 2; the first handler returns `n + 1`, so the next link receives 3; the last handler logs that value. Nothing in the chain waits for a timer in this example, which keeps the trace easy to follow. Replace the starting value with a real request and the same rule holds: each handler's return value becomes the next handler's input.

The `async` and `await` keywords wrap the same promise machinery in syntax that reads top to bottom. Mark a function `async` and you can `await` a promise inside it; the function pauses at that line until the promise settles, meaning it finishes with a value or an error. Callers still receive a promise, so the asynchronous contract does not disappear. I keep promise chains short enough to read in one screen; when each step needs a name, an `async` function with `await` reads better for the next person.

```javascript
async function load(url) {
  const response = await fetch(url);
  return response;
}
```

Because an `async` function returns a promise, you can call `load` from another `async` function or attach a `.then()` to it. The two styles mix, and codebases often use both. Pick whichever makes the data flow easiest to see at the call site. A codebase that uses both styles for no reason is a kitchen where the drawers open from different sides.

Each `await` pauses only the function that contains it. The rest of the program can keep running while that function waits for its promise, which is the same benefit a promise chain gives you. A function with three awaits reads as three steps in order, even though the runtime may do other work between them. The function is on hold. The rest of the world, unlike your poor function, is not on hold.

In a browser, `fetch` is the API for HTTP requests. MDN says: "By default, `fetch()` makes a GET request, but you can use the `method` option to use a different request method" [S10]. HTTP is the request and response protocol browsers use to talk to servers.

Use the `method` option when you need something other than a plain GET. A GET request asks the server for a resource; the default is the common case, which is why the option only shows up when you need a different verb. The default does not need a flag. That is what default means.

```javascript
const response = await fetch("https://example.com/notes", { method: "GET" });
```

The fetch examples above come from MDN's documentation and were not run in the local Node test on the research host [?]. Verify them in your target browser before depending on the response handling. The promise chain and the `async` function shape are the parts that stay the same across runtimes. Keep the network call in a small function so the rest of the script does not care which runtime supplies it.

## Testing with node:test

Node ships a test runner in the `node:test` module, stable since v20.0.0 [S11]. A test is a function that asserts something is true, and a failed assertion is a failure the runner counts. The `assert` helper throws when its condition is wrong, which lets a test fail loudly instead of printing a warning. I have seen scripts print "Looks good" while on fire.

```javascript
// add.mjs
export function add(a, b) {
  return a + b;
}
```

```javascript
// add.test.mjs
import test from "node:test";
import assert from "node:assert/strict";

test("adds", () => {
  assert.equal(1 + 1, 2);
});
```

Run the test file with the built-in runner:

```
> node --test add.test.mjs
(adds) 0.4903ms
tests 1
suites 0
pass 1
fail 0
cancelled 0
skipped 0
todo 0
duration_ms 67.3808
```

Those numbers are the exact output from the research host; the runner prints a check mark before the passing test line, and I dropped that symbol to keep the block ASCII. The timing and duration depend on the machine, so expect different figures on yours. One synthetic test proves the command works and says nothing about coverage or speed [?]. It is a dial tone, not a phone call.

The report labels are worth reading once. `tests` counts the cases that ran, `pass` and `fail` split the outcomes, and the remaining counters cover states such as cancelled or skipped and tests marked todo. `duration_ms` is the wall-clock time for the run. Ignore the labels for a month and `fail 1` will eventually show up like a spider in a shoe.

The example test checks arithmetic rather than the exported `add` function, which makes it a smoke test for the runner. A stronger version imports the module under test and checks its return value:

```javascript
// add.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { add } from "./add.mjs";

test("adds two numbers", () => {
  assert.equal(add(2, 3), 5);
});
```

This second file was not run on the research host, so I cannot quote its report [?]. Its shape is the one I use in a real project: the import connects the assertion to the function, and a failure points at the named case.

The `test` callback runs when the runner reaches the registration, and `assert.equal` compares the two values. Keeping the name short and specific makes the one-line report readable in a terminal. A test named "test 1" tells you nothing at all except that the author had already given up on the entire concept of naming things.

Add a case for each bug you fix. A test named after the behavior, rather than after the function alone, tells the next reader what promise the code is keeping. The runner reports every failing case it reaches, so a small focused file usually tells you more at a glance than a long list of unrelated checks.

A failing assertion is reported by the runner; the failure path was not part of the local run [?]. In a script, check the command's exit status yourself before trusting a green summary.

The runner prints one line per test. That makes a failing case easy to spot in a long report. When a case fails, fix the code or the expectation, then run the same file again; the report should move from `fail 1` back to `fail 0`. The green summary is a claim, and the exit status is the receipt.

Name the test file after the module it covers, as `add.test.mjs` sits beside `add.mjs`, so a failing line points at the right file. The `.mjs` extension also makes the file a module, matching the import inside it [S8]. Keep the assertion small and specific.

## Shipping a feature

When the feature leaves your machine, pick the runtime line you will support and stay on it. Node's release page says: "Production applications should only use Active LTS or Maintenance LTS releases" [S12].

LTS means long-term support: a release line that keeps receiving fixes for an extended period of time you can plan around.

As of 2026-12-22 the documentation lists v26 "Lithium" LTS and v24 "Krypton" LTS, with v27 in Alpha [S12]. From Node.js 27, majors move to LTS annually [S12]. The Alpha label marks the line still under development; it is not the line to put in production. Deploying Alpha to production is the software equivalent of building a house on a trampoline.

The research host runs v24.24.0 with npm 12.0.2 [local], which puts it on the LTS line the rule asks for. I take that trade: slower change in exchange for a support window I can plan around. An LTS line receives fixes for longer than a short-lived current release, so a script that runs every morning gets fewer surprise breaks. Check the line before you debug a syntax error; an older runtime may reject syntax that a newer one accepts.

New syntax becomes safe to rely on when the specification has finished it. The TC39 finished-proposals list tracks stage 4 items, which the page says "have reached stage 4, and are (or soon will be) included in the latest draft of the specification" [S13].

Recent finished entries named on that list include Upsert, `Promise.try`, `Error.isError`, `Array.fromAsync` and `Math.sumPrecise`. Before treating a new feature as shippable, check that list and the browser compatibility tables for your targets [?]. Exact per-proposal browser support was not measured for this article, so the list tells you the standard is finished and not which versions already ship it. A finished proposal is a diploma. It does not prove every browser has read it.

A feature on that list is finished; a feature you saw in a blog post may still be at an earlier stage. The list changes as proposals move forward, so revisit it when you plan an upgrade [S13].

Node can also run TypeScript directly by stripping type syntax. Its docs state that it "will replace TypeScript syntax with whitespace, and no type checking is performed" [S14]. Type stripping is the name for removing type annotations, leaving plain JavaScript behind for the runtime to execute.

The feature became stable in v25.2.0 and v24.12.0 [S14]. On the research host, `node hello.ts` printed "hello from TypeScript syntax" with Node v24.24.0 [local].

```typescript
const greeting: string = "hello from TypeScript syntax";
console.log(greeting);
```

That built-in path does not check types, so if you rely on type errors being caught, run a separate type checker [S14]. The stripping feature only lets Node execute the file; it does not validate the annotations.

The example is tiny on purpose: one annotated constant and a `console.log`. It shows that Node reads the annotation, replaces it with whitespace and executes the rest [S14]. For a small JavaScript project, the practical guard is still the test runner plus the LTS release line. Node will happily delete your type safety and run the remains.

Here is the checklist I use. Run `node --version` and confirm the LTS line; run `node --test` and confirm zero failures; check that the new syntax appears on the finished-proposals list; and if types are involved, remember that Node strips them without checking. Each item maps to one of the sources above.

## From script to shipped feature

The last step is a worked exercise that puts the pieces in one folder. Start with `hello.mjs`, move its logic behind an `export`, and import that function from a test file. Run the test with `node --test`, then open the same module in a browser page and call the exported function from the console. The browser half of this exercise was not executed in the research run [?]; the module syntax it uses is the native module standard cited above [S7].

Split the code along the runtime line while you do it. A function exported from `math.mjs` that only adds numbers runs unchanged in both places; a function that calls `fetch` or touches the DOM does not. Keep the pure logic in its own module and the runtime calls at the edge. That shape is why the same `add` function can sit beside a Node test and a page script without edits.

Pure functions travel well. Anything that needs a browser window should stay home.

The checklist really is the deliverable. `node --version` tells you which release line answers; `node --test` tells you whether the cases pass; the finished-proposals list tells you whether syntax is standardized; and the type-stripping rule tells you when annotations are erased without a check [S12], [S13], [S14]. I would keep a short note beside the project with the runtime line and the date checked, because those four answers change as releases move. A note with a date is a fact. A memory of a version is a rumor.

To finish, pick one script you run more than once a week. Move its core into an exported function, add a single `node:test` case that imports it, and run the file on the LTS line you plan to deploy. If that passes, load the module in a page and call the same function. A feature that works in both places is one you can explain to the next reader in a sentence. That sentence is your trophy.

## Further reading

These are the six sources I would hand to anyone who wants the official pages behind this article. Each one covers a section above in more depth, and each is worth an evening of reading before you start your own project.

- [MDN JavaScript Guide](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide) - the broadest free reference for every chapter this article samples.

- [MDN JavaScript modules](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Modules) - explains module loading in browsers and why bundlers still exist even with native modules.

- [Node.js Modules: Packages](https://nodejs.org/api/packages.html) - the authoritative rules for how Node selects ES modules versus CommonJS, with the exact manifest fields.

- [Node.js Test runner](https://nodejs.org/api/test.html) - the complete API for the built-in runner used above.

- [TC39 Finished Proposals](https://github.com/tc39/proposals/blob/main/finished-proposals.md) - tells you which features are standardized and which are still only proposals.

- [Node.js Modules: TypeScript](https://nodejs.org/api/typescript.html) - the bridge from plain JavaScript to running TypeScript directly in Node, including the flags Node recommends.
