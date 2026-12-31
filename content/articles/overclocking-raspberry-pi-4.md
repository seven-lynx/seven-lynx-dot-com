---
title: "Overclocking Raspberry Pi 4"
slug: "overclocking-raspberry-pi-4"
summary: "Check which official clock your Pi 4 revision already runs, then tune clock domains and voltage delta in config.txt with cooling, verification, and a safe rollback."
published: "2026-12-22"
updated: "2026-12-22"
featured: "false"
tags: [raspberry-pi, overclocking, hardware]
reading_time: "18"
table_of_contents: "true"
---

## Overview

A Raspberry Pi 4 overclock starts with a question the Pi 3 guide did not have to ask: which board revision do you have? Later Raspberry Pi 4 Model B revisions and the Pi 400 can already run an official 1.8 GHz mode through a setting called `arm_boost`, and Raspberry Pi OS enables that setting by default on supported boards. If you skip the revision check, you can spend an evening overclocking a board that was already at its official high clock. That is not overclocking; that is redecorating.

The Pi 4 also changes the rules in less obvious places. The SDRAM frequency, which is the clock of the board's main memory, is fixed at 3200 MHz and is not configurable. Voltage is managed by a dynamic scheme that scales with frequency and load, and the modern voltage knob, `over_voltage_delta`, is measured in microvolts rather than the stepped values used on older boards.

Useful work on this generation lives in the individual GPU block clocks, the voltage model, and cooling. Copying a Pi 3 config onto a Pi 4 is like bringing a bicycle bell to a car race; the gesture is friendly and the result is noise.

This guide covers the Raspberry Pi 4 Model B, Compute Module 4, and Raspberry Pi 400 running current Raspberry Pi OS. It relies on the official `config.txt` documentation and the documented per-model defaults. The docs publish no recommended overclock and no maximum stable frequency for the Pi 4 beyond the `arm_boost` mode, so every numeric example here is something to test rather than a guarantee.

No Raspberry Pi 4 hardware was attached when the evidence for this article was collected, so none of the commands below were run on a board. The first run on your own Pi 4 is the measurement that matters, and your notes from that run are worth more than any forum screenshot.

## Check your revision and current clock

Start with `cat /proc/cpuinfo`. Its last three lines show the hardware type, the revision code, and the serial number. The revision code is the one that matters here, because the official revision-code table decodes it into a board revision. Write that code down before you touch `config.txt`, since it decides which defaults apply. Three lines of output tell you which board is about to argue with your plans.

The documented defaults are:

| Model | `arm_freq` | `core_freq` | `v3d_freq` | `sdram_freq` |
|-|-|-|-|-|
| CM4 and Pi 4B up to R1.3 | 1500 MHz | 500 MHz | 500 MHz | 3200 MHz |
| Pi 4B R1.4 | 1500 or 1800 MHz with `arm_boost=1` | 500 MHz | 500 MHz | 3200 MHz |
| Pi 400 | 1800 MHz | 500 MHz | 500 MHz | 3200 MHz |

The same table also lists `h264_freq`, `isp_freq`, and `hevc_freq` at 500 MHz for all of those models. The Pi 4B R1.4 line is the interesting one: 1800 MHz is not an overclock on that board, it is the official turbo-mode clock that `arm_boost` enables. The Pi 400 runs 1800 MHz by default. Buying a Pi 400 and hunting for a performance trophy is a short trip.

The revision-code table in the source list is the decoder for that `cat /proc/cpuinfo` code. The 4-series DVFS scope includes the Compute Module 4 and Compute Module 4S alongside the Pi 4B and Pi 400. The `hdmi_enable_4kp60` setting applies to the Pi 4B, CM4, CM4S, and Pi 400. The rules in this guide therefore cover those boards even though most examples name the Pi 4B.

`arm_boost` applies only to later Raspberry Pi 4B revisions, which the docs describe as having two-phase power delivery, a regulator design with two stages feeding the board, and to all revisions of the Raspberry Pi 400. By default Raspberry Pi OS includes a line in `/boot/firmware/config.txt` that enables this setting on supported devices. When enabled, it increases the default turbo-mode clock from 1.5 GHz to 1.8 GHz. To disable it, set `arm_boost=0`. Two-stage power delivery is the firmware's little permission slip to run the chip harder.

That means a 1.8 GHz reading on a Pi 400 or a later Pi 4B is not proof of a clever overclock. Confirm the current state by reading the config file and asking the firmware what it loaded. `vcgencmd get_config arm_freq` shows one setting, `vcgencmd get_config int` shows integer settings, and `vcgencmd get_config str` shows string settings. Not every config setting can be retrieved with `vcgencmd`, so a missing value is not proof the line was absent.

Two more defaults are worth knowing. `core_freq` defaults to 500 MHz, and it is 550 MHz when `hdmi_enable_4kp60` applies. `sdram_freq` defaults to 3200 MHz, but the SDRAM frequency is not configurable on Raspberry Pi 4 or later devices. You can read the SDRAM number, and then you can leave it alone. Some dials are painted on the panel for decoration.

The `raspi-config` overclock preset in the current docs covers Raspberry Pi 1 and Raspberry Pi 2 only. There is no menu preset for the Pi 4. The edit happens in `config.txt`. If your board revision is R1.4 or your board is a Pi 400 and you want to tune beyond the official boost, you are tuning from 1.8 GHz rather than 1.5 GHz. If your board is an earlier Pi 4B, tune from 1.5 GHz unless you have already enabled and verified `arm_boost` on a supported revision.

## How voltage works on a Pi 4

The Pi 4 uses dynamic voltage and frequency scaling, usually shortened to DVFS. In plain terms, the firmware chooses a voltage that matches the frequency and load it is running, rather than holding one fixed voltage forever.

The documentation says DVFS applies to 4-series devices only: the Raspberry Pi 4B, Compute Module 4, Compute Module 4S, and Raspberry Pi 400. DVFS is the firmware deciding how much voltage the current job deserves, which is more sensible than the old approach of picking a number at boot and defending it to the death.

DVFS has three documented modes in `/boot/firmware/config.txt`:

| Mode | Behavior |
|-|-|
| `dvfs=1` | allow undervoltage |
| `dvfs=2` | fixed voltage for default operating frequencies |
| `dvfs=3` | scale voltage up on demand for overclocking, the default |

Mode 3 is the default and the right choice for most systems. Mode 2 fixes the voltage for default operating frequencies. Mode 1 allows undervoltage; the docs note that headless systems might benefit from a small power reduction with `dvfs=1` at the risk of PCIe stability issues.

PCIe is the high-speed expansion bus used by add-on cards and some storage devices. That trade is a power optimization, not an overclocking strategy. Choosing that power-saving mode on an overclocked desktop is saving pennies on the electricity bill while the engine is on fire.

There is an interaction that catches people who copy a Pi 3 config: if `over_voltage` is specified in `config.txt`, then dynamic voltage scaling is disabled and the system reverts to `dvfs=2`. The latest firmware automatically scales voltage up if the system is overclocked, and manually setting `over_voltage` disables that automatic voltage scaling.

In other words, the old fixed-voltage knob turns off the feature that makes a Pi 4 overclock convenient. The old knob is not a souvenir; it is a switch that shuts off the adult supervision, which is an odd thing to install on purpose.

The documented Pi 4 voltage offset is `over_voltage_delta`. It adds the given offset in microvolts to the number calculated by the DVFS algorithm. A microvolt is one millionth of a volt, so a delta of 20000 means 0.02 V. The docs define `over_voltage_delta` for Pi 4 and Pi 5, and they do not publish a recommended delta or a maximum safe delta. Start small, change one value at a time, and let the measurements decide.

`over_voltage` still exists with the documented range of -16 to 8, mapping to 0.95 V to 1.55 V in 0.025 V steps. Values above 6 are only allowed when `force_turbo=1` is specified, and that combination also sets the warranty bit if an `over_voltage_*` option is above 0. `over_voltage_min` is deprecated on Raspberry Pi 4 and Raspberry Pi 5. For a Pi 4 tuning session, `over_voltage_delta` is the documented tool that preserves automatic scaling.

Frequency also steps with load. The Pi 4's stepped CPU governor frequencies are 1500 MHz, 1000 MHz, 750 MHz, and 600 MHz, and the default governor is `ondemand`. An idle board sitting at a lower step is normal behavior. To see the top clock, you need work for the CPU to do. A Pi 4 resting at 600 MHz is not lazy; it is following the schedule the governor wrote.

## Tune clock domains, not one GPU knob

A clock domain is a group of hardware driven by its own clock signal, and the Pi 4 has more of them than the one big `gpu_freq` number suggests. The GPU core and the CPU each have their own PLLs, which are phase-locked loops, the circuits that generate a stable clock frequency. SDRAM and the GPU have their own PLLs as well.

Those clock domains can run at completely unrelated frequencies without interfering with each other. The h264, v3d, and ISP blocks share a PLL. Every clock domain has its own mood, its own limit, and its own opinion about sharing.

The practical consequence is that `gpu_freq` is a blunt instrument.

The docs recommend using the individual frequency settings such as `isp_freq` and `v3d_freq` rather than `gpu_freq` when overclocking, because the maximum stable frequency is different for the ISP, V3D, HEVC, and other blocks. A clock that one block tolerates may be too fast for another. Tuning them separately lets you find where the limit actually is. Swinging the big combined knob is like tuning a piano with a sledgehammer; the note may change, the piano may leave, and it will not be the one you wanted anyway.

`hevc_freq` sets the High Efficiency Video Codec block frequency in MHz as an individual override of `gpu_freq`, and the docs mark it as Raspberry Pi 4 only. `v3d_freq` covers the 3D graphics block, which is the one most people care about when they want smoother desktop effects or a game to hold its frame rate. `isp_freq` covers the image signal processor block used by the camera pipeline.

| Option | Block it sets |
|-|-|
| `arm_freq` | Arm CPU |
| `core_freq` | core clock, including the display constraint |
| `isp_freq` | image signal processor |
| `v3d_freq` | 3D graphics |
| `hevc_freq` | High Efficiency Video Codec, Pi 4 only |
| `sdram_freq` | SDRAM, fixed at 3200 MHz on Pi 4 |

`gpu_freq` sets several of those blocks together. The individual options are the ones the docs recommend for overclocking because each block can reach a different maximum.

The core clock has a display constraint. On the Pi 4, the idle `core_freq` must be high enough for the highest pixel clock, and `core_freq` is boosted above 500 MHz if the display mode is 4Kp60, which means 4K resolution at 60 frames per second. The documented maximum `core_freq` is 500 MHz by default and 550 MHz with `hdmi_enable_4kp60`.

The `hdmi_enable_4kp60` setting applies only to the Pi 4B, CM4, CM4S, and Pi 400, and enabling it increases power consumption and temperature. A higher core clock is not free thermal headroom. The 4K display gets its clock and sends you the heat bill.

SDRAM is the short part of the list. SDRAM overclocking on Raspberry Pi 4 or newer is not supported, the SDRAM voltage options are not supported on Pi 4 or later devices, and the SDRAM frequency is not configurable. The default 3200 MHz is the number you get. There is no hidden memory knob to find, no matter how many forum posts suggest looking behind the radiator.

Here is an illustrative config block, not an official recommendation and not a measured stable result:

```ini
# /boot/firmware/config.txt - illustrative Pi 4 settings
arm_freq=1600
# over_voltage_delta=20000
v3d_freq=550
```

The `over_voltage_delta=20000` line is commented out on purpose. A 20000 microvolt offset is 0.02 V above what the DVFS algorithm chooses, and whether your board needs it at `arm_freq=1600` is something you measure. The same goes for `v3d_freq=550`: it is a starting point to test, not a documented safe value. Change one block at a time so the result points at the line that caused it. Two new lines and one failed boot is a mystery novel with two suspects, one corpse, and a detective who has already gone home.

Here is how that plays out in practice. Suppose the board fails to boot at `arm_freq=1600` with the delta commented out. Set `over_voltage_delta=20000`, reboot, and re-run the workload. That adds 0.02 V to whatever the DVFS algorithm calculated.

If the flag pattern clears, keep the setting. If it does not, you can step the delta up or step `arm_freq` down. The docs do not publish a maximum delta, so the measurement is the stop condition.

The Pi 4B R1.4 and Pi 400 owners get a bonus here: if `arm_boost` is already giving you 1800 MHz, your first experiment is likely a small increase above that, or a V3D improvement that leaves the CPU clock alone. Earlier Pi 4B owners start from 1500 MHz. In both cases, record the before clock and the workload result before editing anything. A baseline is the only evidence that your evening produced a speedup instead of a placebo with a reboot.

## Cooling and power before clock numbers

The Raspberry Pi 4 Model B continues with the same PCB technology as the Raspberry Pi 3 Model B+ to help dissipate excess heat. The documentation says there is currently no soft limit defined for the Pi 4.

That makes the thermal response simpler to reason about than the Pi 3B+ one, and it also means there is no early warning step before the main throttle band. No soft limit means no polite cough before the firmware starts taking your clock away, one slice at a time, with a small ceremonial drum.

When the core temperature is between 80 C and 85 C, the Arm cores are progressively throttled back. If the temperature reaches 85 C, both the Arm cores and the GPU are throttled back. `temp_limit` sets the overheat protection, defaults to 85 C, returns clocks and voltages to default when the SoC (system on chip, the chip containing the CPU and GPU) reaches that value, and clamps values above 85 to 85. Overclocking and overvoltage are disabled at runtime when the SoC reaches `temp_limit`.

The docs are calm about heatsinks. Built-in throttling means heatsinks are not required to prevent overheating damage to the SoC. A heatsink or small fan can still reduce thermal throttling and improve performance. That is the sensible framing: cooling is not a safety requirement, it is how you keep the clock you paid for. The chip will survive without a cooler; your overclock may not.

For a Pi 4 in the official case, the docs describe adding the Raspberry Pi 4 Case Fan to the lid. The fan is rated at 0.18 A, operates at 5 V DC supplied through the 40-pin GPIO header, and typically draws 60 mA, or 300 mW. A small fan moving air over the SoC can be the difference between a stable 1.8 GHz run and a throttle that starts a few minutes into a long job. Sixty milliamps is a bargain for keeping a clock honest.

Supply voltage is the other half. It is essential to keep the supply voltage above 4.8 V for reliable performance, according to the docs. Below 4.63 V (plus or minus 5 percent), the Arm cores and GPU are throttled and a message is added to the kernel log.

The Pi 4 and Pi 400 use a USB-C connector, and Raspberry Pi recommends a 3 A USB-C supply. All models require 5.1 V, so check the label. A marginal cable or a laptop port can look fine at idle and sag under load, which is exactly when the throttle flag appears. Treat the power supply as part of the cooling setup rather than a separate purchase. A laptop port is a polite suggestion of power; a supply is a promise.

When a run shows trouble, read the flags before changing a number, because the flag knows what actually happened. A `0x1` or `0x10000` result points at the supply: check the USB-C supply and the cable, and confirm with `vcgencmd get_config` what the board actually loaded. A `0x2` or `0x4` result alongside a temperature near the 80 C band points at cooling. If the temperature is comfortable and the flags are clear, the clock itself is the suspect.

Test the cooling and supply at the default clock before you overclock. If the board reaches the 80 C to 85 C band or reports undervoltage during a default run, adding clock frequency will make that worse. Fix the thermal path and the power path first, then start tuning. Overclocking a board that already throttles at stock is adding a fifth story to a house with a cracked foundation.

## Boot, verify, and read the throttle flags

Configuration lives in `/boot/firmware/config.txt` on current Raspberry Pi OS. The GPU reads the file before the Arm CPU and Linux start, entries are one `property=value` statement per line, `#` starts a comment, and there is a 98-character line limit. Characters past the limit are ignored. Changes take effect only after a reboot. Keep entries short and put the explanation in a comment line above.

Before changing anything, capture a baseline at the default settings: `vcgencmd measure_clock arm` under load, `vcgencmd measure_temp`, `vcgencmd get_throttled`, and a time for your workload. That baseline tells you whether the board is already throttling at the default clock and gives you a before number to compare against. Without it, a higher clock in the config is hard to judge against anything. A number with no baseline is just a boast with a decimal point.

After the reboot, verify what loaded. `vcgencmd get_config arm_freq` shows a setting, `vcgencmd get_config int` shows integer settings, and `vcgencmd get_config str` shows string settings. Not every setting is retrievable this way, so a blank answer is not proof of a missing line. The config file is still the source of truth for what you wrote; `get_config` is the check that the firmware read it.

The live clock has two views. `vcgencmd measure_clock arm` reports the instantaneous actual Arm frequency in Hz. `cat /sys/devices/system/cpu/cpu0/cpufreq/scaling_cur_freq` reports the kernel-requested frequency in kHz, and you divide by 1000 to compare it with MHz. The docs warn that throttling might mean the CPU is actually running more slowly than the kernel file reports, so the kernel value can overstate the truth when the board is hot.

Read the actual clock while the workload runs. The kernel file is the request; the measurement is the receipt.

Temperatures come from two documented sources on the Pi 4, and both are cheaper than a thermal camera. `vcgencmd measure_temp` reports the GPU temperature. `cat /sys/class/thermal/thermal_zone0/temp` returns a number that you divide by 1000 to get degrees Celsius. Run both if you like; either is enough to tell whether the SoC is near the 80 C throttle band.

The throttle flags are the most direct summary of what the firmware thinks is wrong:

| Bit | Meaning |
|-|-|
| `0x1` | undervoltage detected |
| `0x2` | Arm frequency capped |
| `0x4` | currently throttled |
| `0x8` | soft temperature limit active |
| `0x10000` | undervoltage has occurred |
| `0x20000` | Arm frequency capping has occurred |
| `0x40000` | throttling has occurred |
| `0x80000` | soft temperature limit has occurred |

`vcgencmd get_throttled` returns that pattern. The low bits describe current conditions; the high bits with the extra zero describe what happened since boot. A value of `0x0` is the clean result. The fetched docs do not print a literal sample of `measure_clock arm` or `get_throttled` output, so capture your own before quoting a format. [?]

A repeatable test loop is short. Record the requested clock and a baseline workload result, then reboot with the new setting. Note `measure_clock arm` under load, run the same job until temperature plateaus, and read `measure_temp` and `get_throttled` at the end. If the clock holds and flags stay clear, keep the setting. If the low bits or the high bits contain an undervoltage flag or a throttling flag, the clock number in the config is not what your workload is getting.

The Pi 4 has no soft temperature limit defined, so an active `0x8` bit is worth investigating rather than assuming it means the 3B+ behavior. The docs define the bit but do not describe a Pi 4 soft-limit setting. [?]

## Recover, then tune to your workload

Most overclocking issues show up immediately, when the device fails to boot. The documented recovery steps are to remove any clock frequency overrides from `config.txt`, increase the core voltage using `over_voltage_delta`, and re-apply overclocking parameters while avoiding the previous known-bad values. If the board will not boot, remove the storage card and edit the boot partition from another computer; the docs document that path for `config.txt`.

If you need to change voltage, prefer `over_voltage_delta` over `over_voltage` so automatic scaling stays active. Specifying `over_voltage` disables dynamic voltage scaling and reverts the system to `dvfs=2`, which is not the mode most overclocking sessions want. Changing one setting at a time also keeps the recovery path short: if a boot fails after a two-line edit, removing the last line tells you which one to blame.

The warranty bit hangs over this section, so get the exact rule right. The overclock bit sets when `force_turbo` is set to 1 and any of the `over_voltage_*` options is set to a value of more than 0.

`force_turbo` forces turbo-mode frequencies even when the Arm cores are not busy, and the docs note that enabling it might set the warranty bit if an `over_voltage_*` option is also set. Leave `force_turbo` unset for normal overclocking and you avoid the documented trigger. The docs do not state whether `over_voltage_delta` counts as an `over_voltage_*` option for that condition, so do not assume either way. [?] A permanent bit is a small thing until the day you want to know why the board remembers your weekend.

There is a second failure mode between a clean boot and a working overclock: the board boots, runs for a few minutes, and then throttles or crashes. Treat that as a failure. Lower the clock or the block frequency, check cooling and supply, and run the workload again. A boot test is not a stability test. A boot test only proves the board can read the file; it says nothing about whether the board can survive a spreadsheet.

The docs give no recommended or maximum stable Pi 4 overclock beyond the `arm_boost` 1.8 GHz mode. That makes the decision rule simple. After each boot, check that the setting loaded, that the clock holds under your own workload, that the temperature stays below the throttle band, and that `get_throttled` stays clean. When the next step fails twice, stop at the last working config.

If your board is already at 1800 MHz through `arm_boost`, the next experiment is a specific block clock with a visible effect, such as V3D for graphics or the core clock for a 4Kp60 display. If your board is an earlier revision, decide whether `arm_boost` applies before you aim at 1800 MHz. Raising `arm_freq` and `v3d_freq` together makes it impossible to tell which one caused a failure; raise one and measure.

Keep the failed values in a comment. A Pi 4 that fails to boot after a two-line edit is an inconvenience. A Pi 4 that fails to boot with no record of the old values is a scavenger hunt. Record the supply, the cooler, the workload, and the throttle result beside the clock; that set of numbers is reproducible, and the clock number by itself is not.

## Further reading

- [Raspberry Pi documentation: Overclocking options](https://github.com/raspberrypi/documentation/blob/master/documentation/asciidoc/computers/config_txt/overclocking.adoc) - The per-model defaults table and every clock and voltage option, including the Pi 4-only notes.

- [Raspberry Pi documentation: Frequency management and thermal control](https://github.com/raspberrypi/documentation/blob/master/documentation/asciidoc/computers/raspberry-pi/frequency-management.adoc) - DVFS modes, the stepped governor, and the thermal bands that decide sustained clocks.

- [Raspberry Pi documentation: Common options](https://github.com/raspberrypi/documentation/blob/master/documentation/asciidoc/computers/config_txt/common.adoc) - Exact `arm_boost` and `hdmi_enable_4kp60` behavior.

- [Raspberry Pi documentation: Graphics utilities](https://github.com/raspberrypi/documentation/blob/master/documentation/asciidoc/computers/os/graphics-utilities.adoc) - The `get_throttled` flag table used to diagnose a failed overclock.

- [Raspberry Pi documentation: Raspberry Pi revision codes](https://github.com/raspberrypi/documentation/blob/master/documentation/asciidoc/computers/raspberry-pi/revision-codes.adoc) - How to decode the revision code from `/proc/cpuinfo`.

- [Raspberry Pi documentation: Power supply](https://github.com/raspberrypi/documentation/blob/master/documentation/asciidoc/computers/raspberry-pi/power-supplies.adoc) - Official power supply recommendations.
