---
title: "HoundMind: proving it works"
slug: "houndmind-proving-it-works"
summary: "The six-step ladder, the four calibration measurements, the tools that can move the dog, and the suite that cannot."
published: "2026-12-05"
featured: "false"
tags: [houndmind, pidog, raspberry-pi]
reading_time: "10"
table_of_contents: "true"
series: "a-complete-guide-to-houndmind"
series.part: "3"
---

## Overview

An install that starts is not a dog that walks. This part is the half that turns one into the other:
the six-step hardware ladder from `HARDWARE_TEST.md`, the four calibration measurements from
`CALIBRATION.md`, the tool list from `TOOLS.md` read as two columns - what can move the dog and what
cannot - and the test suite from `TESTING.md`, including the four kinds of claim it deliberately does
not make.

The order matters more than the contents. Every step but the last is read-only, and the last one is
the only step in the project that can damage the hardware, which is why it is the last one and why it
asks for a yes before it starts.

## The ladder at a glance

`HARDWARE_TEST.md` is one run of six steps, and the whole shape fits in a table:

| # | Step | Command | Motion? | Pass looks like |
|---|---|---|---|---|
| 1 | Install sanity | `python -m tools.installer_verify` | no | `Installer check: OK` |
| 2 | Sensors | `python -m tools.hardware_checkup --skip-motion` | no | five readings, none `None`, `valid:` all `True`, exit 0 |
| 3 | Loop | `python -m tools.smoke_test` | no | `[smoke] PASS` |
| 4 | Control plane | `python -m houndmind_ai`, then `GET /api/v1/state` | no | `*_valid: true` in the snapshot |
| 5 | Peripherals | `camera_check`, `list_audio_devices`, `audio_check --verify` | no | an index found, a frame saved, an audio `verdict:` recorded |
| 6 | Motion | the checkup without `--skip-motion`, or `smoke_test --include-motion` | **yes** | a gait you watched |

Step 5 is the one whose failure is usually not a failure: a camera is optional, and an audio verdict of
`SILENT` is a known finding with its own issue number rather than a broken install. Steps 1 to 5 are
minutes each, and step 4 is the long one because it is the only one you read rather than wait for.

## What the ladder proves, and what it does not

The second table in that guide is the honest one, and it is worth copying into your head before you
trust a green run:

| Step | Proves | Does not prove |
|---|---|---|
| 1 | the venv can import what the runtime imports | that any sensor answers |
| 2 | each of the five sensors answers over its bus | that the readings are accurate |
| 3 | the runtime starts its modules and produces a scan and a map | that anything moves |
| 4 | the API is reachable, the token works, the snapshot is truthful | anything about gait |
| 5 | a fitted camera, audio or SLAM stack is visible to the OS | that a feature built on it behaves |
| 6 | the servos hold a gait under load, in the clear | endurance, calibration or thermal headroom |

A green run through step 5 is "the electronics and the loop are healthy". It is not "the dog walks
well" - that is step 6 and a pair of eyes, and it is why step 6 exists rather than being automated.

## Before you start

`HARDWARE_TEST.md` opens with a physical checklist, and every line of it is there because somebody
skipped it: block the dog up or clear the floor, nothing breakable within one body length, a battery
that is charged rather than nearly charged, the camera lens covered until step 5, and the stop path
known before the first command - `Ctrl+C` in the terminal, or lift the dog.

Power comes before any of that. A brown-out is the failure that reads exactly like a software fault:
the process vanishes, the Pi boots clean, and the log is already gone. `vcgencmd get_throttled` is the
instrument - `0x0` is clean, bit 0 is under-voltage right now, and bits 16 to 18 record what happened
since boot, which is what makes a reading taken straight after a reboot meaningful. `0x50000` there
means the pack had already sagged before you started, and step 6 should not run.

Two more things about power that surprise people. A charger is not a pack: the USB-C port carries the
Pi at idle and not the servo bus, so a motion step on mains is expected to drop the board. And the
log you need after a brown-out is not kept by default - this image ships `Storage=volatile`, which
puts the journal in a tmpfs, and `journalctl` will still report a plausible few megabytes of usage
that only ever lived in RAM. A drop-in with `Storage=persistent` is the fix, and it is not
instantaneous either: journald flushes on an interval, so the final seconds of a hard cut can still be
missing.

## Step six, and only step six

The last step is the only one that can damage the dog, and the guide asks four questions out loud
before it runs: what will move, what the stop path is, whether the floor is clear with the dog off its
blocks, and whether the battery and the servos are in a state to move at all.

What moves is stand, both turns, then a head sweep - about three seconds of walking, at the vendor's
own rates of 65 for the stand and 98 for the turns with 0.6 s between them, deliberately below the
kit's maximum because at 180 the leg steps pull enough inrush to brown out the stock pack's 5 V rail.
That last sentence is worth understanding rather than skipping: a fast sweep measures the supply
instead of the servos the run exists to check.

```bash
python -m tools.hardware_checkup --pause 1.5     # stand, turn left, turn right, head -30, +30, centre
python -m tools.smoke_test --include-motion      # the whole loop with motion allowed
```

`--pause 1.5` is a better first run than the default 0.6. Watch the first seconds with a hand near the
power, and check four things: all four legs take weight and none drags, skips or grinds; the two turns
are mirrored rather than one fast and one slow; the head sweep travels the same distance each way and
returns to centre; and nothing chatters at rest afterwards.

Then run step 2 again. A motion run moves the head, and the distance reading belongs to wherever the
head was pointing when it was taken, so a checkup run after a sweep is the first honest one.

## The four calibration measurements

`CALIBRATION.md` exists because calibration used to be a paragraph in three files and a page of its own
nowhere. There are four measurements, four commands, and one rule that covers all of them: calibration
moves servos and writes user data, and it is never run for you - not by the installer, not by a test,
not by an agent. The runtime reads the saved values; a person at the keyboard changes them.

| What is wrong | Command | What it writes |
|---|---|---|
| the legs do not stand square | `python -m tools.calibrate_servos` | per-joint trim in `calibration.servo_zero_offsets` |
| one joint is a few degrees out | `python -m tools.servo_level --apply` | the same offsets, nudged |
| "which way is down" is wrong | `python -m tools.imu_calibrate --apply` | the IMU offsets the orientation module reads |
| the stride is not 25 cm | `python -m tools.step_calibrate --confirm-clearance` | `navigation.step_cm` |

Each of those is read-only until you pass the flag that writes: `calibrate_servos` without
`--interactive` prints the twelve joints and the trim already saved, `servo_level` without `--apply`
only reads, and `step_calibrate` walks toward a wall by design - which is why `--confirm-clearance` is
mandatory, `--stop-at` defaults to 45 cm, and every step passes the runtime's interlock.

The values are user data, and the guide is firm about it: read them, never overwrite them, never invent
a default. A fresh install has none, and the dog stands where the hardware put it. The stride carries
that furthest - `navigation.step_cm_source` reads `assumed` until a measurement passes its gates (five
samples within ten percent of each other), so a bad measurement cannot silently become the scale of
every map the dog draws.

The ladder is five commands, and it is the same shape as everything else here: read first, write second,
prove it again afterwards.


## Tools: two lists, not twenty-five

`TOOLS.md` documents twenty-five device CLIs, and a beginner needs two columns of it rather than the
twenty-five sections. The first column is the question you are asking - `installer_verify` for "is this
venv right", `hardware_checkup --skip-motion` for "do the sensors answer", `smoke_test` for "does the
loop start", `imu_calibrate` for "does it know which way is down", `servo_level` for "why does it sit
crooked", `collect_support_bundle` for "I need to file this", `replay_decisions` for "why did it do
that at 14:03".

The second column is the one to read before running anything: can this command move the dog.

- **No**, most of them: `installer_verify`, `camera_check`, `list_audio_devices`, `imu_calibrate`,
  `audio_check`, `collect_support_bundle`, `replay_decisions`, `bench_tick`, `map_inspect`,
  `place_match`, and the three offline validators.
- **Yes unless you say otherwise**: `hardware_checkup` moves it unless `--skip-motion` is passed.
- **Yes, only with a flag**: `smoke_test` with `--include-motion`, `servo_level` with `--apply`, and
  `calibrate_servos` with `--interactive`, where every keypress re-poses as it saves.
- **Yes, by design**: `step_calibrate`, which walks toward a wall.

All of them run as `python -m tools.<name>` from the repo root after an install, or as
`PYTHONPATH=src python -m tools.<name>` from a bare checkout.

## The suite, and what only the dog can prove

```bash
PYTHONPATH=src python -m pytest -q                        # the whole suite
PYTHONPATH=src python -m pytest -q tests/test_gateway.py  # one file
PYTHONPATH=src python -m pytest -q -k watchdog            # one subject
```

`tests/` is hardware-free by rule: no dog, no camera, no speaker, no network. A test that needs the Pi
belongs in `src/tools/`, where a person runs it. The sanctioned stand-in is `hal/fake.py`'s
`FakeDogHAL`, which records calls, models distance, IMU and battery validity, and takes the bus lock
the vendor would; a module needs nothing more than a two-method dummy context. The three gate commands
are `ruff check src`, `pytest -q` and `mypy src --ignore-missing-imports`, in that order, which is what
CI runs.

What CI cannot prove is the interesting half, and `TESTING.md` gives each kind of claim a home instead
of a shrug:

| Claim | Where it is proved instead |
|---|---|
| anything touching the servo bus, an I2C sensor, the camera or the speaker | the ladder, or a tool a person runs |
| that a start is motionless | `python -m houndmind_ai --dry-run` on the device |
| wall-clock behaviour: loop rate, tick budget, latency, a soak | `bench_tick`, the logs and a real bench |
| that systemd, the installer or a reboot behaves | the unit, `installer_verify`, and a device session |

Three offline validators close the gap between "boot the dog" and "read the JSON by eye":
`validate_config` answers whether the runtime would start from a settings file, `validate_phrases`
whether every spoken phrase reaches an action, and `validate_calibration` whether the saved trim is
consistent with the twelve channels. All three answer with exit 0 (clean), 1 (a named finding) or 2
(the question could not be asked), and none of them writes anything, because a repair is a measurement
and not a text edit.

Coverage is measured and not gated: the last measured total was 82 percent, and there is deliberately
no fail-under threshold, because a threshold is a decision rather than a default.

## When a step fails

The last useful thing in `HARDWARE_TEST.md` is a symptom table, and its instruction is the one to
remember: find the symptom, take the next step, not a different one. A few of the rows:

- Every line in step 2 is `None` and every flag is `False`: the vendor layer did not load, so nothing
  reached the bus. Check `import pidog` and `logs/houndmind.log`; a Pi with I2C disabled fails exactly
  like this.
- `the servo bus is owned by ...` with exit 3: the runtime has it. Stop the service and re-run; the
  message names the holder, and nothing is broken.
- `distance_cm: None` with everything else green: no sample yet, or a soft or angled surface. Re-run
  against a hard flat surface at arm's length before suspecting the transducer.
- `401` on `/api/v1/state`: the bearer token is missing or foreign. Read it on the device and send it in
  the header, never into a report.
- `Address already in use`: an earlier runtime is still up.

Everything else is in that table, with the file each symptom actually belongs to.

