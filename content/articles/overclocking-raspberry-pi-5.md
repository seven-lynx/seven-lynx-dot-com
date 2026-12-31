---
title: "Overclocking Raspberry Pi 5"
slug: "overclocking-raspberry-pi-5"
summary: "Overclock a Raspberry Pi 5 through config.txt, with the Active Cooler, a microvolt voltage delta, PMIC power readings, and a rollback for a bad boot."
published: "2026-12-22"
updated: "2026-12-22"
featured: "false"
tags: [raspberry-pi, overclocking, hardware]
reading_time: "16"
table_of_contents: "true"
---

## Overview

A Raspberry Pi 5 overclock behaves less like a text-file dare and more like a cooling test with a config file attached. The default Arm clock is 2400 MHz, the firmware handles voltage scaling automatically, and the official documentation recommends the Active Cooler for people who intend to overclock. The fan curve, the supply rail, and the throttle flags are part of the experiment rather than accessories to it. On this board the heatsink is not a garnish; it is a co-author.

Some habits from older boards need to stay retired. The `dvfs` setting has been removed on 5-series devices and is effectively always mode 3. That old switch is now a decorative word in a config file, a little fossil from a previous generation.

SDRAM overclocking is not supported on the Pi 5, and the SDRAM frequency, the clock of the board's main memory, is not configurable at all on this generation. The `arm_boost` option belongs to later Raspberry Pi 4B revisions and the Pi 400, and it does not apply to the Pi 5 at all. What remains useful is `arm_freq`, the microvolt offset `over_voltage_delta`, and a measurement loop that reads the real supply and the real temperature. The Pi 5 has fewer knobs, which is the firmware's way of saying the remaining knobs matter more.

This guide covers the Raspberry Pi 5, Pi 500, and Pi 500+ running current Raspberry Pi OS, and it treats all three as one family of board with the same rules. It uses the documented defaults and options from the official documentation. The docs publish no recommended overclock and no maximum stable `arm_freq` or `over_voltage_delta` for the Pi 5, so the numeric examples here are illustrative test starting points rather than guarantees.

No Raspberry Pi 5 hardware was attached when the evidence for this article was collected, so the commands below were not run on a board. Where the fetched documentation lacks a literal output sample, I say so rather than inventing one. Your own board is the instrument that turns these settings into a result. Anyone who tells you otherwise is selling you their board's weather report, and the forecast is always sunny in their forum post.

## Know the Pi 5 clock domains

A clock domain is a group of hardware blocks driven by one shared clock signal inside the chip. The Pi 5 keeps separate domains for the Arm CPU cores and several GPU-side blocks, which is why the defaults table has more columns than a first-time reader expects. The documented values for the Pi 5, Pi 500, and Pi 500+ are:

| Setting | Default |
|-|-|
| `arm_freq` | 2400 MHz |
| `core_freq` | 910 MHz |
| `isp_freq` | 910 MHz |
| `v3d_freq` | 960 MHz |
| `hevc_freq` | 910 MHz |
| `sdram_freq` | 4267 MHz |
| `arm_freq_min` | 1500 MHz |
| `core_freq_min` | 500 MHz |
| `gpu_freq_min` | 500 MHz |
| `isp_freq_min` | 500 MHz |
| `v3d_freq_min` | 500 MHz |
| `sdram_freq_min` | 4267 MHz |

The minimum values are the floors the clocks can drop to when the board is idle. `arm_freq_min` of 1500 MHz means the CPU can step down from 2400 MHz under light load. Seeing a lower clock on an idle desktop is normal; you need work to hold the top step. An idle Pi 5 loafing at 1500 MHz is not a failed overclock; it is a chip taking the afternoon off within its contract.

On the Pi 5, V3D is independent of `core_freq`, `isp_freq`, and `hevc_freq`. V3D is the 3D graphics block, the part that draws the desktop effects and anything a game renders. The `isp_freq` setting covers the image signal processor block, and `hevc_freq` covers the High Efficiency Video Codec block. That independence means a V3D change is a separate experiment from a core clock change, and you can test one without the other. The exact option descriptions for the other blocks are shared with earlier boards, but the Pi 5 table is the authority for the defaults.

There is one documentation conflict worth flagging before you edit. The options table describes `hevc_freq` as Raspberry Pi 4 only, while the defaults table lists `hevc_freq` at 910 MHz for the Pi 5, Pi 500, and Pi 500+. Do not set `hevc_freq` on a Pi 5 based on a forum post until you have checked what the firmware reports. Run `vcgencmd get_config hevc_freq` and treat the answer as the ground truth for your board. [?] Two tables, one chip, and a mystery column is not a recipe for confidence.

The rest of the old knobs are simpler. SDRAM overclocking on Raspberry Pi 4 or newer is not supported, the SDRAM voltage options are not supported on Pi 4 or later devices, and the SDRAM frequency is not configurable. The `dvfs` setting has been removed on 5-series devices and is effectively always mode 3, which is the dynamic voltage mode. `over_voltage_min` is deprecated on Raspberry Pi 4 and Raspberry Pi 5.

Leave those lines out of a Pi 5 config entirely and do not copy them from an older guide. Every obsolete line you paste is a little museum piece that does nothing.

`arm_boost` is not a Pi 5 option either. It applies only to later Raspberry Pi 4B revisions and all revisions of the Pi 400. If you arrived from a Pi 4 guide and your first instinct is to add `arm_boost=1`, the Pi 5 is already running 2400 MHz by default and has no documented boost switch in this table.

Finally, the `raspi-config` overclock preset in the current docs covers Raspberry Pi 1 and Raspberry Pi 2 only. There is no menu preset for the Pi 5, so the changes happen in `/boot/firmware/config.txt`. The overclocking option that matters on top of the defaults is `over_voltage_delta`, which adds a given number of microvolts to the voltage the DVFS algorithm calculates. DVFS means dynamic voltage and frequency scaling, the firmware policy that adjusts voltage with frequency and load. A microvolt is one millionth of a volt, so 20000 microvolts is 0.02 V.

With no SDRAM clock to tune and no `dvfs` switch to flip, the working plan on a Pi 5 is narrow: raise `arm_freq` in small steps, add a small `over_voltage_delta` only if the measurements ask for it, keep the cooling and supply solid, and verify under load. The next section explains why the cooling part is not optional. It is less optional than a seatbelt and slightly more optional than oxygen, at least while the fan is working.

## Cooling is part of the overclock

The official documentation is unusually direct here. Given the extra cooling performance of the Active Cooler, Raspberry Pi recommends it for customers who want to overclock their Raspberry Pi 5. That is as close to an official overclocking prerequisite as the docs get. The Active Cooler is a fan and heatsink assembly that plugs into the board's dedicated fan connector; the official fan options are the Active Cooler and the Case for Raspberry Pi 5.

Both official options plug into a four-pin JST-SH PWM fan connector in the upper right of the board, between the 40-pin GPIO header and the USB 2.0 ports. PWM stands for pulse-width modulation, the method the board uses to control fan speed by switching the fan supply rapidly. A JST-SH connector is the small keyed plug used for that fan header.

The fan connector pulls from the same current limit as USB peripherals, which is a detail to remember when you add USB devices that also draw power. The official case fan draws about 60 mA at 5 V, or 300 mW. A fan header and four USB ports sharing one budget is how a full-speed fan and an unpowered keyboard end up in the same story.

The firmware fan curve is documented, so you can predict what the cooler is doing at a given temperature:

| Temperature | Fan behavior |
|-|-|
| Below 50 C | off, 0 percent speed |
| 50 C | on at low speed, 30 percent |
| 60 C | medium speed, 50 percent |
| 67.5 C | high speed, 70 percent |
| 75 C | full speed, 100 percent |

Cooling uses the same mapping with 5 C hysteresis. Hysteresis means the fan waits for a 5 C change before switching to another step, so it does not flutter on and off around one threshold. The thresholds and speeds are adjustable with the `fan_tempN`, `fan_tempN_hyst`, and `fan_tempN_speed` dtoverlay settings.

A dtoverlay setting is a line that configures a device-tree parameter, the hardware description the firmware passes to Linux. The documented example is `dtparam=fan_temp0=55000` in `/boot/firmware/config.txt`, which keeps the fan off until 55 C instead of 50 C. Five degrees of silence, purchased with one line.

Change one fan value at a time and write down why. The docs give the single `fan_temp0=55000` example and describe the option families without a full worked fan-curve recipe. Treat the defaults as the documented behavior and any edit as your own experiment. [?]

The fan curve is not the throttle limit. The throttle bands are higher. When the core temperature is between 80 C and 85 C, the Arm cores are progressively throttled back. If the temperature reaches 85 C, both the Arm cores and the GPU are throttled back. Overclocking and overvoltage are disabled at runtime when the SoC (system on chip, the chip containing the CPU and GPU) reaches `temp_limit`, which defaults to 85 C, and values above 85 are clamped to 85.

On a Pi 5 you can also read the power management chip's own temperature with `vcgencmd measure_temp pmic`. The documentation says that command returns the PMIC temperature on Raspberry Pi 4 family and Raspberry Pi 5 family devices. A PMIC is the power management integrated circuit, the chip that regulates the board's supply rails and reports some of its voltages.

If the SoC is below 80 C but the board is hot enough that the fan is at full speed, you still have thermal headroom questions to answer before adding clock. The SoC can be cool while the power delivery chip is having a much worse afternoon.

The practical reading of all this: with the Active Cooler installed, the fan should step from 30 percent at 50 C to 50 percent at 60 C and 70 percent at 67.5 C, then reach full speed at 75 C. If a sustained workload pushes the temperature into the 80 C to 85 C band, the cooler or the airflow around the board is the limit, not the number in the config file. Fix that before raising `arm_freq` again.

## Voltage, power, and the config file

The Pi 5 still reads `/boot/firmware/config.txt` before Linux starts, and the rules are the same as on earlier Pi models. The GPU reads the file before the Arm CPU and Linux initialize, so changes take effect only after a reboot. Each non-comment line is a `property=value` statement, `#` starts a comment, and there is a 98-character line limit. Characters past that limit are ignored. The file format has not changed; only the useful options have.

The voltage option for overclocking is `over_voltage_delta`. On Raspberry Pi 4 and Raspberry Pi 5, it adds the given offset in microvolts to the number calculated by the DVFS algorithm.

With `dvfs` removed on 5-series devices and effectively always mode 3, the automatic scaling is the baseline and the delta is a manual trim on top of it. The docs do not publish a recommended delta or a maximum safe delta. Start with the setting commented or omitted, and add a small value only when a clock step fails without it. Change one value at a time. The delta is a fine adjustment, not a magic seasoning you add until the boot stops complaining.

Here is an illustrative config block, not an official recommendation and not a measured stable result:

```ini
# /boot/firmware/config.txt - illustrative Pi 5 settings
arm_freq=2600
# over_voltage_delta=20000
```

The `over_voltage_delta=20000` line is commented out because 20000 microvolts, or 0.02 V, is a test value rather than a documented starting dose. Whether `arm_freq=2600` is stable at that delta depends on your board, the cooler, and the workload. If you raise both values at once and the boot fails, you have two suspects. Raise the clock first and measure it. Add the delta only if the throttle flags or stability tell you to.

Reading the real supply rail is a Pi 5 feature that older boards did not have in this form. The Pi 5 PMIC has built-in ADCs, which are analog-to-digital converters, to measure the supply voltage. Run `vcgencmd pmic_read_adc EXT5V_V` to view the current supply voltage. The documentation prints this sample output:

```text
$ vcgencmd pmic_read_adc EXT5V_V
EXT5V_V volt(24)=5.06520000V
```

Running `vcgencmd pmic_read_adc` without a parameter lists every channel. The docs warn that these readings do not include USB current or anything else connected directly to the 5 V supply, because that power bypasses the PMIC. A USB hard drive can therefore be sagging the rail in a way the PMIC reading does not show. Measure the board's rail, then consider the whole load. A calm number from the PMIC is not proof that the whole desk is calm.

The supply rules are unchanged from earlier generations in their thresholds. It is essential to keep the supply voltage above 4.8 V for reliable performance. Below 4.63 V (plus or minus 5 percent), the Arm cores and GPU are throttled and a message is added to the kernel log. All models require a 5.1 V supply, and for Raspberry Pi 5 the recommendation is the 27 W USB-C Power Supply.

The 27 W supply also changes USB behavior. Raspberry Pi 5 provides 1.6 A to downstream USB peripherals when the supply is capable of 5 A at +5 V, which is 25 W. Other compatible supplies restrict USB devices to 600 mA. The power supply is apparently also in charge of how generous the USB ports feel.

Downstream USB peripherals are the devices you plug into the Pi's USB ports, such as a keyboard or a drive. If your workload includes USB storage, the difference between the recommended supply and a random USB-C charger can look like an overclock instability when it is really a power budget problem.

To confirm the config loaded, `vcgencmd get_config arm_freq` shows a setting, `vcgencmd get_config int` shows integer settings, and `vcgencmd get_config str` shows string settings. Not every config setting can be retrieved with `vcgencmd`, so a blank response is not proof the line was absent. The config file is what you wrote; `get_config` is what the firmware read.

Do not carry `dvfs=` or SDRAM settings into a Pi 5 config from an older guide. The `dvfs` setting is gone on 5-series devices, the SDRAM frequency is not configurable, and the SDRAM voltage options are not supported on Pi 4 or later devices. Those lines either do nothing or mislead the next person who reads the file.

## Measure, stress, and read the throttle flags

The config file says what you requested. The measurements say what the board delivered. On a Pi 5 the measurement set has four parts: the actual Arm clock, the SoC temperature, the PMIC temperature if you want the board-level view, and the throttle flags after a real workload.

`vcgencmd measure_clock arm` reports the instantaneous actual Arm frequency in Hz. The kernel-requested value is in `/sys/devices/system/cpu/cpu0/cpufreq/scaling_cur_freq`, in kHz, so divide by 1000 to compare it with MHz. The docs warn that throttling can make the CPU run more slowly than the kernel-requested value reports, which means the kernel file can overstate the clock when the board is hot. Read the actual clock while the workload is running. A requested clock is a wish; a measured clock is a fact.

`vcgencmd measure_temp` reports the SoC temperature. `cat /sys/class/thermal/thermal_zone0/temp` returns a number that you divide by 1000 to get degrees Celsius. `vcgencmd measure_temp pmic` returns the PMIC temperature on Raspberry Pi 5 family devices. The SoC reading is the one that decides the Arm and GPU throttle bands; the PMIC reading is useful context for board heat and power delivery.

The throttle flags are the clearest diagnosis:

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

`vcgencmd get_throttled` returns that bit pattern. The low bits describe what is happening now; the high bits with the extra zero describe what has happened since boot.

You can distinguish causes from the flags: a `0x1` or `0x10000` result points at supply voltage. A `0x2` or `0x4` result alongside a high temperature points at cooling. A `0x8` result is the soft temperature limit flag; the Pi 5 docs do not describe a Pi 5 soft-limit configuration, so treat that result as a prompt to investigate rather than a known setting. [?]

The fetched docs do not print a literal sample of `measure_clock arm` or `get_throttled` output, so capture your own board's format before quoting it. [?] The PMIC command does have a documented sample.

A repeatable loop: record the baseline clock and workload time, reboot with one change, then run the same workload until the temperature plateaus. Read `vcgencmd measure_clock arm` under load. Then read `vcgencmd measure_temp` and `vcgencmd get_throttled` at the end. Check the PMIC supply reading with the command from the previous section when an undervoltage flag appears. Keep the setting only if the clock holds, the temperature stays below the 80 C band, and the flags stay clear.

Here is an illustrative sequence. Boot at the default 2400 MHz and record the baseline values. Add `arm_freq=2600` with the delta commented out, then reboot and run the same workload. Keep the setting if the flags stay clear.

If undervoltage flags appear and the PMIC reading dips below 4.8 V, fix the supply before adding delta. If the temperature climbs into the band while the supply holds, the cooler or the airflow is the limit.

If the clock falls under load, compare it with the temperature. A board that drops toward the lower clock steps while the temperature climbs steadily is clearly cooling-limited. A board that shows undervoltage flags while the temperature is fine is supply-limited. The flags and the temperature tell you which knob to turn, which is cheaper than turning both. Turning both knobs at once is how you get a new config and no idea which half of it worked.

## Recover, and know when to stop

Most overclocking issues show up immediately, when the device fails to boot. The documented recovery steps are to remove any clock frequency overrides from `config.txt`, increase the core voltage using `over_voltage_delta`, and re-apply overclocking parameters while avoiding the previous known-bad values. If the board will not boot, remove the storage card and edit the boot partition from another computer; the docs document that path for `config.txt`.

The warranty bit has a precise documented trigger, and it is narrower than the rumor. The overclock bit sets when `force_turbo` is set to 1 and any of the `over_voltage_*` options is set to a value of more than 0. Keep `force_turbo` unset for normal overclocking and you avoid that documented condition. The docs do not state whether `over_voltage_delta` counts as an `over_voltage_*` option for the warranty bit, so do not assume either way. [?]

There is also a failure mode that is not a failed boot: the board boots, reports the higher clock, then throttles or crashes a few minutes into a job. Treat that as a failed overclock. Lower `arm_freq`, check the fan and the supply, and run the same workload again. A boot test proves the firmware accepted your file, not that the board can hold the clock under work.

The official documentation publishes no recommended maximum stable `arm_freq` or `over_voltage_delta` for the Pi 5. The defaults are 2400 MHz for `arm_freq` and 1500 MHz for `arm_freq_min`, and the docs do not turn those numbers into a safe overclock target. Your decision rule is the measurement loop: stop when the next step fails twice, fails to boot, or throws throttle flags under your workload, and keep the last clean config.

The `raspi-config` overclock preset in the current docs covers Raspberry Pi 1 and Raspberry Pi 2 only, so there is no menu fallback on a Pi 5. Keep a copy of the working `config.txt` on the card or on your desktop, and write the failed values in a comment beside the working ones. A record like "2600 failed with undervoltage at 4.74 V, 2500 clean at 4.98 V" is actionable six months later; "that overclock did not work" is not.

When you decide you are done, write the final set of numbers down with the cooler, the power supply, and the workload you tested. A Pi 5 overclock result without the cooling and supply context is not reproducible, and the next person to read it will assume the board is unusually gifted. It is not; it is a clock, a voltage, and a fan curve doing exactly what the firmware says.

If you only take one action from this article, take this one: install the Active Cooler, boot at the default 2400 MHz, and read `vcgencmd measure_temp` and `vcgencmd get_throttled` under your real workload. That baseline tells you whether the next `arm_freq` step is an experiment or a waste of an evening.

## Further reading

- [Raspberry Pi documentation: Overclocking options](https://github.com/raspberrypi/documentation/blob/master/documentation/asciidoc/computers/config_txt/overclocking.adoc) - The Pi 5 default table, `over_voltage_delta`, and the warranty-bit wording.

- [Raspberry Pi documentation: Frequency management and thermal control](https://github.com/raspberrypi/documentation/blob/master/documentation/asciidoc/computers/raspberry-pi/frequency-management.adoc) - Active Cooler recommendation, the exact fan curve, and the thermal throttle bands.

- [Raspberry Pi documentation: Graphics utilities](https://github.com/raspberrypi/documentation/blob/master/documentation/asciidoc/computers/os/graphics-utilities.adoc) - `pmic_read_adc`, `measure_temp pmic`, and the `get_throttled` bit table.

- [Raspberry Pi documentation: What is config.txt?](https://github.com/raspberrypi/documentation/blob/master/documentation/asciidoc/computers/config_txt/what_is_config_txt.adoc) - Config file location and syntax, plus how to read active settings.

- [Raspberry Pi documentation: Power supply](https://github.com/raspberrypi/documentation/blob/master/documentation/asciidoc/computers/raspberry-pi/power-supplies.adoc) - The 27 W supply recommendation and USB current limits on Pi 5.
