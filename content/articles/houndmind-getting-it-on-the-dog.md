---
title: "HoundMind: getting it on the dog"
slug: "houndmind-getting-it-on-the-dog"
summary: "From a flashed card to a dog that answers on port 8420: the bench, the six commands, the HAT, and the SSH traps."
published: "2026-12-05"
featured: "false"
tags: [houndmind, pidog, raspberry-pi]
reading_time: "9"
table_of_contents: "true"
series: "a-complete-guide-to-houndmind"
series.part: "2"
---

## Overview

This is the install half of the article, in the order a person meets it: what the bench has to be, the
six commands that prove an install, the installer's two presets, the board and HAT rule, and the path
for a dog with no monitor attached. It is written against `v2026.11.16`, it quotes `QUICKSTART.md`,
`INSTALL.md`, `SSH_INSTALL_AND_BRINGUP.md` and `BOARD.md` with the file named each time, and it does
not move the dog: the first motion run has its own page in this article, deliberately.

Ten minutes is the honest estimate for an install that goes well. The rest of this page is the
version where it does not.

## The bench

`QUICKSTART.md` opens with four things, and the fourth is the one people skip:

- A **Raspberry Pi 4 or 5** running **Raspberry Pi OS Bookworm (64-bit)**. Pi 3 and older are refused,
  by the installer and by the runtime, and the installer names `v2026.01.18` as the last release that
  ran on one rather than installing something half-working.
- A **Robot HAT** seated on the 40-pin header. A V4 is fine on a Pi 4. On a Pi 5 only a **V5** is
  supported, because the V4 supplies 5V/3A where the Pi 5 wants 5V/5A - a Pi 5 on a V4 can shut down
  mid-run, and the runtime cannot see which HAT is fitted, so this is a power fact rather than a
  setting.
- **I2C and SPI enabled**, both of them. `raspi-config`'s non-interactive numbering is inverted - `0`
  enables - and SPI is not optional: the sound sensor is an SPI device and opens the bus in its
  constructor, so with SPI off the vendor swallows the exception and the dog reports
  `sound_valid: false` for the whole session, which reads exactly like a dead sensor.
- The dog **blocked up so the legs hang free**, with nothing breakable within one body length. Nothing
  in the quickstart moves it, and the page is explicit that the first thing which does belongs to
  `HARDWARE_TEST.md`.

The pack is part of the bench too. The HAT feeds the Pi from the pack, so a partly discharged pack is
a Pi that browns out under four servos and WiFi, and the first symptom is not a warning: it reboots,
which reads exactly like a crash. `vcgencmd get_throttled` is the check, `0x0` is clean, and bits 16-18
are sticky for the life of the boot, so a non-zero value straight after a fresh boot means the supply
had already sagged before anything ran.

## The six commands

`QUICKSTART.md` calls them six and prints seven, because the last one is a browser. Run them in order,
on the Pi, from the repo root:

```bash
bash scripts/install_houndmind.sh                  # reads the board, refuses a Pi 3, installs the vendor libraries too
source .venv/bin/activate
python -m tools.installer_verify                   # the environment can import what the runtime imports
python -m tools.hardware_checkup --skip-motion     # every sensor once; --skip-motion is what makes it safe anywhere
python -m tools.smoke_test                         # the loop, with every moving module disabled
python -m houndmind_ai                             # the runtime
```

and then, in a second shell, the first thing that proves the control plane is alive - the token is
read out of its file rather than pasted anywhere:

```bash
TOKEN=$(cat ~/.houndmind/api_token)
curl -s -H "Authorization: Bearer $TOKEN" http://127.0.0.1:8420/api/v1/state | head -c 400
```

What a pass looks like is the part worth keeping open, because a failing install usually fails
politely:

| Step | Pass |
|---|---|
| `install_houndmind.sh` | ends `Install complete`, and names the interpreter it used |
| `installer_verify` | `Installer check: OK`, exit 0 |
| `hardware_checkup --skip-motion` | five sensor lines with real numbers, and `Motion skipped.` |
| `smoke_test` | `[smoke] PASS`, and a `disabled:` line naming `scanning` and `vision_pi4` |
| `python -m houndmind_ai` | `Board pi4 (...), profile pi4`, then one log line per module |
| the state call | JSON with `"tick"`, `"modules"`, and the `distance_valid` / `imu_valid` flags |
| the browser | the Connect card, then Overview with a `live` badge |

Two things about that list. Step five keeps running until `Ctrl+C`, and you should let it exit on its
own terms: the module `stop()` hooks run and the servo bus closes, and `kill -9` on a moving dog is the
one way to leave hardware in a state the next run has to guess about. And if `hardware_checkup` prints
nothing for a couple of minutes, a second process is probably holding the servo bus: the tool exits
**3** with `the servo bus is owned by pid N (runtime)` instead of hanging, which is an answer rather
than a fault.

The quickstart's "one thing that will bite you" is worth repeating because it looks like a dead
sensor: the first distance reading can be `None` on a perfectly healthy dog, because the vendor caches
the ultrasonic sample and the cache starts at `-1.0` until the sensor thread has taken one. Re-run the
checkup before concluding anything. A sensor that really did not answer is named, with exit 1.

## Installing by hand, and the two presets

The one-liner is `bash scripts/install_houndmind.sh`. Its preset defaults to `auto`, which resolves to
`full` on a Pi 4 and `lite` on a Pi 5, and `lite` is the safer first install: it pulls the HAT bindings
and the package without building `dlib`, OpenCV wheels and a voice stack.

```bash
bash scripts/install_houndmind.sh --preset lite --auto-system-deps
```

Before it downloads anything it prints a preflight, and all three checks are there because each one
has cost somebody an afternoon: free space, refused under 2 GB, because an install that fills the card
is worse than no install; pack health, from those same sticky throttle bits, because an install is a
long write and a pack that browned out will do it again; and the camera node, as a warning only, since
the camera is optional and `vision_pi4` ships off.

Then it enables I2C and SPI, installs apt packages including `python3-picamera2`, creates the venv with
`--system-site-packages`, installs `robot-hat`, `vilib` and `pidog` from the SunFounder repositories,
installs HoundMind itself, installs and **enables** `houndmind.service`, and runs `installer_verify`
on its own behalf. It enables the unit and does not start it, because starting the runtime is your
decision - the shipped config starts `scanning`, and `scanning` moves the head. `--no-service` is there
if you would rather own the unit yourself.

The interpreter matters: HoundMind supports **Python 3.11, 3.12 and 3.13**, the range
`pyproject.toml` declares. Bookworm ships 3.11, which is why the image is the recommendation; 3.10 is
end of life and `pip install` refuses the package on it. An existing `.venv` created with another
minor version is recreated rather than half-working, and an OS release other than Bookworm 64-bit is
refused with one line - `--allow-unsupported-os` exists for a maintainer who wants to see how far it
gets.


## Pi 4, Pi 5, and which HAT

Two different things share the word board: the Raspberry Pi, which the software detects, and the Robot
HAT, which it cannot see at all. `BOARD.md` keeps them apart, and the split is worth knowing before a
feature behaves as if it were on another machine.

`board/detect.py` reads the model string from the device tree once at boot and classifies it as `pi4`,
`pi5`, `unsupported` or `unknown`. `profile` ships as `auto`, which means "use what the device tree
says", and the resolution order is: `HOUNDMIND_PROFILE` from the environment first, then `profile` in
`config/settings.jsonc` if it is not `auto`, then the detected board - where `unsupported` is a
load-time error with the last supported release named - and then `unknown`, which resolves to `pi4`
because a machine with no device tree is most likely CI or a workstation.

Two things in the profile surprise people, and `BOARD.md` says so in as many words. The Pi 5 is not
faster: it carries the same ten-hertz cadence on purpose, because a faster loop is a claim that needs
a measurement and nothing has been measured on a Pi 5 yet. And the `pi5` profile enables `vision_pi4`
and nothing else - no face recognition, no semantic labeler, no SLAM; every optional module stays off
until you turn it on and validate it. What genuinely differs is the thermal warning: a generic 70 C
marks a healthily idle Pi 5 as degraded, so `pi5` moves the warn thresholds to 78 and 80.

`GET /api/v1/meta` is the unauthenticated endpoint that answers both halves - `board` as the hardware
fact and `profile` as the decision - and the runtime logs that pair once at startup. It is the first
line to read when something is enabled that you did not enable.

## Headless, with no monitor

A PiDog does not need a monitor, because the console is a web page served by the dog. `INSTALL.md`
gives the path in eight steps and `SSH_INSTALL_AND_BRINGUP.md` is the same order with the traps in it,
measured on a bench dog. The shape:

```bash
ssh pi@<address>                                   # Bookworm's first boot sets the user and a password
sudo raspi-config nonint do_i2c 0                   # 0 enables, 1 disables - the numbering is inverted
sudo raspi-config nonint do_spi 0
sudo reboot
ls /dev/i2c-1 /dev/spidev0.0                        # both must exist before you install anything
git clone https://github.com/seven-lynx/HoundMind.git ~/HoundMind
cd ~/HoundMind && bash scripts/install_houndmind.sh
sudo systemctl start houndmind
sudo journalctl -u houndmind -n 50
```

The traps are the reason to read the longer file before the first install rather than after. Five of
them cost the most bench time. The installer once reset every cached clone to `origin/master` after
SunFounder moved `pidog` to `main`, which is fixed in the tree but trips an older checkout. `--preset
lite` once left out the four modules `robot_hat` imports, so `pyaudio` failed and the message blamed
the branch. `import picamera2` fails inside the venv when the venv was created without
`--system-site-packages`, which the installer now warns about and names the recreate command for.
`/tmp` is cleared at boot, so a bench config left there is gone by the morning. And SSH timing out for
minutes after a reboot is usually the router's client table rather than the Pi, which is up in under
ninety seconds.

That file closes on a checklist worth running literally: both device nodes exist, `Installer check:
OK`, `systemctl is-enabled houndmind` reads `enabled`, the checkup exits 0 with four `True` flags,
`[smoke] PASS`, `/health` answers `{"status": "ok"}`, the console renders after the token, and a
reboot brings the service back without moving the dog.

That last one is the safest to be suspicious of. The service resumes; a command in flight does not.
`motion_command` and the intent board are context-only and every intent expires, so a routine that was
mid-run is lost rather than replayed, and the shipped config starts `scanning`, which moves the head.
`mode rest` is the way to park it, and the next start reports how the previous one ended.

## The one config file

`config/settings.jsonc` is where a module is switched on, and it ships with a comment on every key. It
has no headings, which is why `BOARD.md` cites its own profile block rather than linking into it.

The shape a beginner needs is small. `profile: "auto"` at the top, which the section above explains.
`modules.<name>.enabled` for everything with a module - `api` for the control plane, `routine_runner`
for routines, `place_navigator` for "go to the kitchen", and the opt-in hardware modules such as
`safety`, `health_monitor`, `calibration` and `balance`, which all ship `false`. `api.host`,
`api.port` and `api.token_path` for the one listener, which is 8420 and reachable on the LAN by
design, with the token as the security boundary. And a handful of features under `settings` rather
than under `modules` - habituation is the one that catches people, because it is switched off with
`settings.habituation.enabled` and there is no `modules` entry to look for.

`config/actions.jsonc` is the other half: the action catalog that `behavior` and the command route
draw from, kept out of the main config so that file stays readable.

The rule `INSTALL.md` states, and this article will repeat: optional modules stay `false` until you have
turned them on and validated them on the bench. A framework that ships everything on is a framework
whose first run is a diagnostic.

