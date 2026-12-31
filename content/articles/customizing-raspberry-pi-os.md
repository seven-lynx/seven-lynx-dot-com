---
title: "Customizing Raspberry Pi OS"
slug: "customizing-raspberry-pi-os"
summary: "Configure a Pi as early as possible: Imager preconfiguration, raspi-config and Control Centre, boot files, a Trixie desktop restyle, and when to build with pi-gen."
published: "2026-12-22"
updated: "2026-12-22"
featured: "false"
tags: [raspberry-pi, raspberry-pi-os, linux]
reading_time: "15"
table_of_contents: "true"
---

## Overview

Raspberry Pi OS customization has three layers, and the cheapest place to make a change is the earliest one. The first layer is Imager, the desktop tool that writes the card and can preconfigure the system before it ever boots. The second layer is the running system. There, `raspi-config` and the Trixie desktop's Control Centre change settings.

The last layer is the image itself: editing boot files on the FAT partition or building a repeatable card with `pi-gen`. Move down a layer only when the layer above cannot express what you need.

Think of the layers as a ladder you climb down only when needed. If a setting can be chosen in Imager, choosing it there saves a reboot and a keyboard. If it must change after the card has been in use, `raspi-config` and Control Centre are the right tools.

A boot-file edit is for flags those tools do not expose. `pi-gen` is for repeatability across many cards. Write down the layer where each change lives, because a change made in the wrong layer is the one that disappears at the next rebuild. A setting that lives only in your memory is not a setting; it is a rumor with good intentions.

The current release matters here. Raspberry Pi OS is based on Debian Linux and supports over 69,000 Debian packages, according to the official introduction. It follows a staggered Debian release cycle of roughly two years, and the latest version is based on Debian Trixie. Bookworm was the previous release. Three editions ship for the desktop and Lite lines: the standard desktop image, the Full image that adds browsers and extra applications, and Lite with a command line only.

Moving between major Debian versions needs a fresh image. The docs say there is no in-place upgrade, and installing overwrites the card, so back up anything you care about first. That fact shapes the whole approach. A custom image built on Trixie, including one you assemble with `pi-gen`, will need to be rebuilt when the next release arrives.

This article uses the official documentation at master commit 691dd272, dated 2026-12-15, and download listings accessed on 2026-12-22. No Pi was attached, so these examples were not run on Trixie hardware [?]. Treat them as documented examples until you run them on the Pi in front of you.

## Preconfigure in Imager

Raspberry Pi Imager writes the operating system to the card. Once you choose the storage device, a Customisation tab appears if the selected OS supports it. The tab covers the settings that are annoying to type on a fresh system: hostname and locale, the user account, Wi-Fi credentials, SSH access, secure boot signing, and Raspberry Pi Connect. The locale part is the capital city or region, which sets the default locale and keyboard layout.

Preconfiguration only works when the image you pick supports it. The tab shows up after the storage selection, so a card written with an older or special-purpose image may have no customisation options at all. In that case, write the card, boot it, and use the first-boot wizard or `raspi-config` instead. Check for the tab before assuming your settings will be applied. A missing tab is the Imager telling you, politely, that this image has other plans.

The hostname has a small rule set. It may contain only letters and numbers, with hyphens allowed as separators. Raspberry Pi OS broadcasts that name with mDNS, which stands for multicast DNS, so another device on the same network can reach the Pi at `<hostname>.local` without knowing its address. That is useful on a headless Pi, where you have no monitor to read an address from.

The username must be lowercase. It allows letters and numbers, plus the `_` and `-` symbols. That username becomes the account you use for `sudo` and remote login. The desktop image signs in automatically by default, so the password is mostly protecting the terminal and the network services rather than a lock screen.

Imager remembers customization settings and offers them again next time. If you test several cards, that is convenient and slightly dangerous: a reused hostname on the same network can collide with the Pi already running. Clear the saved customisation from the app options when you move to a different project. Otherwise the last robot's setup follows you. A Raspberry Pi named robot-3 that suddenly answers for robot-2 is how a quiet afternoon turns into a networking mystery.

If you skip Imager customization, the first boot runs a configuration wizard. It asks for the country and language, then the time zone. It also asks for the Wi-Fi network and default browser, plus whether to install software updates. The wizard assumes a display. A headless setup bypasses it and boots to the network, which is why Imager preconfiguration exists.

## Change system settings with raspi-config and Control Centre

The official docs list three ways to configure the Pi: the desktop graphical interface, `raspi-config`, and direct edits from the command line. All three end up modifying `/boot/firmware/config.txt` and the other configuration files. The graphical interface is the friendliest. The terminal tool is the one you need on a headless or Lite system because there is no display to click.

Open the text tool with:

```bash
sudo raspi-config
```

`raspi-config` is a TUI, a text user interface drawn in the terminal. You move with the arrow keys and select with Enter or Return. Typing a letter jumps to the item that starts with that letter, and `<Finish>` exits. That keyboard model is old and reliable, and it works over SSH when the network is already up. It is the rare interface that has not been redesigned into a puzzle.

On the Trixie desktop, the graphical settings live in an application called Control Centre. Open it from the Raspberry Pi icon in the top-left corner of the taskbar, then Preferences, then Control Centre. Bookworm's desktop used a different application called Raspberry Pi Configuration, so instructions written for Bookworm may name the wrong window. The renaming is one of the easier ways to tell which release you are reading about.

Use `raspi-config` for system-level switches and Control Centre for desktop appearance. The Interfaces and Boot Options areas in `raspi-config` cover the things Linux must know at boot, such as the serial port hardware and the desktop style. Control Centre covers the Taskbar and Dock tabs, plus Theme and Widgets. When a setting exists in both places, pick one and leave the other alone so a later change does not undo your work.

The text tool and Control Centre are different doors into the same room. Both write the underlying files, which explains why a change made in `raspi-config` can show up in a boot file and why a manual edit can be overwritten by the next tool run. Before changing something documented in both places, decide which interface will own it. This article uses `raspi-config` for boot-time switches and leaves the desktop settings to Control Centre.

The desktop setting path is worth writing down because the old Bookworm path is still all over the web. On Trixie, open the Raspberry Pi menu, then choose Preferences to reach Control Centre. Everything else in this section follows the current documentation and assumes that menu.

## Edit config.txt and cmdline.txt at the boot partition

A Raspberry Pi has no BIOS. The firmware reads a file called `config.txt` instead, and the GPU reads that file before the Arm CPU and Linux initialize. Raspberry Pi OS looks for `config.txt` on the boot partition, which lives at `/boot/firmware/` in the running system. That path is different from older tutorials that mention `/boot/config.txt`, so check the directory before editing. Old tutorials are not wrong about everything; they are just wrong about where the file lives now and stubbornly confident about it.

Changes to `config.txt` only take effect after a reboot. You can inspect some active settings with:

```bash
vcgencmd get_config int
vcgencmd get_config str
vcgencmd get_config <setting>
```

The value is not always retrievable, which is one reason to keep the file readable. The format is a single `property=value` statement on each line, where the value is an integer or a string. A line beginning with `#` is a comment. There is a 98-character line length limit, so long comments wrap or get cut by the parser. The parser is not being cruel; it simply stops reading after 98 characters and gets on with booting.

The official examples include:

```ini
dtparam=audio=on
camera_auto_detect=1
display_auto_detect=1
dtoverlay=vc4-kms-v3d
```

A device tree parameter or overlay is a way to tell the kernel about hardware that is attached or enabled, and these lines are the normal shape of that instruction. The `gpio` directive is another example. `gpio=12=op,dh` sets GPIO12 to output and drives it high at boot, while `gpio=0-27=a2` selects alternate function 2 on a range of pins for DPI24. GPIO means general-purpose input/output. These `gpio` settings apply in order and respect conditional filters, so a rule later in the file can override an earlier one.

I would copy the original file before the first edit, so a bad line cannot take away the known-good version. Then change one property at a time and reboot. When the Pi fails to boot, the last line you added is the first suspect. It is almost always the last line you added, which is why the copy is worth thirty seconds.

The boot order also explains why a broken line is easy to recover from another computer, provided you have another computer and a card reader handy. On a Pi that will not boot, mount the card on another machine and open `/boot/firmware/config.txt` in a plain text editor. Remove the last line you added and try again. That is faster than guessing at a kernel message, and it is why one change per reboot is the rule I follow.

The kernel command line lives in `/boot/firmware/cmdline.txt`. Every parameter in that file must stay on one line. The docs warn that the kernel ignores anything after the first line, so wrapping the file in an editor breaks it silently. Standard entries include `console`, `root`, `rootfstype`, and `quiet`. Additional entries include `splash` and `plymouth.ignore-serial-consoles`, which relate to the graphical boot splash.

You can view the live kernel line with:

```bash
cat /proc/cmdline
```

The live line may differ from the file because the firmware edits it before launching the kernel. That is expected. Compare the file with `cat /proc/cmdline` when a parameter appears to be ignored, and remember that the file must remain a single line. An editor that soft-wraps the display is fine; an editor that inserts a newline is not.

## Turn interfaces on the command line

SSH, or Secure Shell, gives you a remote login session. It can be enabled from the desktop, from `raspi-config`, or in Imager before first boot. For a manual flag on the boot partition, the documented method is:

```bash
touch /boot/firmware/ssh
sudo reboot
```

The file's presence tells the boot sequence to enable the server. That trick is useful when a card is in another machine or when you cannot reach the desktop. Delete the file or disable SSH through the normal configuration path when you want the service off again.

For a headless Pi, enabling SSH in Imager before the first boot is usually the difference between a working setup and a card you have to pull and rewrite. The boot-partition `ssh` file is the recovery path when you forgot that step. It needs a working network first, so the Wi-Fi or Ethernet configuration has to be in place already.

Change the default password before exposing the Pi to a shared network, even when the desktop auto-login makes the password feel optional. A default password on a shared network is an invitation with a hostname.

I2C, SPI, and UART are the common hardware communication buses. I2C is a two-wire bus for chips and sensors, SPI is a faster four-wire bus for displays and analog-to-digital converters, and UART is a serial port. The official interfaces page says enabling I2C turns on the interface and loads the I2C kernel module at boot. The same page covers SPI and one-wire. It also covers VNC and Raspberry Pi Connect, plus the serial port.

Those options sit in `raspi-config` or Control Centre's Interfaces tab.

For most hardware projects, enable the serial port hardware and disable the serial console. The console uses the same pins for a login prompt, and a console message on the wire corrupts a device that expects to talk to the Pi instead. Raspberry Pi Connect needs no manual network configuration once enabled; it provides remote desktop and terminal access through the vendor service.

Bluetooth can be turned off with a device tree parameter and the services that use it. The docs show:

```bash
# Add this line to config.txt
dtparam=krnbt=off
```

and then:

```bash
sudo systemctl disable hciuart
```

The parameter stops the kernel's Bluetooth support from loading, and disabling `hciuart` stops the user-space helper. A reboot makes the change clean. Two small changes for one silent radio is a fair trade.

[?] The exact non-interactive commands for every interface were not quoted in the source pack. I have seen scripts that use `raspi-config nonint do_i2c 0` and similar subcommands, but verify the syntax against the `raspi-config` version on your card before putting it in an unattended setup. The interactive path through the menu is the documented one here.

## Restyle the Trixie desktop

Trixie changed the desktop settings window. The controls now live in Control Centre, and the appearance options are grouped into tabs. Open Control Centre from the Raspberry Pi menu by choosing Preferences. The Defaults tab in that window holds the style choice.

Trixie offers three desktop styles. Taskbar is the default. Taskbar/Dock combines the top bar with a dock, and Dock uses the dock arrangement. These are layout presets rather than themes, so pick the shape you want before you spend time matching colors. Choosing a theme before a layout is decorating a room before you know where the walls are.

The Desktop tab controls the desktop itself. It includes Active Desktop, Layout, Picture, Colour, Text Colour, Desktop Folder, Show Home Folder, Show Wastebasket, and Show Mounted Disks. The Theme tab controls the Font, Highlight Colour, Highlight Text Colour, Mouse Cursor, and Light/Dark Theme. Change the theme before the wallpaper. The wallpaper is the least important setting and the easiest one to waste an afternoon on.

The Desktop tab is also where the desktop icons are tamed. Turning off Show Mounted Disks keeps removable drives from cluttering the screen, while Show Wastebasket and Show Home Folder control those two icons. Active Desktop controls whether the desktop surface is active at all. These options apply immediately.

The Taskbar and Dock tabs share a similar set of controls. Size sets the bar's thickness, and Position chooses Top or Bottom. Colour and Text Colour set the palette, while Autohide hides the bar until you hover over it. Exclusive prevents maximized windows from covering the bar or dock, which is helpful when a window wants all your pixels. Autohide returns the space to the window without hiding the controls entirely.

The Widgets tab adds widgets to the Taskbar or Dock. You can reorder them, remove them, and configure each widget that offers its own settings. Some widgets have no configuration options. Keep the widget set small on a Pi that also runs a camera or a robot service, because every visible widget is a small process or a small bit of rendering work. A desktop full of widgets on a robot Pi is a beautiful way to lose frames.

The restyle is the easiest layer to change again. Nothing in the desktop style needs a custom image, and none of it should be baked into a `pi-gen` stage unless every card in the fleet must look identical. That is a rule worth applying to the whole article: change appearance on the device and keep image-level changes for things that must be true before first boot.

## Automate, update, and image the result

A systemd service starts a script at boot. systemd is the init system and service manager on Raspberry Pi OS. Create a unit file, point it at the script, enable it, and read the status. The unit below is illustrative rather than a vendor-shipped file [?].

```ini
# /etc/systemd/system/robot-check.service
[Unit]
Description=My robot startup check
After=network-online.target

[Service]
Type=simple
ExecStart=/usr/bin/python3 /home/pi/robot/check.py
Restart=on-failure

[Install]
WantedBy=multi-user.target
```

Then reload the manager, enable the unit at boot, start it now, and check it:

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now robot-check.service
systemctl status robot-check.service
```

[?] The exact `systemctl enable --now` and `status` syntax was not verified against a local man page while this was written. Check it on the card before scripting it. `WatchdogSec=` is worth knowing as well. systemd expects a service to send `WATCHDOG=1` regularly, and a missed interval fails the unit and sends SIGABRT. That is a useful safety net for a long-running robot check, though it is a restart mechanism rather than a safe stop.

Keep the unit under `/etc/systemd/system/`, which is where local administrator units live. A project update can then replace the robot code without touching the boot service file. Reload systemd after editing the unit, and read `systemctl status` after starting it. If the service fails, the status output is the first place to look. The status output is not decoration; it is the first witness statement, and it is usually more honest than your memory of what you typed.

Updates go through APT, the Debian package manager. The official guidance is to run these regularly:

```bash
sudo apt update
sudo apt full-upgrade
```

This path updates software, the kernel, and stable firmware. Check free space first with `df -h`, and clean downloaded package files if the card is nearly full. The updater needs room before it can remove old packages. A full card is a small drama that turns into a large one at the worst possible moment.

`rpi-update` is a different tool. It installs experimental or pre-release kernel and firmware, and on the Pi 4 and Pi 5 it also updates the EEPROM, the small flash chip that stores the bootloader. The docs reserve it for developers and testers, or for a situation where a Raspberry Pi engineer asks for it. Keep it out of a normal customization script.

When one card becomes many, `pi-gen` is the official image builder. Its README says it creates Raspberry Pi OS images and custom images based on Raspberry Pi OS. Build it on a Debian-based machine or in Docker, install the packages listed in `depends`, and keep the clone path free of spaces. The 32-bit images build from the `master` branch, while the 64-bit images build from `arm64`.

The build is driven by a configuration file named `config`, and the `build.sh` script sources that file at startup. Key variables include `IMG_NAME` and `RELEASE`, which defaults to `trixie`, along with `BASE_DIR`, `WORK_DIR`, `DEPLOY_DIR`, `DEPLOY_COMPRESSION`, and `STAGE_LIST`. The compression options are `none`, `zip`, `gz`, or `xz`.

Setting `STAGE_LIST` replaces the numeric stage order with the list you give, for example `"stage0 stage1 mystage stage2"`. A stage directory containing a `SKIP` file is bypassed. A stage containing an `EXPORT_IMAGE` file adds its image to the set of generated images.

`STAGE_LIST` is the main lever for reusing the official build. A custom stage can sit between the base stages and the final export, or replace a numbered stage you do not want. The `SKIP` and `EXPORT_IMAGE` marker files are how a stage tells the build to leave it out or to treat it as an output image. Keep custom stages small and named for what they add.

`WORK_DIR` holds a complete copy of the target system for each stage, which adds up to tens of gigabytes, and it must sit on a proper Linux filesystem rather than NTFS. A typical build runs with:

```bash
./build.sh -c myconfig
```

The config file can also be passed on the command line, and `build-docker.sh` is the Docker path. Recent tags on 2026-12-22 confirm active builds for `raspios-trixie-arm64`, `raspios-trixie-armhf`, and `raspios-bookworm-armhf`. The latest daily Lite arm64 download directory on that day was `raspios_lite_arm64-2026-12-22`.

Use `pi-gen` for a fleet or a classroom, where every card must ship with the same packages and a stage you can audit. Do not start there for one Pi. Build one card with Imager, configure it with `raspi-config` and Control Centre, and write down the changes that actually mattered. Only those notes belong in a custom stage. Building an image pipeline before you have configured one card is like printing a thousand menus before you know what the kitchen can cook.

## Further reading

- [Imager OS customisation](https://github.com/raspberrypi/documentation/blob/master/documentation/asciidoc/computers/imager/os-customisation.adoc) - The complete Imager customisation flow, which covers most first-time headless questions.

- [What is config.txt](https://github.com/raspberrypi/documentation/blob/master/documentation/asciidoc/computers/config_txt/what_is_config_txt.adoc) - Explains the GPU-read config file, the 98-character rule, and the `vcgencmd` checks.

- [Desktop appearance](https://github.com/raspberrypi/documentation/blob/master/documentation/asciidoc/computers/configuration/appearance.adoc) - The current Trixie desktop tabs and the three desktop styles.

- [pi-gen README](https://github.com/RPi-Distro/pi-gen/blob/master/README.md) - How the official images are built, with stage skipping and custom package hooks for repeatable cards.

- [systemd.service](https://www.freedesktop.org/software/systemd/man/latest/systemd.service.html) - Reference for service units, restart policy, and watchdog pings.
