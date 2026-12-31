---
title: "SQL and PostgreSQL for application data: a practical guide"
slug: "sql-postgresql-practical-guide"
summary: "Design a small schema with constraints, write joins and an atomic upsert, choose the right index, and read EXPLAIN output to see what PostgreSQL actually did."
published: "2026-12-22"
updated: "2026-12-22"
featured: "false"
tags: [sql, postgresql, databases]
reading_time: "20"
table_of_contents: "true"
---

## Overview

SQL, short for Structured Query Language, is the language for describing and querying sets of rows in a relational database, and PostgreSQL is a relational database system that enforces rules, indexes data and shows you its query plans. A **table** is a named set of rows with a fixed list of columns; a **row** is one record, and a **column** is one named field with a data type. PostgreSQL 19 was released on November 19, 2026, and the current documentation set is version 19.

Databases are one of the few places where a carefully placed typo can outlive the person who made it.

The relational part means tables can be related through matching values, and SQL joins use those matches to build a single result set. A **schema** is the collection of tables and other objects that define one database. A **constraint** is a rule the database enforces, such as the price column in the demo table having to stay above zero. The examples in this article build a small `items` table with a SKU, a name, a price, JSONB attributes and an update timestamp.

The practical advantage is that PostgreSQL does the hard integrity and concurrency work if you meet it halfway. Declare constraints and bad rows are rejected at write time instead of discovered in a report next quarter. Match the index type to the query and let `EXPLAIN` show the plan. PostgreSQL will happily store nonsense in a text column; it only stops you where you declared a rule. The database is like a very literal customs officer: it checks the forms you gave it and ignores everything you forgot to mention.

The SQL and output below were run on a temporary PostgreSQL 18.6 cluster that the researcher created, queried with `psql`, and then removed. A **cluster** is a database server instance with its own data directory and configuration, and `psql` is PostgreSQL's command-line client. The documentation cited is version 19, so the feature checks note where the two versions differ.

This article covers tables and constraints; queries and joins; indexes; reading query plans; transactions and isolation; upserts and JSONB; and version support. It leaves out replication, partitioning, extensions beyond the core distribution, ORMs, connection poolers and cloud-provider setup. Commands ran in PowerShell on Windows; exact output is quoted below.

The examples assume you can connect to a database and run a SQL statement, but they define each new term as it appears. A **query** is a statement that reads data, and a **statement** is one command sent to the server. SQL keywords are not case sensitive in PostgreSQL; writing `create table` or `CREATE TABLE` produces the same statement. The examples use lowercase for keywords and preserve the case of names and string values.

## Tables and constraints

A constraint is a rule the database enforces for every row that is inserted into or updated in a table. The PostgreSQL documentation says a user who tries to store data that would violate a constraint gets an error, and that this applies even when the value came from a default definition. A **check constraint** is the most generic kind: it accepts a Boolean expression that must hold, such as `price > 0`. A rule the database checks itself is one fewer rule your application can forget at 3 a.m.

The demo table combines a primary key, a unique column, not-null rules, a check and two defaults:

```sql
create table items (
  id bigint generated always as identity primary key,
  sku text unique not null,
  name text not null,
  price numeric(10,2) check (price > 0),
  attrs jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
```

A **primary key** is the column that uniquely identifies each row, and `generated always as identity` makes PostgreSQL assign the `id` value automatically. `text` stores variable-length strings, and `numeric(10,2)` stores exact decimal numbers with two digits after the point. `jsonb` stores JSON in a binary form, `timestamptz` stores a timestamp with a time zone, and `now()` returns the current transaction time. **Not null** means the column must receive a value, and a **default** is the value used when an `INSERT` omits the column.

The types in that table set the shape of each column before any constraint runs. A **data type** is the rule for what values a column can store and which operations work on them. `bigint` is a 64-bit integer, `text` has no length cap here, and `numeric(10,2)` stores exact two-decimal prices.

The identity primary key supplies and protects the `id` column, while the unique `sku` rule is a separate **natural key**. A natural key carries real-world meaning and happens to be unique, such as a stock-keeping unit; the generated `id` is a surrogate key the database invents for the row. A surrogate key has no opinion about your business logic, which is exactly why it exists.

An `INSERT` names the columns it supplies and lets the rest fall back to their defaults. The **insert** statement adds a row, and an omitted column falls back to its default; a not-null column with no default cannot be omitted. That is why the demo upsert can name only `sku`, `name`, `price` and `attrs` while `id` and `updated_at` still get values. A default is evaluated when the insert runs, and it is subject to the same constraints as a value typed in the statement.

The `check (price > 0)` rule rejects a zero or negative price, including one supplied by a default. A **default** never bypasses a constraint, so a default of `0` on this column would still be refused according to the documentation. The following insert asks for a price of zero:

```sql
insert into items (sku, name, price)
values ('B-2', 'Bad price', 0);
```

That statement should fail with a check constraint violation; the exact message was not captured in the evidence pack `[?]`. Constraints can be named with the `CONSTRAINT` keyword so error messages identify the rule instead of printing a generated name:

```sql
price numeric(10,2) constraint price_positive check (price > 0)
```

Named constraints are worth the extra typing when an application logs the error, because the name tells the reader which rule fired. PostgreSQL allows several constraints on one table, so the names help distinguish the check from the not-null and unique rules beside it. The server applies constraints on every insert and update, so application code cannot skip them by connecting with a different client; the rule lives with the data. An anonymous constraint error is a smoke alarm that screams in a language nobody speaks.

The `unique` constraint on `sku` prevents duplicate SKUs and is backed by an index. A unique constraint therefore pays for a lookup structure as well as enforcing a rule, which is worth remembering before adding unique columns casually. The query plan later in this article uses an index named `items_sku_key`, which is the name PostgreSQL derives automatically from that table and column pair. That naming detail is a useful clue when reading a plan: the index under a constraint has a predictable name.

A constraint can only reject what it understands. A check on `price` says nothing about whether `name` is meaningful, and `text` will accept an empty string without complaint. Constraints are the rules you wrote, nothing more. The table design above covers the obvious numeric and uniqueness rules; business rules about acceptable values belong in checks or in the application that writes the rows. The database will guard the door you built and cheerfully ignore the window you left open.

## Querying and joins

A **table expression** computes a table. The documentation describes it as a `FROM` clause optionally followed by `WHERE`, `GROUP BY` and `HAVING` clauses. Read those clauses as a pipeline: `FROM` names the source rows, `WHERE` filters individual rows, `GROUP BY` groups rows that share values, and `HAVING` filters the groups. A **predicate** is a condition that evaluates to true or false, which is what `WHERE` and `HAVING` take. A pipe that filters first and counts later is a recipe worth keeping on the wall in letters three feet tall.

The `SELECT` list says which columns or expressions appear in the output, and `FROM` says where the rows come from. The two clauses are read together, so a query that names `i.sku` in the select list also needs the alias `i` in the from list.

**Joins** combine rows from two tables. PostgreSQL documents inner joins, outer joins and cross joins. An **inner join** returns only pairs that satisfy the join condition, while a **left join** keeps every row from the left table and fills the right side with nulls where no match exists. A **cross join** pairs every row with every row; the documentation notes that `FROM T1 CROSS JOIN T2` is equivalent to `FROM T1 INNER JOIN T2 ON TRUE`. A cross join on two large tables is how a small query becomes a company-wide incident.

The demo has only one table, so add a small table of tags for the join examples:

```sql
create table item_tags (
  sku text not null,
  tag text not null
);

select i.sku, i.name, t.tag
from items i
join item_tags t on t.sku = i.sku;

select i.sku, t.tag
from items i
left join item_tags t on t.sku = i.sku;
```

A **table alias** is the short name after the table in `FROM items i`, which lets the query write `i.sku` instead of the full table name. The first query keeps only items with a matching tag row. The second keeps every item, showing `null` in the tag column when an item has no tags. These join queries were not run on the research host because the tag table was not part of the recorded demo, so their output is unverified `[?]`.

Aliases become essential when joined tables share column names. A wrong `on` condition produces a cross join with extra rows, not a syntax error. In a left join, the `null` filler marks a missing match, distinct from an empty tag value. If the tag table has no row for an item, the left-joined result still includes the item, which is usually what a report wants. A typing mistake in a join condition does not throw; it multiplies your rows and calls it a success.

`WHERE`, `GROUP BY` and `HAVING` let the same table expression answer summary questions. This query counts tag rows per SKU and keeps only SKUs with more than one tag:

```sql
select sku, count(*) as tag_count
from item_tags
group by sku
having count(*) > 1;
```

`count(*)` is an **aggregate function**, meaning it collapses many rows into one value, and `as tag_count` names the output column. `GROUP BY` forms one group per SKU, and `HAVING` filters those groups after counting. The query was not run in the recorded demo, so its output is unverified `[?]`. The difference between `WHERE` and `HAVING` matters here: `WHERE` would filter rows before they were grouped, while `HAVING` filters the counts that result.

A filter before grouping has a different effect from a filter on the group. Running `select sku, name from items where price > 10;` keeps only the rows whose price passes the condition, so the result has one row per surviving item. That query was not run in the recorded demo, so its output is unverified `[?]`. A condition on a single row belongs in `WHERE`; a condition on an aggregate result belongs in `HAVING`.

Join order matters when you mix join types. The documentation says that without parentheses, `JOIN` clauses nest left to right. Add parentheses when a later join should apply to a joined result rather than to the next table in line. That rule is easy to miss when a query mixes an inner join with a left join, and the parenthesized form makes the intent readable to the next person.

A query becomes easier to read when you name each clause's role. `FROM items i` names the rows and their alias. `JOIN item_tags t on t.sku = i.sku` pairs each item with its tags and drops unmatched rows. The `select` list then picks the columns to display. Keeping those roles separate makes it easier to move a filter into `WHERE` or a group condition into `HAVING` without losing track of the row count.

## Indexes

An **index** is a data structure that lets PostgreSQL find matching rows without reading the whole table. The documentation warns that indexes also add overhead to the database as a whole, so they should be used sensibly. The overhead is the price of keeping the lookup structure current on every write to the table; an index that no query uses is a cost with no matching benefit. An index is a filing cabinet the database maintains whether or not anyone ever opens it.

`CREATE INDEX` defaults to a B-tree, which handles equality and range operators and can return sorted data. A **B-tree** is a balanced tree that keeps keys in sorted order, which is why it serves equality checks and range scans; a sequential scan reads the table row by row and is what an index avoids when the lookup is selective. A **selective** lookup matches a small fraction of the rows, so reading a few index entries is cheaper than reading the whole table.

Other index types in the core distribution are Hash and GiST, SP-GiST, GIN, BRIN, plus the `bloom` extension. GIN indexes are **inverted indexes**, which the documentation describes as appropriate for values containing multiple components, such as arrays. An inverted index stores an entry for each component value, so a query that asks which rows contain a particular tag can find those entries directly. For the `attrs` JSONB column in the demo, a GIN index looks like this:

```sql
create index items_attrs_gin on items using gin (attrs);
```

That statement was not part of the recorded run, so no creation output or query plan using it is quoted here `[?]`. Use it when queries filter on keys or array elements inside `attrs`; the B-tree on `sku` from the unique constraint is the right tool for equality lookups on a SKU, and the demo's plan shows it being used.

The choice follows the query: a scalar equality against `sku` fits a B-tree, while membership inside a JSONB array fits an inverted index. Picking an index before knowing the query is like buying a lock for a door you have not built yet, or even found the wall for.

The unique constraint's index is created automatically, and that is why the plan can name `items_sku_key` without any explicit `create index` statement in the demo. Adding an index by hand is a deliberate choice about one query shape. Before adding one, find its query and compare plans with and without the index. The documentation's advice to use indexes sensibly is easier to follow when each index has a query attached.

## Reading the plan

`EXPLAIN` shows how PostgreSQL intends to run a statement, and the documentation says the cost estimates are the planner's guesses in arbitrary units. Adding `ANALYZE` causes the statement to actually execute, not only plan it, and adds real execution timing and row counts, while `BUFFERS` reports cache hits and reads. The exact query and output from the local run were:

```sql
explain (analyze, buffers, costs off)
select sku, attrs->>'color' from items where sku = 'A-1';
```

```
 Index Scan using items_sku_key on items (actual time=0.006..0.007 rows=1.00 loops=1)
   Index Cond: (sku = 'A-1'::text)
   Index Searches: 1
   Buffers: shared hit=2
 Planning Time: 0.239 ms
 Execution Time: 0.019 ms
```

An **index scan** means PostgreSQL located the matching row through an index rather than scanning the whole table from start to finish. `Index Cond` shows the condition used to descend the index, and `Index Searches` counts how many times it did that. `COSTS OFF` hid the planner's estimated cost so the actual path and timing stand out.

On a one-row demonstration table these times prove the plan shape rather than performance; they are not a benchmark `[?]`. Quoting a 0.019 ms timing from a one-row table as a performance result would be like bragging about your commute from the bedroom to the bathroom.

The `Buffers` line separates two sources: a shared hit means the page was already in PostgreSQL's shared memory cache, while a read means it had to be fetched from outside that cache. A plan full of hits has avoided reads the same query might otherwise cause. For the local run, two hits describe a warm cache for a one-row lookup, which is another reason the timing is not a benchmark `[?]`.

Read the plan from the innermost line outward. Here one index scan uses the unique index. `actual time=0.006..0.007` gives first-row and last-row times in milliseconds, `rows=1.00` is the actual row count, and `loops=1` says the node ran once. `Planning Time` and `Execution Time` cover the whole statement, from an executed run rather than the planner's guess. A **plan node** is one step in that tree, and the indentation shows which step feeds which.

The query selects `sku` and the `color` key of `attrs` for one SKU. `attrs->>'color'` extracts a JSONB key as text, so the query can read a field inside the JSONB document without a separate column for color. The `->` operator retrieves a JSONB member and `->>` retrieves it as text, which is why the `EXPLAIN` query used the text form.

The plan shape tells you whether the index was used, and the timing tells you how much that actually mattered on this particular run. A sequential scan on a large table would show `Seq Scan` instead of `Index Scan`, and that is the line to look for after adding an index. Compare plans before and after a schema change rather than guessing from the query text.

The local run executed the statement because of `ANALYZE`, so do not run it casually against a statement that writes data. Asking for a plan is free; asking for the plan plus the execution is a small favor with side effects.

## Transactions and isolation

A **transaction** groups statements so they take effect together, and an **isolation level** controls what a transaction is allowed to observe from other concurrent transactions. PostgreSQL's default is Read Committed. The documentation notes that you can request any of the four standard isolation levels, but PostgreSQL implements three distinct levels internally: Read Uncommitted behaves like Read Committed.

The documentation's isolation table lists four prohibited phenomena. A **dirty read** observes data written by a transaction that has not committed. A **nonrepeatable read** sees the same row change between two reads in one transaction.

A **commit** makes a transaction's changes permanent and visible to later transactions, while a **rollback** discards every one of them. A **phantom read** sees new rows appear on a repeated query. A **serialization anomaly** is a result that could not occur in any serial order of the transactions.

The documentation's table maps each level to the phenomena it prevents, and Serializable prevents all four; Serializable gives a result equivalent to running the transactions one at a time. The isolation level controls visibility; the transaction boundary makes the update and insert land as one unit, so a failure rolls back both.

That split is why a transfer between two rows can be wrapped in a transaction even when the isolation level stays at the default. A transaction is a sealed envelope; the isolation level decides who can peek through the paper.

A transaction starts with `BEGIN` and finishes with `COMMIT`, which makes its changes durable. This example updates one item and inserts another inside one transaction:

```sql
begin;
update items set price = 12.50 where sku = 'A-1';
insert into items (sku, name, price) values ('A-2', 'Gadget', 10.00);
commit;
```

If something goes wrong before `COMMIT`, `ROLLBACK` discards the changes instead; the documentation covers both endings. To request a stricter level, name it when the transaction starts:

```sql
begin isolation level serializable;
select price from items where sku = 'A-1';
commit;
```

The transaction and isolation snippets were not executed in the recorded demo, so their output is unverified `[?]`. A transaction that only reads still takes an isolation level, so the second snippet is valid in shape even though it changes nothing. The first snippet is the shape to copy when two statements must succeed or fail together.

The default level is a starting point, not a guarantee about every query. Read Committed lets each statement see data committed before that statement began, which is why the documentation describes it as the default. Serializable costs more in coordination between concurrent transactions, so reach for it when a transaction's result depends on other rows staying consistent with each other.

The documentation's isolation table is the place to check which anomaly a level prevents before raising it. Raising isolation is like hiring more security guards; it costs something, and you should know which door you are guarding.

## Upserts and JSONB

An **upsert** inserts a row or updates the existing row when a conflict occurs. PostgreSQL's `INSERT ... ON CONFLICT DO UPDATE` gives an atomic insert-or-update outcome, and the documentation says that, absent an independent error, one of those two outcomes is guaranteed even under high concurrency. **Atomic** means no other transaction sees a half-finished outcome. The statement is one command, so the database handles the race between two clients trying to insert the same SKU.

The `ON CONFLICT (sku)` clause names the conflict target, the unique rule that defines a conflict; because the demo's `sku` column is unique, a second `A-1` triggers the update path. `excluded` is the pseudo-table holding the row that was proposed for insertion. The `excluded` row carries the values from the failed insert, which is why the update can refer to `excluded.name` and `excluded.price`. Two clients racing to create the same widget is exactly the situation an upsert was invented for, and exactly the situation a hand-written check-then-insert plan loses.

The recorded run inserted a widget, then inserted the same SKU again with a new name and price:

```sql
insert into items (sku, name, price, attrs)
values ('A-1', 'Widget', 9.99, '{"color":"red","tags":["a","b"]}')
on conflict (sku) do update
  set name = excluded.name, price = excluded.price, attrs = excluded.attrs, updated_at = now()
returning id, sku, price;
```

The first insert returned:

```
 id | sku | price
----+-----+-------
  1 | A-1 |  9.99
(1 row)

INSERT 0 1
```

The second insert used the same `A-1` SKU with the name `Widget Pro` and price `12.50`, and the same statement returned:

```
 id | sku | price
----+-----+-------
  1 | A-1 | 12.50
(1 row)

INSERT 0 1
```

The same `id` and the new price show that the conflict path updated the existing row instead of inserting a second one. The `updated_at` column is set to `now()` only on the update path. The `INSERT 0 1` tag that follows the returned row means one row was affected, even though the conflict path performed an update. The documentation adds a permission detail: `INSERT ... ON CONFLICT DO UPDATE` requires `UPDATE` privilege in addition to `INSERT`.

`RETURNING` is the clause that asks an `INSERT` to hand back columns from the affected row. It is why the recorded statement printed `id`, `sku` and `price` even when the conflict path performed an update instead of an insert. Without `RETURNING`, the statement would still report a command tag but would not print the row's values. The command tag is a receipt; `RETURNING` is the actual item.

PostgreSQL 19 also documents `ON CONFLICT DO SELECT`, an atomic insert-or-select form it calls idempotent insert or get-or-create. **Idempotent** means that running the same statement a second time leaves the same result as running it once. It requires a `RETURNING` clause and is documented for version 19; the local demo ran 18.6, so test it on 19 before relying on it `[?]`. The 19 release announcement lists get-or-create behavior among the developer features, which is why the caveat matters for a server still on 18.x.

JSONB values can be expanded into rows. The local query expanded the tag array for each item:

```sql
select sku, jsonb_array_elements_text(attrs->'tags') as tag from items;
```

```
 sku | tag
-----+-----
 A-1 | a
 A-1 | c
(2 rows)
```

The output shows `a` and `c` because the second upsert replaced the earlier tags with `["a","c"]`. `jsonb_array_elements_text` expands a top-level JSON array into one text value per element, while `jsonb_each_text` expands an object into key and value text pairs, and `jsonb_extract_path_text` pulls one path out as text. For an object, a call such as `jsonb_each_text(attrs)` would return key and value pairs; that query was not run in the recorded demo `[?]`.

A **set-returning function** returns many rows from one call; placing one beside `sku` in the select list repeats that `sku` value for each array element. JSONB keeps the document as one column, so a key can be added without a schema change; the cost is that queries must use these operators to read inside it. One column that behaves like a drawer full of smaller drawers is convenient until you need to find a fork.

## Versions and upgrades

PostgreSQL 19 was released on November 19, 2026, and the PostgreSQL Global Development Group describes a new major version about once a year. Each major version is supported for five years after its initial release. Major-version upgrades require a dump and reload or the `pg_upgrade` tool; small version upgrades within a major release are the usual patching path.

The announcement and the versioning policy answer different questions: the announcement lists what 19 adds, and the policy says how long each major version keeps receiving fixes. Reading both before an upgrade tells you what you gain and how long you have. A support window is a calendar with a countdown on it, and the countdown does not pause for quarterly planning.

A **dump and reload** exports the data as SQL and rebuilds it in the new server, while `pg_upgrade` adjusts an existing data directory in place. Either path deserves a backup and a rehearsal on a copy before the real upgrade.

A **backup** is a copy of the data that can be restored if the upgrade fails, and a rehearsal is the same upgrade run against that copy first. A version's five-year window starts at initial release; once it ends, the release notes and security fixes stop. Planning an upgrade a year at a time keeps the jump small and tests the path while it is routine rather than urgent.

The local toolchain reported its version directly:

```
> psql --version
psql (PostgreSQL) 18.6
> psql -h 127.0.0.1 -p 55432 -U postgres -d postgres -At -c "select version();"
PostgreSQL 18.6 on x86_64-windows, compiled by msvc-19.44.35229, 64-bit
```

So the SQL in this article ran on 18.6 while the documentation cited is 19. That gap explains the caution around `ON CONFLICT DO SELECT`, which the 19 release announcement lists among the new get-or-create features. The 19 announcement also names `REPACK (CONCURRENTLY)`, the `pg_plan_advice` extension, and read-your-writes consistency on standbys; those features were not tested locally and their details are outside this article `[?]`. A **standby** is a replica server that follows a primary.

If your server reports 18.6, check `select version();` before using any feature that exists only in the 19 documentation. Documentation for a newer version is a brochure for a vacation you cannot take yet.

The official release announcement published on the PostgreSQL site is the primary source for the 19 changes, and it is dated the same day that the 19 documentation becomes current. If a server is still on 18.6, the 19 docs help plan the upgrade, but they describe features the running server cannot execute yet. The versioning policy page is the source for the five-year support window, while the release announcement is the source for what changed in 19. The two pages sit in different parts of the PostgreSQL site.

The five-year support window is the planning constraint. A server that stays on an old major version eventually leaves support, and the dump/reload or `pg_upgrade` step is a real migration with a test to run, not a checkbox. Check `select version();` first, compare it with the documentation version you are reading, and schedule the major upgrade with a rehearsal on a copy of the data.

A useful next step is to run `select version();` against every database you maintain and then write down the result beside the documentation version you are currently reading. That one query tells you whether a feature in the current docs is available on the server in front of you. When a major upgrade comes due, the rehearsal on a copy is the test that turns the migration from a hope into a checked step.

## Further reading

These are the sources the evidence pack recommends, each with a line on why it is worth reading.

- [PostgreSQL 19 release announcement](https://www.postgresql.org/about/news/postgresql-19-released-3449/) is the official announcement and the shortest list of what changed in the current major version.

- [PostgreSQL Tutorial](https://www.postgresql.org/docs/current/tutorial.html) is the official hands-on introduction to relational concepts and SQL.

- [PostgreSQL Constraints](https://www.postgresql.org/docs/current/ddl-constraints.html) gives syntax and semantics for check constraints and not-null rules, unique constraints, primary keys and foreign keys.

- [PostgreSQL Index Types](https://www.postgresql.org/docs/current/indexes-types.html) explains which index type matches which query shape, including GIN for arrays and JSONB.

- [PostgreSQL Transaction Isolation](https://www.postgresql.org/docs/current/transaction-iso.html) is the authoritative table of isolation levels and anomalies.

- [PostgreSQL INSERT](https://www.postgresql.org/docs/current/sql-insert.html) is the full `ON CONFLICT` reference behind upserts and get-or-create.
