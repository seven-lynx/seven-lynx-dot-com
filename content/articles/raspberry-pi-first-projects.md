---
title: "Raspberry Pi setup and first projects"
slug: "raspberry-pi-first-projects"
summary: "Flash Raspberry Pi OS, log in headless, and build LED, button, and camera projects with the current command-line stack."
published: "2026-12-22"
updated: "2026-12-22"
featured: "false"
tags: [raspberry-pi, python, hardware]
reading_time: "16"
table_of_contents: "true"
---

## Overview

Most first-Raspberry-Pi failures happen before the first Python line. The board is fine; the card holds the wrong edition, the power supply browns out under load, or the headless setup has no Wi-Fi and no SSH, so there is no way in. I would spend the setup time on the three choices that decide the rest of the evening: the OS edition, the power supply, and Raspberry Pi Imager's preconfiguration.

Then keep the first projects small and testable. A first Pi that fails at 10 p.m. is not a learning experience; it is a hostage situation with a blinking LED and a ransom note written in MicroPython.

A Raspberry Pi is a single-board computer (SBC), a complete computer on one board. Raspberry Pi OS is the official operating system for Raspberry Pi computers and is free (S1).

The current Raspberry Pi OS is based on Debian Trixie; the previous version was based on Debian Bookworm, and the distribution supports over 69,000 Debian packages (S1). That is a monstrous number of packages for a board the size of a coaster, and the number is the point: this is a full Debian system, not a toy with a shell.

The documentation source tree used here is master commit 691dd272 dated 2026-12-15, and the daily image directory read on 2026-12-22 was `raspios_lite_arm64-2026-12-22` (S1, S11). The operating-systems page and Raspberry Pi website returned Cloudflare 403 to automated fetch, so the OS claims come from the documentation repository and downloads listing (S1, S11).

By the end you should be able to write a card, configure hostname and Wi-Fi and SSH before first boot, log in headless, update the OS, blink an LED on GPIO17, read a button on GPIO2, and capture a camera still with `rpicam-still`. You need a Raspberry Pi, a microSD card, a power supply and another computer to run Imager; a monitor and keyboard are optional for a headless setup.

This guide does not cover Linux administration in depth, overclocking, cluster builds, electronics theory, Pi Pico or AI kits. No Pi hardware or camera was attached on 2026-12-22, so none of the commands or snippets here were executed on a Pi; treat them as documented steps to re-run during the fact gate [?].

Each project in the second half adds one new idea. The LED teaches output and current limiting; the button teaches input and callbacks; the camera still teaches the current libcamera stack and why system Python stays untouched. None of them needs extra software beyond what the card provides, and each ends with a command or a script you can run again.

The order matters less than finishing one project before starting the next. Each step leaves a working state you can return to, which is worth more than a pile of half-wired parts. Half-wired parts sit around judging you, and some of them have a 5-volt wire.

## Gather the parts and pick the edition

A working setup needs boot media with an OS image, peripherals for desktop use or another computer plus a network for headless use, and a power supply (S2). MicroSD is the most common boot media. "Some newer Raspberry Pi models can boot from other media, such as USB Mass Storage, network boot (PXE), and NVMe storage through PCIe" (S2). A first Pi does not need the exotic storage menu; microSD has enough problems of its own.

For a first Pi, microSD is the path with the fewest surprises. Plan on a monitor and keyboard and mouse for a desktop setup, or another computer with SSH and a shared network for a headless one. Pick one of those two paths before you buy anything, because they need different accessories and they fail in different rooms.

Storage requirements depend on the edition. The docs recommend 32 GB or more for Raspberry Pi OS and Raspberry Pi OS Full, and 8 GB or more for Lite (S2). HDMI cables are model-specific: Pi 4B, 400, 5, 500 and 500+ use micro-HDMI to HDMI, while Zero and Zero 2 use mini-HDMI (S2). Buying the wrong HDMI cable is a rite of passage with a receipt.

Pi 4 and later support up to 4K on both HDMI outputs, with different refresh rates by model (S2). Zero models need a powered USB hub for a keyboard and mouse because they do not supply enough power for both (S2). The Zero will happily accept your keyboard and then blame you when the mouse stops responding.

Power is where cheap setups fail. For a Pi 4B the recommended power supply is 3.0 A. Typical idle draw is 0.6 A; H.264 playback averages 0.78 A with a 0.85 A max; a stress load averages 1.2 A with a 1.25 A max (S12). Idle is a polite fiction, and the stress row is the one your workload will find.

A camera module adds 250 mA, a case fan adds 60 mA at 5 V, and the low-voltage warning triggers below 4.63 V (S12). A is amperes and V is volts: the 3.0 A figure is the supply's current capacity.

Buy the official supply or a reputable 5 V 3 A USB-C unit for a Pi 4, and do not rely on a phone charger in a warm enclosure [I]. A phone charger in a warm enclosure is a small heater with a USB port and a marketing team.

Three editions cover most readers. The default Raspberry Pi OS is the desktop with basic software such as VLC and Thonny; Raspberry Pi OS Full adds Chromium and Firefox, plus LibreOffice and KiCad and Scratch; Lite has no desktop and targets headless servers, embedded systems and older models (S1). Pick Lite for a robot that lives in a box, and pick the desktop when you want a screen and a browser without an archaeology project.

64-bit is recommended for Pi 3, 4 and 5; 32-bit is the choice for the original Pi, Pi 2 and Pi Zero (S1). A 64-bit image can run 32-bit software and address more RAM (S1). I would pick the 64-bit current release for a Pi 4 or 5, and Lite when the Pi will live without a monitor.

Do not try to upgrade a major version in place. The docs say that if you run a previous Raspberry Pi OS version and want the latest major version, "don't perform an in-place update"; back up first and install a new image, because installing overwrites the SD card (S1). A fresh card is faster than repairing a half-upgraded system, and the warning is unambiguous. The docs are not being dramatic; they are trying to save you from a card with two operating systems and one bad attitude.

## Write the card with Raspberry Pi Imager

Raspberry Pi OS is installed with Raspberry Pi Imager, available for Windows and macOS and Linux (S1). A disk image can also be downloaded from the operating-systems page and written to an SD card, but Imager does the bookkeeping and the customisation step.

A disk image is a single file containing the complete card contents, including the boot partition and the Linux filesystem; the Imager writes it byte for byte. Back up files before Imager overwrites the card (S1). Byte for byte is the important phrase, because the card does not get a vote and neither does the photo of your cat that was on it.

The steps are simple: choose the device, choose the OS, choose the storage. If the chosen OS supports customisation, the **Customisation** tab opens after you select storage (S3). Fill it in before writing, because "This is essential for a headless setup, because your Raspberry Pi needs network and remote access settings before you can connect to it" (S3).

Headless means running without a monitor and without a keyboard or mouse; the Pi boots to the network and you reach it from another computer. If the tab is missing, choose a current Raspberry Pi OS image (S3). A missing Customisation tab is the Imager equivalent of a locked door with a note saying the key is optional and also unavailable.

The fields are hostname, localisation (capital city, time zone and keyboard), username and password, Wi-Fi, SSH, secure boot signing and Raspberry Pi Connect (S3). Hostnames use letters and numbers and hyphens only. Raspberry Pi OS broadcasts the hostname via mDNS, so other devices can reach it as `<hostname>.local` (S3). mDNS is multicast DNS, a way for devices on the same local network to find each other by name without a DNS server.

The username must be lowercase and may contain letters and numbers and `_` and hyphens only; the password is used for `sudo` and remote login (S3). Keep the username short; you will type it at every SSH login. A long username is a small tax you pay every time you want to do anything.

SSH offers password authentication or public key authentication, and Imager can import a GitHub user's public keys (S3). SSH is Secure Shell, the encrypted remote login protocol; public key authentication proves your identity with a key pair instead of a password. If you skip customisation on a desktop setup, the first boot opens a configuration wizard that asks for country, language, time zone, user, Wi-Fi, default browser and software updates (S4).

A headless setup bypasses the wizard, which is exactly why the Imager fields matter. Secure boot signing and Raspberry Pi Connect are also on the tab; this guide leaves both at their defaults. The wizard and the Imager tab ask for the same values; preconfiguring in Imager is what makes a headless first boot possible, and the wizard is the fallback for a desktop image written without customisation (S4).

Write the card, wait for the verification step to finish, then eject safely. I have not run Imager on this machine in this session; the field list and warnings come from the documentation at commit 691dd272 (S3) [?]. If you plan to use the Pi over Wi-Fi only, double-check the SSID (the Wi-Fi network name) and password before you click write; correcting them later means pulling the card. One wrong character in the SSID turns a headless Pi into a small warm brick with a green light.

## First boot, login, and update

For a headless setup with SSH enabled, the docs say to "connect remotely to your headless Raspberry Pi by typing `ssh username@hostname.local`" (S4). The username is the one set in Imager, and the hostname ends in `.local` because of mDNS. If the name does not resolve, check that the computer is on the same network, then check the spelling of the hostname in Imager. SSH must be enabled in Imager before first boot; without it, a headless Pi has no remote way in (S3).

```bash
ssh username@hostname.local
```

A desktop setup with a monitor shows the first-boot wizard instead. Once you are in, update the OS plus kernel and firmware with `sudo apt update` and then `sudo apt full-upgrade` (S10). `apt` is the Debian package manager; the docs give those two commands to update current software plus kernel and firmware. `sudo` runs a command with administrator rights and asks for your user password; that is why the Imager password matters (S4).

On Trixie images the app is Control Centre; on Bookworm it was Raspberry Pi Configuration (S4). If a tutorial tells you to open Raspberry Pi Configuration on a fresh card, check which release the tutorial was written on before you hunt through a menu that changed its name.

Avoid `rpi-update` unless a Raspberry Pi engineer tells you to use it. The docs say "rpi-update is only appropriate for developers and testers, or when you're specifically instructed by Raspberry Pi engineers to use it"; normal firmware updates arrive through the `raspi-firmware` package (S10). Run the update before adding packages.

If SSH refuses the first connection, wait a minute for the first boot to finish, then check the hostname and network again. A refusal from a Pi that is still booting is not a security incident; it is a board that has not finished waking up.

```bash
sudo apt update
sudo apt full-upgrade
```

Shutdown and reboot commands from the docs are `sudo poweroff` and `sudo reboot`; in console mode, `logout` leaves the session (S4). Run `sudo poweroff` and wait for shutdown to complete before you unplug the power cable. A safe shutdown costs little and avoids the nuisance of re-imaging a card that was interrupted mid-write.

If the Pi does not boot within five minutes, check the status LED and the LED warning flash codes, then re-image the card if needed (S4). The exact flash-code meanings were not part of the pages read here, so look them up in the configuration docs before replacing hardware [?]. A blank screen with no network is a setup problem to diagnose before you touch Python.

## Project 1: blink an LED

The 40-pin GPIO header is the row of pins along one edge of the board. "All current classic single-board computers (SBCs), Zero models, and keyboard computers include a 40-pin general-purpose input/output (GPIO) header", two rows of 20 pins at 2.54 mm pitch (S7). GPIO means general-purpose input/output: pins you can configure as inputs or outputs under software control.

The header has four power pins (two 3V3 and two 5V), eight ground pins, 26 GPIO pins from GP2 to GP27, and two ID EEPROM pins (GP0 and GP1) reserved for HATs (S7). A HAT is an add-on board that plugs onto the header; leave the ID pins alone for this project. The header is not a toy box; it is a power strip with opinions.

The voltage rule is the one that destroys boards. "Raspberry Pi GPIO pins operate at 3.3 V and aren't 5 V tolerant. Only the 5 V power pins are designed to supply 5 V power. Never apply 5 V directly..." (S7). A 5-volt signal into a 3.3-volt pin is how you turn a $5 LED project into a $60 lesson.

GPIO pins support inputs and outputs, and alternate functions such as SPI and I2C and UART and PWM and PCM (S7). Internal pull-up or pull-down resistors establish a defined input state when nothing external drives the pin (S7). A pull-up holds the input high by default; a pull-down holds it low. PWM is pulse-width modulation, a fast switching technique used for dimming and motor control, and the docs list it among the alternate functions (S7).

Wire an LED to GPIO17 through a current-limiting resistor. The LED's cathode (short leg, flat side) goes to ground; the anode (longer leg) goes through the resistor to the GPIO pin, and the resistor can sit on either side of the LED (S13). Wire with the Pi unplugged, and check the polarity before power returns.

gpiozero uses Broadcom (BCM) numbering by default, so the pin in code is 17, not the physical header position (S13). BCM numbers follow the chip, not the header order. Counting header pins and typing that number into the code is how a beginner gets a confident LED that never lights.

The resistor limits the current through the LED; without it the pin would drive as much as it can. The pack suggests 220 to 330 ohm as a typical series resistor for a 3.3 V LED and notes that the exact value is a design choice; check your LED datasheet before soldering [?].

```python
from gpiozero import LED
from time import sleep

led = LED(17)

while True:
    led.on()
    sleep(1)
    led.off()
    sleep(1)
```

`gpiozero` is the Python library that wraps the GPIO pins as component objects; `LED(17)` binds the object to GPIO17. The `while True` loop runs forever, turning the LED on for a second and off for a second. LED methods include `on()`, `off()`, `toggle()` and `blink()` (S6). A blinking LED is barely a computer, yet it is the cheapest proof that you control the pin and the pin controls the world.

Run the snippet in an IDE such as Thonny or with `python3`; an IDE is an integrated development environment, and Thonny ships with the default desktop edition (S1). The docs say the LED blinks on and off repeatedly (S6). The `sleep` call from the `time` module pauses the loop for one second between changes. Stop it with `ctrl-C` in the terminal.

If nothing blinks, check the LED polarity first, then the pin number, then whether the script is running on the Pi. The official example assumes the LED is wired to GPIO17 (S6). The gpiozero docs list version 2.0.1.post3 on PyPI, uploaded 2026-07-27, as the package version at the time of writing (S14).

## Project 2: read a button

A push button is a simple input. Wire one side to a ground pin and the other to any GPIO pin (S13). Or wire one side to 3V3 and set `pull_up=False` in code (S13).

The ground wiring uses the internal pull-up and is the version the gpiozero docs show first. I would start there because a miswired button on a 3.3 V pin is harmless, while a 5 V mix-up is not. Harmless is a feature you learn to appreciate after the first smoke.

A button is a switch that connects its two sides while pressed. Release it and the pin returns high. That high might be supplied by the internal pull-up or by the external wiring, and the code needs to know which one you chose.

Setting `pull_up=False` tells the library the external wiring already holds the pin in a known state, so it leaves the internal pull-up off (S13).

The official example uses `Button(2)` on GPIO2, checks `button.is_pressed` in a loop, and prints `Pressed` or `Released` (S6). A polling loop asks the pin repeatedly and acts on the current value. Here is the polling version:

```python
from gpiozero import Button
from time import sleep

button = Button(2)

while True:
    if button.is_pressed:
        print('Pressed')
    else:
        print('Released')
    sleep(0.1)
```

Callbacks invert the flow: instead of asking the pin, you hand gpiozero a function to call when the state changes. Button objects provide properties `is_pressed` and `is_held`, callbacks `when_pressed`, `when_released` and `when_held`, and methods `wait_for_press()` and `wait_for_release()` (S6). The wait methods block until the press or release happens, which is another way to avoid a polling loop. The official combination example assigns `button.when_pressed = led.on` and `button.when_released = led.off` (S6). That is event-driven input; the main loop can do something else while the library watches the pin.

```python
from gpiozero import Button, LED

button = Button(2)
led = LED(17)

button.when_pressed = led.on
button.when_released = led.off
```

Show polling first because callbacks hide the blocking behavior of the sleep loop. With polling you can see exactly when the read happens and how long the program pauses. With callbacks you must keep the program alive long enough for events to fire, and a script that exits after assigning callbacks does nothing.

The pack does not quote a full callback example beyond those assignments, so test both on the Pi and keep the version you can explain [?]. The button does not care which style you choose; the difference shows up at 2 a.m. when the behavior is not what you expected.

## Project 3: a camera still, and keeping the setup usable

The current camera stack is `rpicam-apps` and Picamera2. The legacy tools (`raspivid`, `raspistill` and the original Picamera library) are deprecated and unsupported on current Raspberry Pi OS (S8, S9). If a tutorial tells you to run `raspistill`, it is describing the old stack. The replacement command for a still is `rpicam-still --output test.jpg` (S8). Copying an old camera tutorial onto a new Pi is how you end up debugging a command that retired before your board was born.

```bash
rpicam-still --output test.jpg
```

The page also documents `--encoding png` for PNG output and `--raw` for a DNG raw file (S8). DNG is a raw image format; the plain `--output test.jpg` path is enough for a first test. For a first photo, point the camera at something evenly lit and run the command from your home directory; the file appears as `test.jpg` in the current folder. If an older tutorial uses `raspistill` or `picamera`, look for the `rpicam` or Picamera2 equivalent; the old stack is deprecated (S8, S9).

Picamera2 is the Python library for Raspberry Pi cameras, built on `libcamera` and replacing Picamera (S9). Install it with `sudo apt install -y python3-picamera2` (S9). Picamera2 depends on `libcamera`; update both together with `sudo apt update` and `sudo apt full-upgrade`, not the Python package alone (S9).

Camera enablement lives in two places. Current Imager supports camera settings, and on the Pi you can use `sudo raspi-config` (S8). If the camera does not open, enable Camera in `raspi-config` and check the ribbon cable (S8). The ribbon cable is the flat multi-wire connector between the camera board and the Pi; reseat both ends if the camera is not detected (S8). The exact current menu path for the Camera entry was not quoted in the pack, so confirm the labels on your Pi before following click-by-click instructions [?].

```bash
sudo apt install -y python3-picamera2
```

Python 3 is pre-installed on Raspberry Pi OS, and you should not interfere with the system Python installation (S5). Since Bookworm, a system-wide `pip install` fails with `error: externally-managed-environment` (S5). That error means the operating system owns the Python environment and its packages.

Create a virtual environment with `python -m venv env` and activate it with `source env/bin/activate` (S5). A virtual environment is a private folder of packages that only your project uses, so a `pip install` there cannot break the OS tools. The system Python is load-bearing furniture; stop drilling holes in it.

`pip` is Python's package installer; inside an activated environment it installs into `env` rather than into the system directories (S5).

```bash
python -m venv env
source env/bin/activate
```

Keep the setup usable with three habits: update with `apt`; shut down with `sudo poweroff`; put extra Python packages in a virtual environment. A virtual environment is per terminal session: open a new shell and activate it again (S5).

When you want to go further, the same board supports camera video through the rpicam tools; a script that runs at boot as a service; sensor projects that reuse the GPIO skills from the LED and button. The pack did not include a service-at-boot walkthrough or a video command, so those are the next things to look up, not commands to guess [?].

## Further reading

These five pages back the sections above and are worth opening before you buy anything else for the Pi. The last two are API references; open them when a project grows past one LED or one still.

- [Raspberry Pi OS introduction](https://github.com/raspberrypi/documentation/blob/master/documentation/asciidoc/computers/os/rpi-os-introduction.adoc) - the edition and architecture guide, plus the warning against in-place major upgrades.

- [Customise your operating system](https://github.com/raspberrypi/documentation/blob/master/documentation/asciidoc/computers/imager/os-customisation.adoc) - explains every Imager customisation tab, which is the difference between a headless Pi that works and one that does not.

- [Use GPIO from Python](https://github.com/raspberrypi/documentation/blob/master/documentation/asciidoc/computers/os/using-gpio.adoc) - three runnable LED and button examples that fit a first evening.

- [gpiozero Output Devices API](https://gpiozero.readthedocs.io/en/latest/api_output.html) - the component API for LEDs and motors and servos and PWM when the reader wants to go past blinking.

- [rpicam-still](https://github.com/raspberrypi/documentation/blob/master/documentation/asciidoc/accessories/camera/rpicam-still.adoc) - the current camera CLI options and a working still capture command.

Write the card in Imager with Wi-Fi and SSH filled in, boot the Pi, run `sudo apt update` and `sudo apt full-upgrade`, then wire the LED and run the blink script.
