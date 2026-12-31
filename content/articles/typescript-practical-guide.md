---
title: "TypeScript from types to real projects"
slug: "typescript-practical-guide"
summary: "Add types to a real JavaScript project, configure strict checks, and choose between Node type stripping and a full compiler."
published: "2026-12-22"
updated: "2026-12-22"
featured: "false"
tags: [typescript, javascript, tutorial]
reading_time: "18"
table_of_contents: "true"
---

## Overview

TypeScript is a static typechecker for JavaScript programs, which means it examines your code before the code runs. The official Handbook puts it plainly: the goal is "a tool that runs before your code runs (static) and ensures that the types of the program are correct (typechecked)" [S1]. It is a building inspector who arrives before the foundation is poured, points at the crack that does not exist yet, and hands you a clipboard.

A type is a label for the kind of value a variable or function expects, such as text or a number. Type errors are, according to the Handbook, the most common kind of programmer error, so a checker that spots them early earns its keep [S1]. A typechecker reads the annotations you add and reports places where the code disagrees with them; it does not need to execute the program to do that. It is pure judgment from the back seat, and for once the back seat is right.

The twist is that TypeScript adds no runtime of its own. The 7.1 announcement describes it as "a language that builds on JavaScript by adding syntax for types" and says the compiler "strips away this type syntax leaving you with plain JavaScript that runs anywhere that JavaScript can run" [S11]. You write the annotations, the compiler removes them, and Node.js or a browser executes the result. Knowing that stripping step happens explains most of the toolchain decisions that follow.

The difference shows up in a small function. The annotation says `label` expects text and returns text, so a call with a number is the kind of mismatch the checker is built to report.

```typescript
function label(value: string): string {
  return value.toUpperCase();
}

label(42); // a type error at check time
```

Running that file through `tsc` would report the call before any code executes [?]. Node's type stripping would instead remove the annotations and leave the JavaScript call behind, with no type check performed [S9]. I could not run the compiler on the research host because `tsc` is not installed there, so the diagnosis above is the documented behavior rather than a quoted local report. A bouncer with no door to guard is still a bouncer, but the club stays open.

I treat the compiler as a configuration problem more than a typing puzzle. The useful skill is not inventing clever types; it is setting the compiler options so real JavaScript errors are caught early without fighting your runtime. This article walks through everyday types, narrowing, generics, the compiler configuration, Node's built-in type stripping, and a migration order I would follow on an existing project.

One consequence is worth internalizing before you write a single annotation. TypeScript cannot change what JavaScript does at run time; it can only accept or refuse the code during the check [S1]. A bug that depends on a value being the wrong shape still needs a real runtime guard, and the narrowing section below shows how the compiler rewards that guard with better information [S3]. The checker is a proofreader. It does not rewrite the book after it ships.

Two facts about the research host frame the commands below. It runs Node v24.24.0, and it has no global `tsc` installed; the shell answered that `tsc` "is not recognized as the name of a cmdlet" [local]. So the type-stripping command is a real run, while compiler behavior with `tsc` is cited from the Handbook and tsconfig reference pages [S6], [S7]. I mark the places where a local compile is missing with `[?]`.

## Everyday types and inference

Start with the three commonly used primitives: `string`, `number` and `boolean` [S2]. Always write primitive type names in lowercase letters to match the built-in names. JavaScript has no separate integer or float type, so every numeric value is simply `number` [S2]. That one fact saves a lot of confusion for people arriving from languages that distinguish `int` from `float` at the type level. In those languages a whole family of numbers requires a constitutional amendment; in TypeScript it is all one tired bucket.

A type annotation is the colon and type name after a variable. TypeScript can also infer a type from the value you assign, which means it works out the type without you writing it down. Both forms appear in this small block, along with an array of numbers typed as `number[]` [S2].

```typescript
const title: string = "notes";
const count: number = 3;
const ready: boolean = true;
const scores: number[] = [10, 20, 30];

function double(value: number): number {
  return value * 2;
}
```

The Handbook's Everyday Types chapter also covers object types and function types, along with unions [S2]. You will meet all three in ordinary project code.

For now, notice that the annotation on `double` says the parameter is a number and the return value is a number. A call such as `double("three")` is exactly the kind of mistake the checker is meant to flag before the program runs. It is also the kind of mistake a person makes at 4:55 p.m. on a Friday.

Object types describe a record's shape; function types describe the signature of a callable. Here the `Task` alias names two properties, and `Formatter` names a function that takes a `Task` and returns a string. The arrow is type syntax only; it vanishes when the file is stripped.

```typescript
type Task = { name: string; done: boolean };
type Formatter = (task: Task) => string;

const format: Formatter = (task) => `${task.name}: ${task.done}`;
```

Those aliases are promises about shape. Assigning a string where `done` should be a boolean breaks the promise, and the checker should report the mismatch before the program runs [?].

```typescript
const badTask: Task = { name: "parse", done: "no" };
```

I did not compile that line on the research host, so the exact message is not quoted here [?]. The shape of the error is the useful part: the `done` property is declared as a boolean, while the value `"no"` is a string. Once the object is built somewhere else, a function parameter typed `Task` still tells callers what they may rely on. The compiler cannot see the future, but it can read a label.

The distinction between annotation and inference matters in reviews. An explicit annotation on an exported function is a promise to callers, and the compiler enforces it inside the body. An inferred local type is an implementation detail that can change as the code changes, which is exactly what you want for a temporary `total`. A promise to callers is architecture. A type on a temporary variable is a sticky note.

A function declaration can carry annotations in three places: each parameter, the return value, and any generic type variables in angle brackets. You do not have to fill all three for the checker to help.

Annotating the parameter is usually enough to catch a mistaken call, and adding the return type makes the function's promise visible to the next reader. If you leave both off, TypeScript still infers them from the body, which works for private helpers and hides the contract for exported ones. Leave every door unlabeled and visitors will start opening them at random.

I keep annotations at the boundaries of a module. Let the compiler infer local variables such as `const total = count * 2`, and write explicit types on exported functions so callers know the contract. That balance keeps the code readable and still gives the checker enough information to help. It also means a function signature is the first place I look when a type error points somewhere confusing. The error message may ramble, but the signature usually knows what it did.

## Narrowing unions

A union type says a value can be one of several types, written with a vertical bar such as `number | string`. The Handbook's `padLeft` example starts with a parameter of exactly that union type and passes it to `repeat`, a function that accepts only a number. TypeScript complains.

The Handbook quotes the reasoning: "TypeScript is warning us that we're passing a value with type number | string to the repeat function, which only accepts a number, and it's right" [S3]. The compiler is not being dramatic. The value really could be a string, and strings do not know how to repeat.

You resolve the complaint by narrowing. A type guard is a runtime check that tells the compiler which member of the union you have in a given branch. In the example, an `if (typeof padding === "number")` test narrows `padding` to `number` inside the block, so the call to `repeat` becomes valid there [S3].

```typescript
function padLeft(padding: number | string, input: string): string {
  if (typeof padding === "number") {
    return " ".repeat(padding) + input;
  }
  return padding + input;
}
```

After the guard, the remaining branch treats `padding` as a string. The compiler follows the control flow through the `return` statements and keeps the two types apart. That is why narrowing feels like magic the first time: the compiler is not guessing, it is reading your runtime checks and updating what it knows in each branch. It is less a fortune teller and more a very literal lawyer.

The two small call shapes below show what each branch is really for. `padLeft(3, "x")` takes the number branch and pads with spaces, producing `"   x"`. `padLeft("3", "x")` skips that block and concatenates the text, producing `"3x"`. The parameter annotation admits both inputs; the guard picks the path at the call site.

Guards work on values that exist at run time, so they fit naturally around checks you would write anyway. `typeof` returns a string such as `"number"` or `"string"`, and the compiler reads the comparison to split the union [S3]. Remove the guard and the error comes back; write a guard that misses a member, and the compiler still sees the unhandled case in the remaining code. That back-and-forth is the main loop of type-driven development. You write a sentence, the compiler argues, and eventually you both calm down.

I could not reproduce the compiler's diagnostic on the research host because `tsc` is not installed there [?]. The code above follows the Handbook's example [S3]; run it through your own compiler to watch the error appear before you add the guard. If you are using Node's type stripping, remember that no type checking happens at run time, so the guard is still real code that executes [S9]. The annotation disappears, but the guard stays on the payroll.

Narrowing also explains why union types are worth writing. A function that accepts `number | string` documents both allowed inputs, and the guards inside it prove that each case is handled. When you add a third member to the union later, the compiler points at every branch that has not been updated yet. That is the kind of maintenance help I want from a type system. A good union is a to-do list that files its own follow-up tickets.

Values that arrive from outside the program need a guard even when an annotation says what shape to expect. A value read from a file or a network response starts as ordinary JavaScript at run time, and the annotation is erased before execution [S9].

Checking the value with `typeof` or with a condition on its properties before using it is the same kind of guard shown above. The check earns its place at run time, and it also gives the compiler something useful and concrete to follow through the whole rest of the function. Trust the annotation in a browser tab and the file from the server can send you anything it likes.

## Generics and type operators

Generics let a component work over a variety of types rather than a single one [S4]. The Handbook defines a type variable as "a special kind of variable that works on types rather than values" [S4]. You can see the idea in the identity function, which returns whatever it receives while keeping the type intact. It is a coat check that hands back the exact coat you left, with no vague promises about outerwear anywhere in the building.

```typescript
function identity<Type>(arg: Type): Type {
  return arg;
}

const word = identity("hello");
const amount = identity(42);
```

The `<Type>` in the declaration is the type variable. When you call `identity("hello")`, the compiler fills it in as `string`; for `identity(42)`, it becomes `number`. Without generics you would either write one function per type or fall back to a very loose type and lose the connection between input and output. That connection is the whole point, and dropping it is how a type system becomes expensive decoration.

You do not usually write the type argument yourself. The compiler infers it from the value you pass, so `identity("hello")` is enough; `identity<string>("hello")` is the explicit form when you want to be clear. The Handbook's point is that the same function body works across types because the type variable stands in for whichever one you supply [S4].

Creating Types from Types lists more ways to express a type in terms of another [S5]. The list includes `keyof`, `typeof`, indexed access, conditional types, mapped types and template literal types. I use `keyof` and mapped types most often when deriving one object type from another, as in this example that turns each property of `Options` into a boolean flag.

```typescript
type Options = { debug: boolean; retries: number };
type Flags = { [K in keyof Options]: boolean };
```

Here `keyof Options` produces the property names of `Options`, and the mapped type walks those names to build a new type. The resulting `Flags` has a `debug` key and a `retries` key, both typed as booleans. The Handbook presents mapped types and template literal types as tools for building types from existing ones [S5]. A conditional type chooses between types based on a check, while a template literal type builds a string type from a pattern; both stay in the type layer and disappear when the file is stripped.

Reach for these operators when a type already exists in one shape and you need a related shape without repeating every field by hand. My rule of thumb is to write the plain type first.

If two types share a structure and drift apart in review, derive the second with a mapped type or `keyof`. If the derivation needs more than a line, the type is probably trying to tell me the data model should be split. When a type needs its own type just to stay in line, somebody has definitely lost control of the entire org chart and several filing cabinets.

Generic type arguments become useful when inference cannot see the relationship you mean. Writing `identity<string>("hello")` states the choice out loud and prevents a broad call from settling on a wider type than you intended. In ordinary code I let inference work and add the explicit argument only when a compiler error or a review comment shows that the connection was lost. The angle brackets are type syntax and vanish when the file is stripped [S9].

## Configuring a real project

A `tsconfig.json` file is where a TypeScript project tells the compiler how to check code. The `strict` option turns on the strict mode family, and the reference page notes: "Since TypeScript 6.0, strict is enabled by default" [S6]. Even so, I write `"strict": true` explicitly so a reader can see the intent.

The same page warns that future versions may add stricter checks, which means a compiler upgrade can surface new errors in code that used to pass [S6]. A compiler upgrade is a surprise inspection, and the inspector is already in the building.

The `module` option decides how imports and exports are emitted. The reference page says: "You very likely want \"nodenext\" for modern Node.js projects and preserve or esnext for code that will be bundled" [S7]. That sentence is the clearest guidance I found for matching the compiler to the runtime in front of you. For a Node project, choose `nodenext`; for code headed into a bundler, choose the option the bundler expects. Guessing here is how a clean import turns into a module system feud.

Node's TypeScript documentation recommends a specific set of compiler options when you plan to run files with type stripping: TypeScript 5.8 or newer, plus `noEmit`, `target: esnext`, `module: nodenext`, `rewriteRelativeImportExtensions`, `erasableSyntaxOnly` and `verbatimModuleSyntax` [S9]. A minimal config for that workflow looks like this.

```json
{
  "compilerOptions": {
    "strict": true,
    "module": "nodenext",
    "target": "esnext",
    "noEmit": true,
    "rewriteRelativeImportExtensions": true,
    "erasableSyntaxOnly": true,
    "verbatimModuleSyntax": true
  }
}
```

`noEmit` means the compiler checks without writing output files, which fits a workflow where Node runs the source directly. `erasableSyntaxOnly` rejects syntax that cannot be stripped cleanly, a topic the next section covers [S8]. The remaining flags match the recommendation in Node's documentation [S9].

Read the block as one workflow rather than isolated switches: `strict` controls how much checking happens, `module` and `target` describe the output environment, and the other options keep the source within what Node can strip [S6], [S7], [S9]. When two settings disagree about the module format, the compiler reports the conflict at the import line, so start with module resolution and work outward.

If a setting is unfamiliar, change it in a scratch project and read the compiler's reaction before touching the real one. A tsconfig copied from the internet is a loaded weapon with a friendly comment.

I could not run this config through a real `tsc` on the research host, so treat the snippet as a starting point from the documentation rather than a tested build [?]. After you install TypeScript, change one option at a time and read the errors. The compiler reports every file that breaks under a stricter setting, which makes the tradeoff visible in the error list.

Strictness is easier to adopt when you know which error came from which switch. Add `strict` first and fix the complaints it exposes before turning on the Node-specific options. That order separates a real JavaScript mistake from a mismatch between the source and the runtime's stripping rules. If a new option produces a long list, take one file at a time and keep a note of the version that produced it.

One deprecation deserves a flag. The `module` reference notes that the UMD module option was deprecated in TypeScript 6.0 and removed in TypeScript 7.0 [S7]. If your project still sets `module: "umd"`, that setting is on its way out. Check the module reference for the replacement that matches your target [S7]. A dead option in a config file does not announce itself; it waits for the worst possible build.

## Running TypeScript

Node can run TypeScript files directly, starting with support added in v23.6, but only files that contain erasable syntax [S8]. Erasable syntax is TypeScript that can be removed by replacing it with whitespace, leaving valid JavaScript behind.

Node's documentation states that it will execute files containing only erasable syntax, and that it "will replace TypeScript syntax with whitespace, and no type checking is performed" [S9]. Type stripping reached stable status in v25.2.0 and v24.12.0 [S9]. It is a paper shredder that happens to leave the envelope's contents intact.

The constraints matter more than the party trick. The `erasableSyntaxOnly` reference lists constructs that cannot be erased, including enums, namespaces with runtime code, parameter properties, `import =` and `export =`, and angle-bracket style type assertions [S8]. Those constructs either create runtime values or need a rewrite that plain whitespace cannot express. Rely on one and the built-in path rejects the file. Node does not negotiate with syntax it cannot delete.

On the research host, `hello.ts` held one typed constant and a log call:

```typescript
const greeting: string = "hello from TypeScript syntax";
console.log(greeting);
```

Running `node hello.ts` with Node v24.24.0 printed `hello from TypeScript syntax` [local]. No configuration file and no compiler install were involved. That run confirms the stable stripping behavior on the local 24 line for this simple case.

The result also shows what stripping does not do. No diagnostic appeared for the annotation, because none was checked; the file only ran [S9]. If the annotation were wrong, the same run would still print the same line. That is convenient for execution and a good reason to keep the compiler in the loop when type correctness matters. Stripping is a fast getaway driver with no interest in whether the car is stolen.

The other path is the TypeScript compiler itself. The npm registry lists `typescript` at version 7.1.2 on the `latest` tag as of 2026-12-22, with a `tsc` binary in the package [S10]. The 7.1 release was announced on 2026-12-17 [S11]. `tsc` is the program that performs the type checking; Node's built-in stripping deliberately skips that step [S9]. Use `tsc` when you want errors found, and use Node's stripping when you want a fast run of erasable code.

Which path fits depends on what you need from the toolchain. Type stripping is quick and needs no install beyond Node, but it cannot check types and rejects non-erasable syntax [S9]. The full compiler can check types and accepts the wider language, at the cost of an install, a version to pin and a build step. Many projects use both: the compiler checks in a dedicated step, and Node or a bundler runs the code. The checker minds the gate while the runtime drives the truck.

I did not install the compiler on the research host, so I cannot quote its diagnostics or exit codes from a local run [?]. The version numbers above come from the registry metadata fetched 2026-12-22 [S10]. Exact compiler messages also vary by TypeScript version, so copy them from your own run before searching for help.

## Migrating and version choices

My migration order is boring on purpose. Turn on checking with `strict` first, run the code with Node's type stripping or with the full compiler, and remove non-erasable syntax before you depend on stripping [S6], [S8], [S9]. Each step gives you a working program and a shrinking list of complaints, which is easier to review than one giant patch. Boring migration orders are the only ones that survive a code review.

The most common blocker I expect in a real codebase is an enum, every single time. The `erasableSyntaxOnly` page names enums among the constructs Node cannot strip [S8]. A union of string literal types is the usual replacement, and it erases cleanly because a type alias disappears at run time.

```typescript
// Before: not erasable by Node type stripping
enum Mode { Fast, Safe }

// After: erasable
type Mode = "fast" | "safe";
```

Update the places that read `Mode.Fast` to use `"fast"` instead. The compiler will point at each one after you delete the enum. This rewrite keeps the same set of allowed values in the type system while leaving plain JavaScript behind after stripping [S8]. Deleting an enum is a controlled demolition, and the compiler supplies the map.

Versions move quickly around this toolchain. The npm registry showed `typescript` at 7.1.2 on 2026-12-22 [S10], and the 7.1 announcement is dated 2026-12-17 [S11]. The release notes for each major version are the authority on behavior changes; here the only removal I verified is the UMD module option in the module reference [S7].

I did not read the TypeScript 7.0 and 7.1 release notes in full, so I cannot list every breaking change beyond the UMD removal; treat detailed upgrade claims as unconfirmed until you read those notes [?].

The 6.0 release notes were only partially read during research, covering a piece about inference and `this`-less method-syntax functions [S12]. Older behavior changes from that release should be checked against the full notes before you rely on a summary [?]. Pin the compiler version in your lockfile. A lockfile without a pinned compiler is a rumor with a version number.

The version cadence is another reason to pin. TypeScript 7.1 was announced on 2026-12-17, and the npm `latest` tag pointed at 7.1.2 on 2026-12-22 [S10], [S11]. If your project floats on `latest`, a fresh install can move you across a major version between two builds. Write the version down and upgrade on purpose. Nobody ever got promoted for a build that broke itself overnight.

The migration also needs a stopping rule. Start with one file and one annotation, run both commands, and fix the first complaint before adding more. When the checker is quiet on that file, move on to the next small boundary in the project and repeat the loop. This slow loop is less dramatic than a branch-wide rewrite, and it still leaves a working program after every step.

To put this into practice, take one JavaScript file and add a single annotation such as `const greeting: string = "hello"`. Create the `tsconfig.json` shown earlier, run the file with `node`, and then install TypeScript 7.1.2 and run `tsc` with `noEmit` enabled. Fix the first error and run both commands again. That loop teaches the compiler's habits faster than reading a changelog in one sitting.

## Further reading

These are the six sources I would hand to anyone learning the compiler's rules. Each one covers a section above in more depth, and each is worth reading before you configure a real project.

- [TypeScript Handbook](https://www.typescriptlang.org/docs/handbook/intro.html) - the official starting point.

- [Everyday Types](https://www.typescriptlang.org/docs/handbook/2/everyday-types.html) - the type vocabulary for ordinary application code.

- [Narrowing](https://www.typescriptlang.org/docs/handbook/2/narrowing.html) - shows how runtime checks teach the compiler about unions, with worked examples and a longer walkthrough.

- [TSConfig: strict](https://www.typescriptlang.org/tsconfig/strict.html) - explains the default strictness.

- [TSConfig: module](https://www.typescriptlang.org/tsconfig/module.html) - the clearest rule for choosing `nodenext` versus bundler settings, with the exact wording.

- [Node.js Modules: TypeScript](https://nodejs.org/api/typescript.html) - the official limits and recommended tsconfig for running TypeScript in Node.
