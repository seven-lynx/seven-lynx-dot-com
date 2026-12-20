---
title: "HoundMind: reading the design"
slug: "houndmind-reading-the-design"
summary: "The layers and the interlock, what a failure degrades to, the three log files, the support bundle, and the words."
published: "2026-12-05"
featured: "false"
tags: [houndmind, pidog, raspberry-pi]
reading_time: "8"
table_of_contents: "true"
series: "a-complete-guide-to-houndmind"
series.part: "6"
---

## Overview

This is the part to open when the dog does something you did not ask for, or when you want to know why
the code is shaped the way it is before you change it. It is `ARCHITECTURE.md` read as reasons rather
than as a diagram, `LOGGING.md` read as a way to answer a question, and `SECURITY.md`,
`TROUBLESHOOTING.md`, `BASELINE.md` and `GLOSSARY.md` read as the four pages you reach for last.

`ARCHITECTURE.md` opens by saying what it replaced: a five-to-ten hertz loop in which every module wrote
strings into one dictionary. Everything below is one of the rules that replaced it - who may touch
hardware, who owns a thread, and what happens when something stops answering.

## The layers, and the one rule

The stack is five layers, and each one may only call the one below it:

```text
  web app            Android app        clients: no logic, no safety decisions
        \              /
         v1 REST + WS
              |
   services/  the control plane: api, auth, stream, camera, sessions
              |
   kernel/    state, registry, scheduler, supervisor, behaviour, navigation, mapping
              |
   act/       the actuator gateway, and the interlock
              |
   hal/       PidogHAL on the device, FakeDogHAL in tests
```

The dependency rule is `services` to `kernel` to `act` to `hal`, never the reverse, and there is a
second half to it that matters more on a workstation: vendor imports - `pidog`, `robot_hat`, `vilib`,
`picamera2`, `rtabmap` - appear **only** in `hal/` and `optional/`. A vendor import anywhere else is a
defect, because it breaks `pip install` on a machine that is not a robot, which includes CI.

Two details of the real tree are worth knowing because they explain behaviour. `services/` is split by
job rather than by size: `api.py` holds no handler body at all, `api_routes.py` holds the one table the
contract is checked against, and each `api_<job>.py` owns one surface. And `board/` answers exactly one
question - which Raspberry Pi this is - and holds no policy, which is why `BOARD.md` could describe the
profile rules without citing a decision anywhere else.

## One loop, one thread, and who may block

The old design ran everything inside the loop, so any blocking call - a head move, a sweep scan, an
audio read - consumed the whole budget, and daemon threads wrote into the same dictionary the loop was
iterating. That is the sentence to remember when a change needs to wait for something: work that blocks
goes on the motor worker, and the loop keeps its tick.

The interlock is the other half of that discipline, and `ARCHITECTURE.md` gives it one heading and one
word: **non-negotiable**. It is not a module, it cannot be turned off from configuration, and it sits
between the gateway and the HAL.

## The interlock, in eight checks

Every command passes the same eight checks in the same order, and the action's class - data in
`config/actions.jsonc` - decides how much of the envelope applies:

| # | Check | Behaviour |
|---|---|---|
| 1 | `stop` | always accepted; the escape hatch is never vetoed, at any layer |
| 2 | unknown action | refused, because nothing classifies it |
| 3 | TTL / deadman | refused past `ttl_ms`, 300 ms by default; every class spends it, an LED included |
| 4 | `non_motion` | accepted here - `rgb`, `sound`, `speak`, `head`, `rpy` |
| 5 | tilt latch | posture, expression and locomotion refused until a human clears it |
| 6 | low voltage | the same three refused below `min_battery_v`, and only when the reading is valid |
| 7 | obstacle veto | `locomotion` and the forward family only: the last valid distance at or under `emergency_stop_cm` |
| 8 | speed clamp | `speed` clamped to `max_speed`, and the clamp is logged once per session |

Check 4 is the one that shows the design's temper. A flat battery must not stop the dog saying the
battery is flat, so the `non_motion` class is accepted before the voltage check, and a sound or an LED
is never blocked by sonar.

Check 7 is the one with a deliberate hole. `backward` and the two turns stay outside the obstacle rule
on purpose, because they are how the dog leaves a corner. And `forward`, `backward`, `turn_left`,
`turn_right` and `trot` are `locomotion` in every repertoire: a config that tried to classify one as
anything weaker is refused at load with the action named, because the obstacle stop is not user config.
The envelope belongs to the board rather than to `settings.jsonc`.

Every veto returns `accepted: false` **with a reason string** and emits an event, because a silent
refusal is a bug - the operator would have no way to learn why the dog did not move. The obstacle and
tilt checks read the validity flags, so a broken sensor can neither veto motion forever nor authorise
it. And the mode policy is a separate, earlier gate: it decides which producer may ask in the current
mode, and the interlock decides whether the winner's command is safe. `stop` passes both.

## Failure, and what "resume" means

A component that cannot start calls `disable(reason)` and stops. It does not raise, unless it was
declared `required`, which only the HAL pieces are. Disabled is not the same as absent, and the modules
endpoint is where that distinction is visible: `ok`, `degraded`, `disabled` and `failed`, each with its
reason. `GET /api/v1/health` is deliberately the opposite - liveness only, `{"status": "ok"}`, leaking
nothing, because it answers without a token.

The supervisor restarts resources with exponential backoff and a cap, and the sentence that governs it
is the one worth memorising: a watchdog must never emit a *motion* recovery that puts the dog in a pose
nobody asked for. The safe recovery from any fault is stop the actuators and report, not "lie down".

That rule is why a restart means what it means. `systemd` owns the process: SIGTERM ends the loop on a
tick boundary and closes the HAL, `Restart=on-failure` brings a crashed run back, and three failed
starts in a minute stop the unit rather than loop it. What comes back after a reboot is the module set,
the control plane and the sensors. What does not come back is anything that was moving, because
`motion_command` and the intent board are context-only and every intent expires - so a gait cannot
survive a restart by construction, and a routine that was mid-run is lost rather than replayed. A robot
that resumed a trajectory after an unexplained reboot would be a robot that moves without being asked.
The next start reports how the previous one ended instead.

## Three log files, one question each

`logging` writes three files, and which one you want depends on the question:

| File | Answers | Notes |
|---|---|---|
| `logs/houndmind.log` | what the process did | `INFO` as shipped; `DEBUG` is about 14 KB/s and rotates the 10 MB file in roughly three minutes |
| `logs/houndmind_events.jsonl` | what the dog's state was, every half second | capped at 5 MB and then renamed `.1` |
| `logs/houndmind_decisions.jsonl` | why the tick chose what it chose | **not written by default** - around 9 MB an hour at 10 Hz |

The decision file is off by default, and that is not the same as the decisions being unavailable: the
in-memory ring behind `GET /api/v1/decisions` runs regardless, so the feed is never empty just because
the file is absent. Turn the file on for a bench session, and remember to turn it off.

A line in the runtime log is one JSON object with four contextual fields and nothing else, which is
what keeps it readable at ten hertz: `device_id`, `trace_id`, `runtime_tick` and `tick_ts`. The last two
are the useful pair - `tick_ts` is monotonic rather than epoch seconds, and `runtime_tick` is the index
that makes a log line joinable to a decision record. Match on the index, not on the float timestamp.

## When it breaks: the bundle, and the report

`TROUBLESHOOTING.md` is a map from symptom to the file that owns it, and its last section is the one to
follow literally when you are going to ask for help:

1. Collect a bundle: `python -m tools.collect_support_bundle`.
2. Note the exact command, the interpreter (`python -V`) and the commit (`git rev-parse --short HEAD`).
3. Open the issue with all three. A report without a bundle usually costs a round trip.

There are two bundle producers and they do not carry the same files. From the shell,
`python -m tools.collect_support_bundle out.zip` carries `metadata.json` with the timestamp, the git
commit and the trace id, every file in `logs/` with a `.tail.txt` for the large ones, and the config as
it was - and it is the one to send when the problem is something the process logged. Over the network,
`GET /api/v1/support-bundle` needs the `admin` scope and carries `meta`, `state`, `modules`, the
redacted config, the audit trail and the live sessions, and no log files at all; it is the one to ask a
user for when you cannot reach the device yourself.

One paragraph of that runbook is about you rather than the dog. Both bundles may include local config
and logs, so review and remove anything personally identifying before sharing. The face-recognition
directory `~/.houndmind/face/` is biometric and is never included, but places, routines and event logs
can still name a household.

## The words, and the history

`GLOSSARY.md` is six sections of one line per word - runtime, motion, behaviour, config and boards,
network and auth, health and failure - and it is the page to open rather than a search through five
files. A term used in this article that is not explained in it is a gap in the glossary rather than in
the article.

`BASELINE.md` is the last of the seven document statuses and the only `historical` one: a measurement at
a fixed commit, describing what the project looked like before the 2026.11 refactor. Its rule is that it
is appended to and never rewritten, and that is worth understanding before you read it. A historical
page that looks out of date is doing its job, and the addenda at its end are the record of what changed
after it was written.

That is the whole article. If you have read it in order you have the install, the proof, the controls,
the three ways to extend it, and the design underneath - and the six pages above you are the map again
whenever you need one of them.

