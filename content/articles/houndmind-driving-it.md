---
title: "HoundMind: driving it"
slug: "houndmind-driving-it"
summary: "The console on port 8420, the switch behind every feature, the routines the dog plays, and the four classes of action."
published: "2026-12-05"
featured: "false"
tags: [houndmind, pidog, raspberry-pi]
reading_time: "10"
table_of_contents: "true"
series: "a-complete-guide-to-houndmind"
series.part: "4"
---

## Overview

The dog runs and you have proved it. This part is the day-to-day half: the browser console that ships
inside the runtime, the one key that turns any feature off, the JSON files the dog plays as routines,
and the catalogue of everything it can be asked to do. It is quoted from `WEBAPP_GUIDE.md`,
`FEATURES_GUIDE.md`, `ROUTINES.md` and `REPERTOIRE.md` at `v2026.11.16`.

One sentence is worth carrying through all four. Nothing in this part moves the dog by itself. A
button, a routine and a curl command all end in the same place - a command the device may accept or
refuse - and the refusal is the interesting half.

## The console, and the four things it needs

The web app is the **Kennel Console**: one page, fourteen panels, served by the runtime itself. It is
not a second program. `GET /` and `/static/*` come from the `api` module on the same port as the REST
and WebSocket API, 8420 unless `settings.api.port` says otherwise. So runtime up means console up,
provided `modules.api.enabled` is true, and a runtime that is down is a browser that cannot connect.

Four things have to be true before it opens, and `WEBAPP_GUIDE.md` lists them because the first three
are what fail in practice:

```bash
systemctl is-active houndmind                  # active
ss -ltnp | grep 8420                           # one LISTEN on 0.0.0.0:8420
curl -s http://127.0.0.1:8420/api/v1/health    # answers without a token
ls -l ~/.houndmind/api_token                   # 0600, written on the first start
```

`/api/v1/health` and `/api/v1/meta` are the only routes that answer without a token; everything else
needs one. The address is `hostname -I` on the device, or the name the plane advertises over mDNS -
`<whatever the Pi is called>.local`, which on a stock card is `raspberrypi.local`, not a fixed
`houndmind.local`. `settings.api.discovery_name` renames the mDNS instance and not the host, and mDNS
loses to networks that block multicast, which is why the numeric address is the one that always works.

## Connecting, and who the browser claims to be

Until a token is accepted the console shows the **Connect** card and nothing else. The device token is
the operator credential: the runtime generates it on its first start and writes it to
`~/.houndmind/api_token` with mode `0600`. Paste it into **Device token** and press **Use token**. The
console keeps it in the tab's `sessionStorage`, so it survives a reload, disappears when the tab
closes, and is never written to disk. **Disconnect** clears it.

A second browser or a phone should not hold that credential. A **pairing code** is the alternative: six
digits, valid five minutes, single use, opened from a client that already has `admin` - the History
panel's button, or `POST /api/v1/pair/open`.

The scopes are what make the distinction real, and `WEBAPP_GUIDE.md` puts them in one table: a paired
client gets `state:read`, `move` and `config` - every read, every command, and the config patches -
while `admin` is the device token's alone. People, Logs, the support bundle and opening a pairing
window are the four things a paired browser cannot do. A panel that needs a scope the token lacks says
so rather than showing an empty box.

One warning belongs here rather than later. With `settings.api.tls_enabled: false`, which is the
default, the console is plain HTTP: the token, every command and every camera frame cross the network
in the clear. `true` serves HTTPS with a self-signed certificate generated on first start, and each
client trusts it once. It is also the only way to get the two browser features that need a secure
context - installing the app to a home screen and desktop notifications.

## The shell, and what the panels do

Once connected the page is a header, a rail of panels, a stage and an event ticker. The rail order is
the operator's path - see the dog, drive it, then the things that need setting up - and the first nine
panels are what the number keys jump to.

The header answers most questions on its own. A brand chip reads `<device_id> / <profile>`, so the
board the runtime resolved is always on screen. A device picker lists this dog and any you added. A
mode badge reads the runtime's own mode - `idle`, `manual`, `patrol` or `rest` - rather than a local
setting. And a link badge reads `connecting`, `live`, `no frames`, `offline` or `no stream`.

That link badge is the one thing to trust over the panels, and the guide says so in as many words: a
panel always shows its last known state, and the badge says whether that state is still arriving.

**Overview** is the answer to "what is it doing". The stance is a reading and not a claim - `moving`,
`sitting` or `lying` only while the winning command is under 2.5 seconds old; otherwise `rest` reads as
resting and `patrol` as patrolling, and a posture the runtime has no word for stays "standing by"
rather than as a guess. Four instruments honour validity: a sensor that did not answer draws a dash, so
dashes everywhere under a `live` badge mean the sensor modules are off rather than that the console is
broken. Sonar warns at 30 cm and is critical at 12, battery at 7.0 V and 6.6 V, temperature at 65 C and
78 C. Below them, a **why** line is one of four sentences, and the most useful of the four is the veto.

**Drive** is a hold-to-walk pad plus the mode that decides what may drive at all. Holding an arrow
walks the dog and releasing stops it: while held the client renews the command every 150 ms, and the
server expires any command 300 ms after the last renewal. Releasing also sends an explicit `stop`, so
the deadman is the backstop rather than the mechanism. `STOP` or the space bar parks the dog
differently - it stops the motion in flight and sets the mode to `rest`, so the dog stays parked
instead of resuming on the next tick. Hiding the tab stops the motion that tab was commanding and
leaves the mode alone.

## Turning anything off

`FEATURES_GUIDE.md` section 29 is four steps long, and it is the same four for every feature in the
table: open `config/settings.jsonc`, find the module under `modules`, set `"enabled": false`, and
restart HoundMind.

Disabling is always safe, and the reason is the validity flag: a module that is off publishes nothing,
and every consumer reads the flag rather than assuming a value. That is the same mechanism that draws a
dash on the Overview instrument instead of a stale number.

Two things about that table are worth knowing before you use it. Habituation is the entry that catches
people, because it is not under `modules` at all - it is switched with `settings.habituation.enabled`.
And to remove the network surface entirely, disable `modules.api`: the dog keeps running with nothing
listening, which is the honest way to have a robot on a network you do not trust rather than a firewall
rule you hope is right.


## Routines: data, never code

A routine is a list of actions the dog plays in order - stand up, look left, wag, sit. `ROUTINES.md` is
a **contract**, which in HoundMind's vocabulary means two clients code against it and a change is
additive: a new optional key is fine, renaming a key or making an optional one required breaks every
routine already on a device.

It is flat JSON, one step per action, no expressions and no loops. That is the design rather than a
limitation: a routine cannot fail to terminate, and the worst a bad one can do is be refused at load
time.

```json
{
  "id": "morning_greeting",
  "name": "Morning greeting",
  "allow_locomotion": false,
  "steps": [
    { "action": "sound", "params": { "name": "woohoo" } },
    { "action": "stand", "params": { "wait": true } },
    { "action": "stretch", "params": { "wait": true } },
    { "action": "wag_tail", "params": { "steps": 6 } }
  ]
}
```

Two rules carry the format. The repertoire is the vocabulary: a step names an action
`GET /api/v1/repertoire` lists, and a parameter is legal only if that action's catalog entry declares
it, so the menu a client builds a routine from is the menu that accepts it. And a routine that cannot
run in full is refused - a bad step is a load-time error naming the path to fix, never a run that stops
halfway.

`allow_locomotion` deserves its own paragraph. It defaults to `false`, and a routine with it false may
not contain a step the catalog classes as locomotion: `forward`, `backward`, `turn left`, `turn right`
or `trot`. That is a load-time refusal and not a runtime veto, because a routine that half-runs is
worse than one that never starts. It must also be a real boolean - `"false"` as a string is refused
rather than coerced, because a non-empty string is truthy and the coercion would switch the opt-in on
while reading as off.

The files live in `settings.routines.dir`, `~/.houndmind/routines` by default, one `*.json` per
routine, read once when the runtime starts. The file name is a label rather than the identity: a
`greeting.json` can declare `"id": "morning_greeting"`. The dog never writes to that directory. A
missing directory is an empty list rather than an error, and one bad file never costs the others - the
directory still loads, the runtime still starts, and the refusal is reported next to the file you have
to fix.

`POST /api/v1/routines/{id}/run` queues a run, and nothing moves until the next tick. From then on
every step passes the mode gate and the interlock exactly like a command from a hand: a routine intent
outranks idle behaviour and yields to navigation, so obstacle avoidance can preempt a step; `rest`
refuses it; and an obstacle, a tilt latch, a flat battery or a mode change can end a run mid-way. The
first refusal ends the run rather than skipping the step, and the run's `state` becomes `refused` with
a `veto` naming why. `dry_run: true` walks the same steps without publishing one, which is how a client
previews a routine on a real dog.

## The repertoire: four classes

Everything the dog can be asked to do is one catalogue, and `REPERTOIRE.md` is the page for it.
`GET /api/v1/repertoire` returns the same catalogue at runtime, which is what a client should read
rather than hard-coding a table.

An action's class decides how much of the safety envelope the interlock applies before a command
reaches a servo, and the class is data in `config/actions.jsonc` rather than a code path:

| Class | Envelope |
|---|---|
| `locomotion` | tilt latch, obstacle stop, battery floor and deadman - the dog can drive itself into something |
| `posture` | tilt latch, battery floor and deadman - it changes stance without travelling |
| `expression` | the same three, head and tail only |
| `non_motion` | deadman only - a sound or an LED is never blocked by sonar or a flat battery |

`forward`, `backward`, `turn left` and `turn right` are always `locomotion`, and the file cannot make
them weaker. That is the design in one line: the catalogue is data, and the four names that can drive
the dog into a wall are the one place the data is not allowed to decide.

The parameters are a small closed set - `speed` as a fraction from 0 to 1, `steps` as locomotion cycles
rather than centimetres (nothing measures travel), `wait` in seconds, `volume` from 0 to 100,
`brightness` from 0 to 1, `bps` for an LED animation, and yaw, pitch and roll in degrees. A parameter an
action does not declare is refused rather than ignored, which is why `{"action": "sit", "params":
{"wait": 1}}` fails: `sit` declares nothing.

Behaviour draws from buckets - `idle`, `alert`, `avoid`, `play`, `rest`, `patrol`, `explore` and
`interact` - with a recency-weighted draw rather than a uniform pick, so the dog does not sit in a loop.
Adding an action is two edits and a restart: a name under `actions` in `config/actions.jsonc` with its
class and parameters, and the same name in one or more buckets under `catalog`.

## Where the detail is

`WEBAPP_GUIDE.md` covers the remaining panels, the keyboard map, installing the console to a home
screen, notifications, several dogs and the ten ways it will not load. `FEATURES_GUIDE.md` is the
reference for each of the numbered features, with the key and default beside each. `ROUTINES.md` is the
contract a client is held to, and `tests/fixtures/routines/` is one file per rule in it, accepted and
refused, so the examples cannot drift from the format they document. `CONTROL_API.md` is the wire
contract underneath all of this, and it is the next part of this article.

