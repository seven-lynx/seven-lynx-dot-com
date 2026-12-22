---
title: "Overclocking Raspberry Pi 3"
slug: "overclocking-raspberry-pi-3"
summary: "Raise the CPU and GPU clocks on a Raspberry Pi 3 through config.txt, with cooling, voltage, verification, and a rollback that survives a bad boot."
published: "2026-12-22"
featured: "false"
tags: [raspberry-pi, overclocking, hardware]
reading_time: "17"
table_of_contents: "true"
---

## Overview

A Raspberry Pi 3 keeps its clock settings in a plain text file, which makes overclocking sound like a typo away from free performance. The typo is the easy part. The board that fails to boot, the clock that appears in the config file but never appears under load, and the thermal throttle that quietly undoes the whole experiment are the interesting part.

I treat a Pi 3 overclock as a short experiment with five stages: cool the board, make one small settings change, boot, measure the result, and keep the old config ready if the board disagrees. The goal is not a headline frequency from a forum post. The goal is a clock your specific board holds under your workload while staying below the firmware's thermal and voltage limits.

This guide covers the Raspberry Pi 3 Model B, A+, and B+ running current Raspberry Pi OS. It uses the official `config.txt` options and the documented defaults for each model. The official documentation publishes no recommended overclock and no maximum stable frequency for the Pi 3, so every numeric example here is a starting point to test rather than a promise.

The commands are written for a terminal on the Pi. None of them were run on physical Pi 3 hardware for this article, because no board was attached when the evidence was collected. Treat the first run on your own board as the real measurement, and keep notes.

## What overclocking changes on a Pi 3

Raspberry Pi boards do not use a BIOS like a desktop PC. They read a configuration file called `config.txt`, and the GPU reads that file before the Arm CPU and Linux start. On current Raspberry Pi OS the boot partition is mounted at `/boot/firmware/`, so the file you edit is `/boot/firmware/config.txt`. Changes take effect only after a reboot.

Each non-comment line is one `property=value` statement, where the value is an integer or a string. A `#` starts a comment. There is a 98-character limit per line, and Raspberry Pi OS ignores anything past that limit, which is a quiet way to lose half an option you spent ten minutes checking. Keep each entry short and put the reasoning in a separate comment above it.

A clock frequency in MHz is millions of cycles per second, so `arm_freq=1200` configures the Arm CPU for 1,200 MHz, or 1.2 GHz. The Arm cores are the CPU cores that run Linux and your programs. The GPU and its video blocks have their own clock settings, separate from the CPU.

The Pi 3 family ships with different defaults depending on which of the three models you own, and those defaults matter. Know what you are starting from before you change it. The documented values are:

| Setting | Pi 3 Model B | Pi 3 Model A+ and B+ |
|-|-|-|
| `arm_freq` | 1200 MHz | 1400 MHz |
| `core_freq` | 400 MHz | 400 MHz |
| `h264_freq` | 400 MHz | 400 MHz |
| `isp_freq` | 400 MHz | 400 MHz |
| `v3d_freq` | 400 MHz | 400 MHz |
| `sdram_freq` | 450 MHz | 500 MHz |
| `arm_freq_min` | 600 MHz | 600 MHz |
| `core_freq_min` | 250 MHz | 250 MHz |

`arm_freq` sets the Arm CPU frequency in MHz. `gpu_freq` sets `core_freq`, `h264_freq`, `isp_freq`, `v3d_freq`, and `hevc_freq` together, which is convenient until one block reaches its limit before the others do. The docs recommend individual frequency settings for overclocking because each block has its own maximum stable point.

`core_freq` drives the L2 cache and the memory bus. The L2 cache is the fast memory that sits beside the CPU core. The documentation says it offers a small benefit for SDRAM on the Pi 2 and Pi 3, which is a polite way of saying do not expect a large gain from pushing it.

`sdram_freq` sets the SDRAM frequency in MHz. SDRAM is the board's synchronous dynamic random-access memory, the main system memory. Unlike the Pi 4 and newer boards, the Pi 3 is not excluded from SDRAM overclocking. There are separate SDRAM voltage options, but those sit further down the risk ladder than a small CPU bump.

One housekeeping note before the fun: the `raspi-config` overclock preset in the current docs covers Raspberry Pi 1 and Raspberry Pi 2, and nothing newer. There is no menu preset for the Pi 3, so you edit `config.txt` directly. Do not import options such as `arm_boost`, `over_voltage_delta`, or `dvfs` from guides for newer boards. Those options are documented for Pi 4 and Pi 5, and the Pi 3 defaults table has no `arm_boost` column.

If you want to confirm what is actually active rather than what you meant to write, `vcgencmd get_config <config>` shows one setting, `vcgencmd get_config int` shows integer settings, and `vcgencmd get_config str` shows string settings. Not every config setting can be retrieved with `vcgencmd`, so a missing value does not prove the line was ignored. Check again after a reboot.

## Cool it and feed it before you raise a clock

The firmware has two quiet ways to cancel an overclock: heat and supply voltage. Both are documented, and both act at runtime rather than at boot. If you skip this section, the config file may still say 1300 while the board spends its afternoon at 1200.

Temperature is the first limit. When the core temperature is between 80 C and 85 C, the Arm cores are progressively throttled back. If the temperature reaches 85 C, both the Arm cores and the GPU are throttled.

The setting `temp_limit` is the overheat protection. Its default is 85 C, it returns clocks and voltages to default when the SoC reaches that value, and values above 85 are clamped to 85. The SoC, or system on chip, is the single chip that contains the CPU and GPU along with other blocks.

Overclocking and overvoltage are disabled at runtime when the SoC reaches `temp_limit`, which defaults to 85 C. They are also disabled when an undervoltage situation is detected. Those two sentences are the reason a cooling and power check belongs before any frequency edit: the board can accept your settings at boot and then refuse to honor them once it warms up or the supply sags.

The Pi 3 Model A+ and B+ add a setting called `temp_soft_limit`, which exists only on those two models. It defaults to 60 C and can be raised to a maximum of 70 C, although the docs warn that the higher value might cause instability. At the soft limit the clock drops from 1400 MHz to 1200 MHz and the operating voltage is reduced slightly.

The documentation describes this as a way to maximize the time the device can sprint before reaching the hard limit at 85 C, which is when both Arm and GPU are throttled. In other words, the 3A+ and 3B+ start walking at 60 C so they do not collapse at 85 C.

A heatsink or a small fan does not change what clock the chip will accept at boot. It changes how long the chip holds that clock after work starts, because the throttle thresholds are temperatures and moving heat away from the SoC keeps it below them longer.

Test cooling under the workload you care about. An idle desktop is a poor thermal test because the CPU is not producing much heat.

For voltage, the documentation says it is essential to keep the supply voltage above 4.8 V for reliable performance. A supply designed to charge a 3.7 V LiPo battery can fall to 4.2 V.

Below 4.63 V (plus or minus 5 percent), the Arm cores and GPU are throttled and a message is added to the kernel log. All Raspberry Pi models require a 5.1 V supply, and for Pi 1, Pi 2, and Pi 3 the recommendation is a 2.5 A micro USB supply. A phone charger that came free with something else is not a power budget.

Use the recommended supply first. Read the temperature and throttle flags before blaming the clock number. A board that throttles at the default clock has a cooling or power problem, not an overclocking opportunity.

## Pick numbers, edit config.txt, and mind the warranty bit

The main knobs on a Pi 3 are `arm_freq`, `core_freq`, `sdram_freq`, and `over_voltage`. Start with `arm_freq` alone. A small bump is easier to diagnose than several simultaneous changes, and one variable at a time means a failed boot points at a single line.

`arm_freq` takes the Arm frequency in MHz. `over_voltage` is the CPU and GPU core upper voltage limit, with a documented range of -16 to 8 that maps to 0.95 V to 1.55 V in 0.025 V steps. The default is 0, which the docs list as 1.35 V. Values above 6 are only allowed when `force_turbo=1` is specified.

On a Pi 3, keep the value modest and change one thing at a time. If the board is unstable at the default voltage, adding a little core voltage is the documented recovery direction, but voltage and heat rise together.

`over_voltage_sdram` sets three SDRAM voltage adjustments, each taking the range -16 to 8 and mapping to 0.8 V to 1.4 V in 0.025 V steps. It is not supported on Pi 4 or later devices, so it is a Pi 3-era option. I would leave it alone until the CPU and cooling are settled, because memory errors are less obvious than a boot failure.

Here is an illustrative starting point, not an official recommendation and not a measured stable result:

```ini
# /boot/firmware/config.txt - illustrative Pi 3 settings
arm_freq=1300
over_voltage=2
# leave force_turbo off
```

With the documented 0.025 V steps, `over_voltage=2` corresponds to an offset of 0.05 V above the default. Whether a specific board runs stably at `arm_freq=1300` is a per-board test result, not a documented fact. If 1300 works under load, consider the next small step after you have collected a few solid measurements. If it fails, go back to the default.

`force_turbo` forces turbo-mode frequencies even when the Arm cores are not busy. You usually do not want it: the docs note that enabling it might set the warranty bit if an `over_voltage_*` option is also set.

`initial_turbo` enables turbo mode from boot for a number of seconds, or until `cpufreq` sets a frequency, with a maximum value of 60. There is a documentation conflict here. The option text says the November 2024 firmware update changed the default from 0 to 60 to reduce boot time, while the common defaults table lists `initial_turbo` as 0 seconds. Check the value on your board with `vcgencmd get_config initial_turbo` rather than trusting either table. [?]

The kernel CPUFreq driver starts with the powersave governor, the policy that decides when to change the CPU frequency, and switches to on-demand during boot when `raspi-config` is installed. With the on-demand governor, the CPU frequency varies with processor load. An idle Pi sitting at a low clock is normal even when `arm_freq` is set high; you need load to see the configured frequency.

Now the bit people mention in forum arguments: the warranty bit. The documentation says that setting any overclocking parameters to values other than those used by `raspi-config` might set a permanent bit within the SoC, which makes it possible to detect that the board was once overclocked.

The exact documented trigger is narrower than the rumor. The overclock bit sets when `force_turbo` is set to 1 and any of the `over_voltage_*` options is set to a value of more than 0. The one-time programmable (OTP) register documentation lists public bit definitions and does not name an overclock bit, so keep the claim to that documented condition. [?]

For a conservative setup, leave `force_turbo` at 0 and `over_voltage` at 0 or omitted. The docs do not promise that every other setting leaves no permanent trace, and they also do not document a maximum value for the bit beyond the trigger above. Treat the bit as one more input to your decision rather than a reason to guess about the silicon.

Before you save the file, make a copy of the version that currently boots. A working `config.txt` on the card or on your desktop is cheaper than a reinstall. Write down the clock and voltage pair you are testing in the comment above each line, because a bare `arm_freq=1350` six months later tells you nothing about which step failed.

## Boot, measure, and stress the result

The clock you typed into the file is a request. The clock the board actually holds under load is the result. Verification means three checks: what the firmware reports for the setting, what the Arm core is actually running at, and what the temperature and throttle flags say after a real workload.

After a reboot, ask the firmware what it loaded. `vcgencmd get_config arm_freq` shows a setting, `vcgencmd get_config int` shows integer settings, and `vcgencmd get_config str` shows string settings. Not every config setting can be retrieved with `vcgencmd`, so a missing line is not proof the file was ignored. Also read the model, revision code, and serial number with `cat /proc/cpuinfo`; the last three lines show them, which is useful when comparing notes with another board.

For the live clock, `vcgencmd measure_clock arm` reports the instantaneous actual Arm frequency in Hz. The kernel-requested value is in `/sys/devices/system/cpu/cpu0/cpufreq/scaling_cur_freq`, in kHz; divide by 1000 to compare it with MHz. The docs warn that throttling can mean the CPU is actually running more slowly than the kernel-requested value reports, so the kernel file can overstate the truth when the board is hot. Read the actual clock while your workload is running, not only at idle.

Temperature has two documented sources. `vcgencmd measure_temp` reports the GPU temperature. `cat /sys/class/thermal/thermal_zone0/temp` gives a number that you divide by 1000 to get degrees Celsius. Running both takes no time, and the difference between them is small enough that either is useful for a decision about throttling.

The throttle flags are the part I would check last and trust most:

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

`vcgencmd get_throttled` returns that bit pattern. The low bits describe what is happening now; the high bits with the extra zero describe what has happened since boot. A value of `0x0` is the clean result. The fetched docs describe the bit meanings but do not print a literal sample of `get_throttled` or `measure_clock arm` output, so confirm the exact format on your board before pasting it into a bug report. [?]

A workable before/after loop is short. Note `measure_clock arm`, run your own workload until the temperature plateau settles, then re-check the clock, `measure_temp`, and `get_throttled`. A higher number that survives the workload with clear flags is a real gain. A higher number that collapses when the SoC warms up is a config file with a heating problem.

If you want a loop that is easy to repeat, run the same job for the same duration before and after each change and write down four values: requested clock, actual clock under load, peak temperature, and `get_throttled`. Four numbers on one line beat a vague memory of how fast the desktop felt. The kernel file `/sys/devices/system/cpu/cpu0/cpufreq/scaling_cur_freq` is the requested clock in kHz, and `vcgencmd measure_clock arm` is the actual clock in Hz, so do not mix the units when you compare them.

## Recover from a bad overclock

Most overclocking issues show up immediately, when the device fails to boot. That is good news, because it usually means the board is not damaged; it is refusing a config it cannot start with. The documented recovery steps are to remove any clock frequency overrides from `config.txt`, increase the core voltage, and re-apply overclocking parameters while avoiding the previous known-bad values.

The official recovery text says to increase the core voltage using `over_voltage_delta`, but that option is documented for Raspberry Pi 4 and Raspberry Pi 5. On a Pi 3, the equivalent knob is `over_voltage`. That mapping is an inference from the option tables rather than a sentence in the Pi 3 recovery text. [?]

If the board will not boot, remove the storage card and edit the boot partition from another computer; the docs document that path for `config.txt`. Delete the added clock lines first and boot at defaults. Then add the working baseline back, write down the value that failed, and retry with one change and a little more voltage. A copy of the last working config is cheaper than a reinstall.

There is a second failure mode that does not stop the boot: the board boots, reports the new clock, runs for a few minutes, and then throttles or crashes under load. Treat that as a failure too, even though the recovery procedure above only talks about boot. Back off the clock, improve cooling or voltage, and repeat the workload. A board that passes a boot test and then fails a ten-minute job is not stable.

The recovery procedure is deliberately mechanical because guessing under pressure is expensive. Remove the override, boot the known-good config, confirm the default clock with `vcgencmd measure_clock arm`, and then change one variable. If you changed both `arm_freq` and `over_voltage` at once, you have two suspects and one board; change them one at a time from now on.

Keep the failed line and its symptom in the comment you removed. A note like 1350 failed to boot while 1300 was stable is a result. "Overclocking did not work" is a mood.

## What to expect and what to try next

The official documentation gives defaults and option ranges but no recommended overclock and no maximum stable frequency for the Pi 3. Anyone who quotes a guaranteed MHz number is quoting their board, their cooler, and their workload. The useful output of this exercise is a method rather than a number.

Measure one workload before and one workload after. If the board completes the same job faster, holds the higher clock through the run, and shows no throttle flags, you have a gain worth keeping. If the clock looks higher at idle but the temperature sits in the 80 C to 85 C band once work starts, fix cooling before trying another frequency step.

A simple decision rule after each boot: flags clean and temperature below the throttle band means keep the setting and consider one more small step. Flags present or temperature at the limit means back off, improve cooling or voltage, and re-test. Stop when the next step fails twice, and keep the last working config.

The next sensible experiment is the workload you already run, not a synthetic score from someone else's benchmark. Time the job you actually run, record the clock and temperature while it runs, and compare. A Pi 3 that is stable and cool, with a slight speedup, beats a Pi 3 that boots at an impressive number and throttles back to the default as soon as it is asked to do anything.

If you have a Pi 3 Model B+ and the soft limit is cutting in at 60 C, decide deliberately whether raising `temp_soft_limit` toward 70 C is worth the documented risk of instability. The safer experiment is better cooling, which raises the temperature at which the same firmware rule fires without changing the rule. Either way, measure after the change.

Finally, record the supply and cooling setup beside the numbers. A clock result without the power supply and the cooler is not reproducible, and the next person to read your notes will assume the board is magic. It is not magic; it is a config file, a temperature, and a voltage with opinions.

## Further reading

- [Raspberry Pi documentation: Overclocking options](https://github.com/raspberrypi/documentation/blob/master/documentation/asciidoc/computers/config_txt/overclocking.adoc) - Every option, range, default table, and the warranty-bit rule in one official page.

- [Raspberry Pi documentation: Frequency management and thermal control](https://github.com/raspberrypi/documentation/blob/master/documentation/asciidoc/computers/raspberry-pi/frequency-management.adoc) - Explains the 80 C to 85 C throttle band, the 3B+ soft limit, and why supply voltage matters.

- [Raspberry Pi documentation: Graphics utilities](https://github.com/raspberrypi/documentation/blob/master/documentation/asciidoc/computers/os/graphics-utilities.adoc) - The `vcgencmd get_throttled` bit table you need to interpret after a stress run.

- [Raspberry Pi documentation: What is config.txt?](https://github.com/raspberrypi/documentation/blob/master/documentation/asciidoc/computers/config_txt/what_is_config_txt.adoc) - File location, syntax, line limit, and how to inspect active settings.

- [Raspberry Pi documentation: Power supply](https://github.com/raspberrypi/documentation/blob/master/documentation/asciidoc/computers/raspberry-pi/power-supplies.adoc) - Official supply recommendation for the Pi 3 and the low-voltage detection threshold.
