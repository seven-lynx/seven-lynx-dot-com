---
title: "HoundMind: extending it"
slug: "houndmind-extending-it"
summary: "The tick loop and the intent board, writing a module, the REST and WebSocket contract, and the vendor library below it."
published: "2026-12-05"
featured: "false"
tags: [houndmind, pidog, raspberry-pi]
reading_time: "9"
table_of_contents: "true"
series: "a-complete-guide-to-houndmind"
series.part: "5"
---

## Overview

There are three seams in HoundMind, and they nest. Inside the runtime, a module reads and writes
context keys on a fixed tick. Over the network, the control API turns HTTP and one WebSocket into the
same command path a module uses. Below both, the vendor `pidog` library drives the servos and reads the
sensors, and knows nothing about HoundMind at all.

This part is the map of the three, quoted from `HOUNDMIND_PROGRAMMING_GUIDE.md`, `CONTROL_API.md`,
`MODULES.md` and `PIDOG_PROGRAMMING_GUIDE.md` at `v2026.11.16`. Which one you want is a question about
what you are changing: a behaviour is a module, a phone app is the API, and a servo sweep is the vendor
library.

## The runtime model

HoundMind runs a fixed-tick loop. Each tick reads the sensors, fuses them into perception, updates
scanning, navigation and behaviour, and then emits at most one motion command. Everything else in this
part is a consequence of that sentence.

Three objects carry it. `RuntimeContext` is the dict-like object every module reads and writes, and its
keys are contracts rather than conveniences. A `Module` has three methods - `start(context)`,
`tick(context)`, `stop(context)` - and a module that cannot start calls `self.disable(reason)` and
stops, rather than raising, unless it was registered `required=True`. And the tick rate is
`loop.tick_hz`, ten on the shipped profiles, where the budget for one tick is `1/tick_hz`.

The most important rule is about motion: **it never comes from a module writing an action string.**
Producers publish an intent to the `IntentBoard`, `motion_gateway` ranks them, runs the winner through
`act/interlock.py`, and publishes `motion_command`; `hal_motors` executes nothing else. That is why a
routine, a console button and a client all end up in the same place, and why the interlock is the one
thing a new module cannot route around.

`python -m houndmind_ai` takes two flags worth knowing before you write anything: `--config <path>` to
point at a settings file other than `config/settings.jsonc`, and `--dry-run`, which loads and validates
the config, builds the module registry, logs each module's verdict and exits 0 **without starting a
module, running a tick or touching the HAL**. A config error exits with status 2 before any hardware is
touched, so a bad key is a message rather than a twitch.

## Writing a module

The shape is three methods and a name, and `MODULES.md` is the page that tells you which context keys
are already taken and by whom - the index from a key back to the module that reads or writes it. Read
that before inventing a key: a second writer for one key is a race with a name.

The rules that matter, in the order a new module meets them:

- `start()` that cannot proceed calls `self.disable(reason)` rather than raising. A disabled module
  still appears in `GET /api/v1/modules` with its reason, which is how the console draws a dash instead
  of a zero.
- `tick()` gets one tick's budget and must not block it. A step that waits - a slow stand-up - belongs
  on the motor worker, which is the same rule routines follow with `params.wait`.
- Publish an intent, never a command. The gateway ranks, the interlock judges, and the HAL executes.
- Read validity flags rather than values. A sensor that did not answer publishes nothing, and every
  consumer checks rather than assumes, which is the property that makes disabling a module safe.

Testing is the pleasant part, because `tests/` is hardware-free by rule: `hal/fake.py`'s `FakeDogHAL`
records calls, models distance, IMU and battery validity, and takes the bus lock the vendor would. A
module needs nothing more than a two-method dummy context (`get` and `set`), which is what
`tests/test_sensor_health.py` shows.

## The control API in one screen

`CONTROL_API.md` is a **contract**: the web app in `services/web/` and the Android app HoundMind Remote
code against it, and within `v1` a change is additive. A field that is removed or renamed needs `v2` and
a deprecation window, and the route table in that file is asserted against the code by
`tests/test_api_routes.py`, which parses the markdown - so a route that exists in one and not the other
fails CI.

The base URL is `http://<pi-ip>:8420`, or the mDNS name the device advertises, which is whatever the Pi
is called plus `.local`. Everything under `/api/v1` is JSON, and `GET /` serves the web app itself.

Three routes answer without a token: `/api/v1/meta`, `/api/v1/health` and `/api/v1/pair`, the exchange
that produces a token. `/api/v1/whoami` is the fourth special case: it needs a token and no particular
scope, because naming a scope would refuse exactly the caller who needs to be told what their token
cannot do.

Authentication is a bearer header. The device token is the operator credential and carries all four
scopes; a paired client gets the first three:

| Scope | Grants |
|---|---|
| `state:read` | every read: state, scan, map, modules, decisions, history, camera tickets |
| `move` | `POST /command`, `/stop`, `/mode`, and walking to a place |
| `config` | `GET` and `PATCH /config`, place and routine writes, calibration runs |
| `admin` | pairing windows, people, logs, sessions, the support bundle - device token only |

The two camera routes take `?ticket=` because an `<img>` tag cannot set a header: mint one with
`POST /api/v1/camera/ticket`, valid 60 seconds and single use, and it buys `state:read` on one frame and
nothing else. The device token is not accepted in a query string, and that is a fix rather than a
restriction - it used to be, which put the credential for `move` and `config` into browser history and
access logs.

This is plaintext HTTP, and the token is the security boundary. The guide's own advice is the right
one: keep the dog on a network you trust, or set `api.host` to `127.0.0.1` and reach it through
`ssh -L 8420:localhost:8420`, and do not port-forward 8420 to the internet.

## The routes, grouped

The full table is around forty rows, and it divides into six groups worth knowing by name rather than
by row.

**Reads** are `state`, `scan`, `map`, `modules`, `repertoire`, `routines`, `places`, `decisions` and
`history`, all `state:read`. `map` is the interesting one: cells come back as `[ix, iy, hits]` in the
mapper's own indices - left and forward - capped at 4,000 cells with `count` uncapped and
`truncated: true` meaning "the rest is on the device, not in this response". An empty corner of a
truncated map is not unmapped space, which is the kind of sentence a client's rendering depends on.

**Commands** are `POST /command`, `POST /stop`, `POST /mode` and the routine and place runs, all `move`.

**Writes a person made** - the map, a place, a routine - come back through `PUT /api/v1/map`,
`POST /api/v1/places`, `PATCH /api/v1/places/{id}` and `POST /api/v1/routines`, and they are judged by
the same validators that load the files. `PUT /map` is versioned by `meta.rev`, and a stale revision is
a `409` carrying the current one rather than a silent overwrite.

**Live settings** are the narrowest group: `PATCH /api/v1/config` writes exactly four keys -
`behavior.action_cooldown_s`, `led.brightness`, `motors.min_action_interval_s` and
`navigation.safe_distance_cm` - and refuses anything else with the list in the body. A config write that
changes nothing is the bug that rule exists to prevent. `POST /api/v1/config/validate` answers the same
question without applying anything, and it answers `200` even when the answer is "refused".

**Operator routes** are the `admin` ones: pairing windows, people, sessions, logs and the support
bundle. `GET /api/v1/logs` filters server-side across a bounded scan and reports `truncated` honestly,
so `lines: []` means "no match in that window" rather than "no match in the log".

**The socket** is `GET /api/v1/events`, whose token travels in the `hello` frame rather than a header,
and which sends the same objects the reads return.


## Modes, and the stop that parks

The four modes gate **sources, not verbs**, which is the sentence that makes the rest of the behaviour
predictable. `services/api_commands.py` validates the name; the table in `kernel/commands.py` decides
what each mode admits.

| Mode | Sources that may command motion |
|---|---|
| `idle` | every source - autonomy on |
| `patrol` | every source - the navigator roams on its own |
| `manual` | client, route, routine, place, watchdog, system |
| `rest` | watchdog and system - parked |

`stop` is never gated by a mode, and any valid mode may be set from any other, including `rest` back to
`idle`, which hands the dog back to autonomy with no confirmation step. An unknown name is a `400`
listing the four accepted values, and every change is published as a `mode_changed` event.

`POST /api/v1/stop` is a mode change as well as a stop: it sets `rest`, and the answer carries
`{"accepted": true, "action": "stop", "mode": "rest"}`. That is not belt and braces, it is a fix - a
stop that only cleared the motion in flight was overwritten on the next tick, about 100 ms later, by a
fresh autonomous intent. A client that wants to stop motion without parking issues a `stop` command
through `/command`, which every mode admits; that is what releasing the console's pad does.

The same brake applies to a client that goes quiet. No ping for `api.link_loss_s` and the runtime treats
that client as gone: it stops the command and sets `rest`, and the client's own notice is
`command_expired` with `reason: "link_loss"`. The deadman is the mechanism and the mode is the memory.

## The socket, and what a client owes

`GET /api/v1/events` opens with a `hello` and answers with a `welcome` carrying the device name and the
scopes - the same shape `GET /api/v1/whoami` returns, so a client can say what its token cannot do
before a request fails. After that the stream carries telemetry and the events the rest of the contract
names: `mode_changed`, the routine's own `routine` event, decisions, and the rest.

Errors are a closed set of codes with one body shape. `400` for a name or a body the server refuses,
`401` for a missing or foreign token, `403` for a scope the token lacks, `404` for an id that is not
there, `409` for a veto or a conflict, and `503` for a feed that is not running. The veto's `veto` field
says why, in the same vocabulary `motion_verdict` uses: `obstacle`, `tilt`, `low_voltage`, `mode` or
`expired`.

The last thing a client owes is the corpus. `docs/fixtures/clients/` holds a recorded set of decisions
and `replay_decisions --corpus` replays them, so every client is held to reproducing the same answers
from the same inputs rather than to matching a description of them.

## The vendor library underneath

`PIDOG_PROGRAMMING_GUIDE.md` is about the SunFounder `pidog` library itself, with no HoundMind in the
loop: what a servo does, how a method is called, worked examples. `docs/pidog/` is the reference set
beside it - exact signatures, the channel map, travel limits and known defects, split so a reader opens
one file and one section and gets an answer verified against the vendor source.

The guide says which to read when, and the rule is worth repeating: that file teaches the library, and
the reference set answers a specific question mid-task. Where the two disagree, the reference is right
and the guide needs fixing.

Reading it is also how you understand what HoundMind is protecting you from. A servo has a travel range,
a hint of current at high speed, and a vendor library that will accept a value that stalls a joint. The
interlock, the action classes and the narrow list of live config keys all exist at the layer above
because the layer below has no opinions.

