---
title: "XREAL One Pro, AR glasses, and custom software"
slug: "xreal-one-pro-ar-guide"
summary: "What the XREAL One Pro and its siblings actually are, how they connect to phones and computers, and which software path fits the app you want to run or write."
published: "2026-12-22"
updated: "2026-12-22"
featured: "false"
tags: [ar, xreal, hardware, unity]
reading_time: "15"
table_of_contents: "true"
---

## Overview

The XREAL One Pro is a pair of AR glasses, which is to say a display you wear on your face while you can still see the room around you. AR stands for augmented reality: the glasses put a picture in front of your eyes instead of replacing the room, which is the difference between a television and a paper bag. The One Pro does not run your apps by itself. It shows an image that something else, usually a phone or a computer, sends it over a cable.

Inside the glasses is the X1 chip, which XREAL describes as the chip behind its spatial display features. The One Pro accepts video through USB-C DisplayPort, a video output standard carried on the same connector your phone uses to charge. That sets the tone for everything else here. XREAL sells a family of these displays, and the software story splits into three paths with very different requirements.

Path A treats the glasses as a plain monitor. Path B builds a Unity app with the XREAL SDK and runs it on a Beam Pro or a supported Samsung phone. Path C is the AURA, a standalone Android XR device with its own compute puck. Most readers should start with Path A, because it needs no code at all. Readers who want custom software need Path B or the AURA developer route, and those two have separate limits.

I checked the official product pages, the SDK compatibility table, and the Unity setup guide on 2026-12-22. No XREAL hardware, Android phone, or Unity install is present on this machine, so nothing below was tested on a device. Where a fact is not published, I mark the gap `[?]`. The glasses are very good at being a screen. They are not a general-purpose computer, and no length of cable changes that, a fact I confirmed with my hopes.

## What the glasses actually do

The One Pro's hardware list is specific. XREAL rates it at a 57-degree field of view, which is the angle of the picture you see, with a 3 ms motion-to-photon latency. That second figure is how long it takes for a head movement to appear as an updated image, and 3 ms is fast enough that your brain stops filing complaints. The display is a 0.55-inch Sony Micro-OLED panel running at 120 Hz. It refreshes 120 times each second, which is a postage stamp with a work ethic.

XREAL also lists delta E below 3, a color-accuracy figure where lower is closer to the target color, and Sound by Bose for audio. Wearability gets two numbers as well. The One Pro comes in two IPD sizes, where IPD is the distance between your pupils: one covers 57 to 66 mm, the other 66 to 75 mm.

The compatibility footnote on the product page is the one to remember: "The device must have a USB-C DP port and support DP output." The page lists iPhone, Android, PC, Mac, iPad, Switch, Switch 2, ROG Ally, PS5, and drones as sources. If your device cannot output DisplayPort over USB-C, the glasses have nothing to show. They are a billboard with a cable, and the billboard does not negotiate.

Tracking is where buyers get surprised. The One Pro page lists "0 DoF Follow" and "Native 3 DoF Anchor." Degrees of freedom, or DoF, is a count of how many ways the glasses track your head. Three degrees track rotation only, so the picture stays fixed relative to your head. Six degrees add position, so the picture can stay fixed in the room while you move.

On the One Series, 6DoF anchoring comes from the XREAL Eye, a 12 MP camera module that XREAL sells separately. The Eye page says "6 DoF Spatial Anchoring - Exclusive only to XREAL One Series" and that any device with DP output works with the glasses instantly, with no extra hardware or apps. That last claim applies to plain display use.

The 6DoF feature still runs through the app stack and firmware described later, which is like a car advertising a cup holder and a rocket; the cup holder is the part that works without extra hardware.

The rest of the family fills different niches. The XREAL 1 Pro+ advertises 60 fps glasses-side 2D-to-3D conversion with no extra software or accessories, plus 1200 nits peak brightness, a 57-degree field of view, the X1 chip, and 3 ms motion-to-photon latency. It gets 6DoF spatial anchoring and gesture interaction only with the XREAL Eye, which is sold separately.

The XREAL 1S lists a virtual screen up to 500 inches, 1200P resolution, 700 nits peak brightness, 120 Hz, 108% sRGB, delta E below 3, and Sound by Bose. sRGB is a standard color space, so 108% sRGB describes how much of it the display covers. Its display modes are called Anchor and Follow, plus an Ultra-wide option. A nit is a unit of brightness, and peak brightness numbers are the most light the panel can produce in the listed conditions.

The AURA is a different class of object. XREAL calls it a spatial computing platform powered by Android XR, with a split-compute design that puts the computer in a puck rather than on your face. It lists a 70-degree field of view and a Sony Micro-OLED panel at 1920 x 1200 per eye. Other numbers are up to 1050 nits, up to 120 Hz, 95 g for the glasses, 265 g for the compute puck, and a 4,455 mAh battery.

Configurations are 12 GB of memory with 256 GB of storage or 16 GB with 512 GB. The launch offer at the time of access ran from $1,099 or $1,299. Input comes from your hands and your voice, plus a touchpad, and the USB 3.1 port supports full ADB. The AURA is not a pair of glasses you plug into a phone; it is a small computer that happens to be worn on the head, which is either the future or a very expensive hat.

Between the glasses and the phone sits the XREAL Beam Pro, an Android handheld launched from $199 for the 128 GB model. It has a Snapdragon processor, a 6.5-inch LCD touch screen, and a microSD slot up to 1 TB. It also has two USB-C ports. It brings Google Play apps, a spatial UI up to 90 Hz, and 3DoF or 6DoF spatial modes. For the SDK path below, it is one of the two supported host devices.

## Pick your software path

Path A needs no software from XREAL. Plug the glasses into any device with a USB-C DisplayPort output and the glasses act as a monitor. The Eye page says any device with DP output works with the glasses "instantly - no extra hardware or apps needed." The One Pro page names iPhone, Android, PC, Mac, iPad, Switch, Switch 2, ROG Ally, PS5, and drones.

That is the whole setup for a large private screen. If you want to watch a game or extend a laptop display, you are done before you open a developer account. The glasses receive video; the host decides what the video is.

Path B is the XREAL SDK for Unity. Unity is the editor you use to assemble the app, and the SDK is the software development kit that teaches Unity how to talk to the glasses. The SDK is a Unity XR Plugin integration that replaced the older NRSDK, and it uses Unity's XR Interaction Toolkit for input and AR Foundation for AR features.

Supported hosts are narrow. The getting-started guide says "Beam Pro or a supported Android Phone. Currently, only the Samsung S24, and subsequent flagship series are supported." The compatibility page lists the Galaxy S24 (SM-S9210, Android 14, Snapdragon 8 Gen 3) and the Galaxy S25 (SM-S931U, Android 15, Snapdragon 8 Elite). It also notes that starting with NRSDK 2.3.0 XREAL reduced phone support to Samsung flagships beyond the Beam Pro. SDK 3.1.0 was tested on the Beam Pro and the Samsung S25.

Path B also has an app dependency. SDK 3.0.0's notes say "Users must install the ControlGlasses app on their Android device to run AR applications," and that "Nebula will no longer be maintained." The same notes list compatible pairings such as MyGlasses 1.11.0 with ControlGlasses 3.1.0, and MyGlasses 1.7.0 with ControlGlasses 1.1.0. Budget for the phone, the glasses, and the extra app before you budget for the project, because the project is the cheapest part.

Path C is the AURA. It runs Android XR, has Google Play and Gemini, and exposes ADB over its USB-C port. ADB is the Android Debug Bridge, the command-line tool that installs apps on a device and pulls its logs. That sounds like an ordinary developer target, and that is where the documented trail stops. The XREAL SDK pages fetched on 2026-12-22 describe Beam Pro and Samsung phones as host devices, not the AURA.

I found no AURA-specific Unity or Android XR development instructions on developer.xreal.com or docs.xreal.com that day. How you build and side-load a custom app for the AURA is a gap `[?]`; verify it against XREAL's developer documentation before you plan a tutorial around it. If your plan is "ship an app to the AURA," treat that plan as unproven until you find the separate toolchain docs.

Here is the short version of the three paths. Path A is a display with no SDK. Path B is a native Unity app for a supported phone or the Beam Pro. Path C is native Android XR on AURA, documented by Android XR rather than by the XREAL SDK pages I read.

## Set up the XREAL SDK in Unity

The current Unity package is XREAL SDK for Unity 3.1.0, published on 2025-11-25 according to the developer download page. Two version quirks matter before you install anything. First, the 3.1.9 Preview is the Android 16 compatibility update, and its page says to install both preview packages. Those are the SDK for Unity and ControlGlasses 3.1.2 Preview, when developing on a compatible Android phone.

The 3.1.9 page header still prints "Version: 3.1.0" above the preview notes, so quote the title rather than the header. Second, 3.0.0 was the architectural break from NRSDK to Unity's XR Plugin system. Old tutorials may not apply, which is the internet's way of saying they will definitely not apply.

The prerequisite checklist from the getting-started guide is long but concrete. You need a Beam Pro or a supported Samsung flagship, the XREAL glasses, and adb. ADB, the Android Debug Bridge, installs apps on a device and pulls its logs; the guide strongly recommends the wireless form.

On the desktop side you need Unity LTS with Android Build Support, XR Plugin Management, the latest XREAL SDK for Unity, XR Interaction Toolkit 2.5.x or 3.0.x, and Android SDK 12.0 (API level 31) or later. Visual Studio is optional. Unity versions are limited to long-term-support releases: 2021.3.X LTS, 2022.3.X LTS, and 6000.0.X LTS. If you pick 2021.3.X and you need AR features, use AR Foundation 5.1.0.

The import step uses a package tarball rather than a registry search. The guide's instruction is: "Open Window -> Package Manager -> Add package from tarball -> select com.xreal.xr.tar.gz and open." After that, open Edit > Project Settings > XR Plug-in Management, switch to the Android tab, check the XREAL plug-in, and run Project Validation. The Fix All button applies the recommended changes.

Some player settings need a manual check because the validation does not silently change all of them. Set Default Orientation to Portrait. Turn Auto Graphics API off, and set Graphics APIs to OpenGL ES3. Use a Java package name format.

Minimum API Level should be Android 10.0 or higher, Target API Level should be Automatic (highest installed), Write Permission should be External(SDCard), and VSync Count should be Don't Sync. These are the settings the getting-started guide quotes. XREAL separately states that the Android build requires Android SDK 12.0 (API level 31) or later.

The XREAL-specific settings sit in the same project settings area. Stereo Rendering Mode chooses between Multi-view and Multi-pass, which is how the two eyes get slightly different images. Initial Tracking Type offers `MODE_6DOF`, `MODE_3DOF`, `MODE_0DOF`, and `MODE_0DOF-STAB`. Initial Input Source offers `Hands`, `Controller`, `None`, and `Controller And Hands`.

A ready-to-use template repo is linked from the getting-started page at https://github.com/dengxian-xreal/XREALSDKTemplate. Its contents were not inspected for this article `[?]`. Treat it as a lead rather than proof that the setup works.

## What the SDK can do on each pair

The official compatibility table is the most useful page XREAL publishes, because it separates what the hardware can show from what the SDK exposes. It is also a page of "No" entries wearing a trench coat. The One Series row is labeled "XREAL One Series (with RGB Camera)," meaning the glasses plus the XREAL Eye. On that combination, head tracking is 6DoF.

Everything else in the One Series row is marked No: plane tracking, image tracking, hand tracking, depth mesh, and spatial anchor. First-person view is listed as "Application & Reality" and the controller is 3DoF. The Air and Air 2 and Air 2 Pro list 3DoF head tracking, no plane or image or hand tracking, and controller 3DoF. The Air 2 Ultra lists 6DoF head tracking plus plane, image, hand, depth mesh, and spatial anchor support.

All three pairs support 3DoF controllers, and all three list emulator testing. The Air 2 Ultra is the full-feature developer pair. The Air, Air 2, and Air 2 Pro have no camera, so their tracking is rotation only; XREAL's docs note that they have no tracking features other than rotation.

Read the "No" entries carefully. They mean the SDK does not expose plane, image, hand, depth mesh, or spatial-anchor features on the One Series, even with the XREAL Eye attached. The Eye adds the camera and 6DoF anchoring; it does not turn the One Series into an Air 2 Ultra. If your app idea depends on recognizing a table, a poster, or your hands, the table says the One Series is the wrong pair.

The docs do not state whether the Eye works with the 1S `[?]`, so do not assume compatibility across every One-series model. Another gap: the table describes emulator testing as available on all three pairs, but it does not say how closely the emulator matches a physical device for a specific feature.

There is a firmware condition attached to the 6DoF headline. The SDK 3.1.0 release note says "6DoF Tracking - Adds support for 6DoF tracking on XREAL One series with XREAL Eye" and "Requires updating the glasses firmware to the latest version." The update route depends on the host.

Beam Pro users update MyGlasses to 1.11.0, then connect the glasses to the Beam Pro to trigger the firmware update. Samsung S25 users connect the glasses to a PC and update through the OTA site at https://www.xreal.com/ota/. The exact current firmware version string is not published on the product pages fetched `[?]`.

## Firmware and device traps

Put the firmware update before your first 6DoF test. That ordering is my inference from the release notes, not a documented troubleshooting step. The evidence points the same way in several places, though: a tracking test that fails on a fresh project is more likely a firmware or ControlGlasses mismatch than a bad project setting.

The documented device combinations are worth keeping beside the build. MyGlasses 1.11.0 pairs with ControlGlasses 3.1.0, and MyGlasses 1.7.0 pairs with ControlGlasses 1.1.0. Setups on Android 12 and below use target API 31 with SDK 3.0.0.

If your phone is not a Galaxy S24 or S25, the compatibility page says phone support narrowed to Samsung flagships from NRSDK 2.3.0 onward. The Beam Pro remains the other supported host. A Pixel or an older Samsung is not a supported path in the docs I read, which is a sad sentence for anyone holding a Pixel.

Android 16 introduced a launch failure that the current preview fixes. The 3.1.9 Preview notes describe an "Android 16 compatibility update" and give exact settings. On Samsung, go to Settings > Connected devices > Samsung DeX > Connected display and set it to Mirrored.

Then, in Unity's XREAL Settings, disable Support Multi Resume; rebuild and install. The notes explain that Android 16 restricts launching the MR Activity on the secondary display. XREAL calls 3.1.9 a preview "validated by many developers using Samsung devices with Android 16," but not through the full release test cycle. Android 17 and unlisted devices are unverified.

The 3.1.0 release also added Automatic Log Capture, which saves Logcat logs when the app launches. Logcat is Android's system log stream, and having the app collect it at startup removes one manual step from a bug report. The same release fixed a crash when GetTrackingType was called before XREALLoader started, plus a wrong exit after a glasses-exit notification. It also fixed an image-tracking build failure when the system user name was not in English.

If you are upgrading from an older tutorial, check two names. Nebula, the old companion app, will no longer be maintained. NRSDK, the old SDK, has been replaced by the Unity XR Plugin-based XREAL SDK. A guide that still tells you to install Nebula or import an NRSDK package is describing a different software generation, which is a polite way of saying it is a museum piece.

## A first build, end to end

The getting-started flow is short enough to treat as a checklist. Confirm the host first: a Beam Pro or a supported Samsung Galaxy S24 or S25, the XREAL glasses, and adb on your development machine. Wireless ADB is strongly recommended. Install a Unity LTS release with Android Build Support, plus Android SDK 12.0 (API level 31) or later. Create the project or switch an existing one to the Android target.

Then import the pieces. Install XR Plugin Management, add XR Interaction Toolkit 2.5.x or 3.0.x, and import the XREAL package through Package Manager's Add package from tarball step using `com.xreal.xr.tar.gz`. If you are on Unity 2021.3.X and need AR features, add AR Foundation 5.1.0. On the Android tab, enable the XREAL plug-in and run Project Validation, then Fix All.

Set the player settings listed earlier, then choose the XREAL initial tracking type and input source for the experiment. Build the APK, install it through adb, and watch the Automatic Log Capture output if the app misbehaves. Verify two behaviors on the device: that it reports the tracking mode you selected, and that exiting the glasses session closes the app cleanly. The 3.1.0 notes mention a fixed wrong exit after a glasses-exit notification, so test that path on purpose.

That is the documented path. Here is what it does not cover. No XREAL hardware, Android phone, or Unity install was present on this machine, so no build, adb session, or tracking test was run for this article. The SDK download requires accepting XREAL's terms, and the tarball was not downloaded or inspected.

The template repository linked from the guide was not inspected. The AURA developer path remains `[?]`, as does XREAL Eye support on the 1S. There is no SDK path documented for iPhone or iPad; those devices work only as DisplayPort sources in Path A.

One naming note closes the loop. Searches for an "XREAL One Plus" return plenty of results, but the xreal.com sitemap and product pages contain no One Plus model. The product described here is the XREAL One Pro, which is the one with a page and a price instead of a rumor and a search result.

If you have a supported Samsung phone and a pair of the glasses, the smallest next step is a firmware update, a fresh Unity project, and one tracking-mode check on the device before you write any app logic. If you do not, start with Path A and a USB-C DisplayPort source; it will tell you quickly whether the display suits your eyes and your desk.

## Further reading

- [XREAL SDK compatibility table](https://docs.xreal.com/XREALDevices/Compatibility) - the single table that says what each pair of glasses can and cannot track.

- [XREAL SDK 3.1.0 release note](https://docs.xreal.com/Release%20Note/XREAL%20SDK%203.1.0) - the 6DoF-on-One-series change and the firmware requirement in plain language.

- [XREAL SDK 3.1.9 Preview release note](https://docs.xreal.com/release-notes/xreal-sdk-3-1-9-preview) - the Android 16 fix and the exact Samsung settings that make an app start.

- [Getting Started with XREAL SDK](https://docs.xreal.com/Getting%20Started%20with%20XREAL%20SDK) - the Unity setup checklist to follow while reading this article.

- [XREAL Eye product page](https://www.xreal.com/eye) - why the camera accessory is the line between 3DoF and 6DoF on the One Series.

- [XREAL developer downloads](https://developer.xreal.com/download/) - current SDK downloads and the published date of the Unity package.
