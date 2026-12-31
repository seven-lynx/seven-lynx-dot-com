---
title: "SunFounder PiDog assembly and behaviors"
slug: "sunfounder-pidog-guide"
summary: "Assemble, calibrate, and program the SunFounder PiDog: version compatibility, servo zeroing, the vendor Python API, sensors, and safe power habits."
published: "2026-12-22"
updated: "2026-12-22"
featured: "false"
tags: [pidog, sunfounder, robotics]
reading_time: "14"
table_of_contents: "true"
---

## Overview

The SunFounder PiDog is a programmable four-legged robot kit built around a Raspberry Pi. It is aimed at makers and developers, plus engineers and educators, and at advanced technology learners aged 16 and above, according to the vendor documentation. The kit is not a toy that walks out of the box.

It ships unassembled, the Pi and microSD card are not included, and you have to assemble it, install the software, and calibrate every servo before the first walk works properly. "Some assembly required" is doing a lot of heavy lifting on this box.

The parts list is substantial. The kit includes an aluminum alloy frame, twelve metal gear servo motors, a Robot HAT expansion board, a camera module, an ultrasonic distance sensor, a sound direction sensor, a six-degree-of-freedom IMU, dual touch sensors, and a programmable RGB light board.

A servo is a small motor with position feedback, which is what lets the Pi command a leg or the head to a specific angle. The IMU is an inertial measurement unit, the chip that reports acceleration and rotation. Twelve servos, one IMU, and a camera walk into a frame; the frame does not come out the same.

The build loop has three gates, and each one must pass before the next. First you assemble the frame and zero the servos. Then you install `robot-hat`, `vilib`, and the `pidog` package, and run the mandatory calibration.

Only after that do the vendor examples make sense as a sequence: wake up, test a preset action, then branch into the project ladder. Skipping the calibration step is the fastest way to make a servo fight the frame. A servo fighting the frame is a small motor losing an argument with aluminum, and the aluminum always wins.

PiDog comes in two versions. V2 is compatible with Raspberry Pi 3, 4, and 5, plus the Zero 2W. The earlier Standard or V1 kit is compatible with Pi 3B+, Pi 4B, and Zero 2W, and it is not compatible with Pi 5. V2 improves the Robot HAT and servo driver circuits and provides better power support for the Pi 5. If you are buying new for a Pi 5, choose V2.

A Raspberry Pi 4 works with either version of the PiDog robot kit.

One operating system rule applies to both versions. Install 64-bit Raspberry Pi OS. The vendor docs call for the 64-bit build, and the 32-bit build fails the install with an error about `piper-tts==1.3.0` having no matching distribution. That error is a useful clue: if piper-tts cannot be found, check the OS architecture before debugging pip. The pending package is effectively a neon sign pointing at your architecture.

The current daily Lite arm64 image directory on 2026-12-22 was `raspios_lite_arm64-2026-12-22`.

This article follows the SunFounder PiDog documentation as accessed on 2026-12-22, along with the vendor repositories and PyPI metadata for `robot-hat` 3.3.4. SunFounder's pages carry no visible last-updated date, so re-check the vendor pages before publication. No PiDog hardware was attached while writing, and none of the commands or snippets here were run on a real dog [?].

## Choose the version and prepare the Pi

The version check is the first purchase decision. V2 lists Pi 3, Pi 4, Pi 5, and Zero 2W support. V1 lists Pi 3B+, Pi 4B, and Zero 2W, and explicitly excludes Pi 5. The V2 improvements are in the Robot HAT and servo driver circuits, with better power support for Pi 5.

A Pi 5 build with a V1 kit is the one combination to avoid. Buying the wrong version is the kind of mistake that arrives as a parts box and a slow realization.

Age guidance matters too. The vendor says the kit is not intended for children under 14 and recommends 16 and older. The assembly involves small parts, metal brackets, twelve servos, and a fair amount of patience with screws. A younger builder can help, but the person reading the instructions and powering the HAT should be old enough to follow the wiring and handling rules.

Prepare the Pi before the dog is fully assembled. The docs' quick guide covers installing Raspberry Pi OS Trixie and setting up power and Wi-Fi, along with remote access. A Lite image is the usual choice for a robot that will run headless, and the 64-bit requirement still applies. Get the network working first so examples can run over SSH.

Power supply is part of the preparation. The PiDog FAQ recommends a 5-volt, 3-amp Type-C adapter and says to keep the cable connected during extended programming or debugging sessions. That matters because servo stalls and CPU load can exceed a small charger's comfort zone. The SunFounder Robot HAT V5 accepts 6.0 to 8.4 volts on a three-pin XH2.54 power input and powers the Pi and the HAT together. The speaker amplifier's current draw is not published in the pages read [?].

The PiDog FAQ explains the charging light: red means charging, off means fully charged, and you can power the dog while charging. Battery capacity and runtime figures were not published in the pages read, so do not quote a battery life number from this article [?]. If you need a runtime estimate, measure your own pack under a repeatable motion.

Before assembly, verify every part against the kit list. The vendor says to contact `service@sunfounder.com` if anything is missing or damaged. Doing that before the first screw goes in is much easier than discovering a missing bracket after the legs are assembled. Keep the packing list beside the printed instructions while you count.

## Assemble and zero the servos

The printed instructions take priority over the videos. The vendor says the assembly video steps may differ slightly from the printed instructions, and asks builders to prioritize the printed instructions. Use the video for orientation and for the parts you cannot picture, then go back to the paper for the order and the fastener choices. The V2 and V1 assembly tutorials are embedded there.

Zero each servo before it is fixed to the frame. Zeroing means commanding the servo to its 0-degree position so the horn aligns with the frame before the leg is assembled around it. The vendor procedure is to install Raspberry Pi OS, install the required modules, run a script that sets all PWM pins to 0 degrees, and then plug in the servo wire to zero the servo. PWM stands for pulse-width modulation, the timed on-off signal that tells a servo where to sit.

If you fix a servo at an arbitrary angle and then command 0 degrees, the leg tries to travel to a position that may not exist and fights the frame. That is a servo, an aluminum bracket, and a current spike having a three-way argument, and you will hear all three.

The zeroing method differs between versions. On V1, go to `~/pidog/examples` and run:

```bash
cd ~/pidog/examples
sudo python3 servo_zeroing.py
```

Run that before installation. If a leg is moving the wrong way after assembly, the vendor says to rerun `servo_zeroing.py` and check the servo orientation.

On V2, the Robot HAT has a zeroing button. Power the system on, press the button, and all servos are forced back to 0 degrees. Then reassemble the legs in the correct orientation. The exact physical location of the button is shown in an image or video on the vendor page, so confirm it in the printed manual before pressing anything [?]. Both versions still require the full calibration step later.

A sensible assembly order is subassembly by subassembly. Build the body first, then attach the legs, then the head, and then mount the Pi and the Robot HAT. Leave the servo wires accessible until the zero check passes. The vendor page supplies the torque and bracket details; this article will not invent screw sizes that were not fetched. What this article can tell you is the ordering rule: zero first, fasten second, and rerun the zero check whenever a leg points the wrong way.

## Install the software and calibrate

For a Lite Raspberry Pi OS image, install the prerequisites first:

```bash
sudo apt install git python3-pip python3-setuptools python3-smbus
```

Then clone the `robot-hat` repository on the `2.5.x` branch and run its installer:

```bash
cd ~/
git clone -b 2.5.x https://github.com/sunfounder/robot-hat.git --depth 1
cd robot-hat
sudo python3 install.py
```

Next install `vilib` from its repository:

```bash
cd ~/
git clone https://github.com/sunfounder/vilib.git
cd vilib
sudo python3 install.py
```

Then install the `pidog` package itself:

```bash
cd ~/
git clone https://github.com/sunfounder/pidog.git --depth 1
cd pidog
sudo pip3 install . --break
```

The vendor FAQ gives the same sequence and points to the same branch. Pin `robot-hat` to `2.5.x` as the docs do, and do not mix branches from other tutorials. The vendor repositories were last checked on 2026-12-22 at commits `cee4bff0` for `pidog` and `4556bd8b` for `robot-hat`; PyPI listed `robot-hat` 3.3.4, uploaded 2026-11-11.

Audio needs one more step. Run the I2S amplifier script from the `robot-hat` directory:

```bash
cd ~/robot-hat
sudo bash i2samp.sh
```

Answer `y` three times when prompted, then reboot. If there is no sound afterward, the vendor says to run `i2samp.sh` again. For direct `aplay` use, enable the speaker with `robot_hat enable_speaker`. Running any PiDog example enables the speaker automatically when it starts. Three y answers and a reboot is the quietest install step in the entire guide, which is suspicious.

The 32-bit OS failure shows up around this point. Installing the Python audio dependency `piper-tts==1.3.0` fails on a 32-bit system because the package publishes only 64-bit wheels. The fix is to reinstall 64-bit Raspberry Pi OS. Do that before spending time on the examples, because the Python install will not finish cleanly otherwise.

Calibration is the mandatory gate before motion. The vendor calls it a crucial step that corrects imbalance or inaccuracy caused by assembly or structural errors. Put PiDog on a flat platform, go to the examples directory, and run:

```bash
cd ~/pidog/examples
sudo python3 0_calibration.py
```

The kit includes either a 90-degree or a 60-degree acrylic calibration ruler, called a C-board in the docs. The video uses the 90-degree ruler, and the 60-degree process is similar. Choose option 1 for the 90-degree ruler or option 2 for the 60-degree ruler.

With the 90-degree ruler, position the ruler as shown, press `1`, and adjust with `w` and `s` until the leg aligns. Reposition the ruler for the next position, press `2`, adjust again, and repeat for servos 3 through 8. The 60-degree procedure follows the same pattern: position the ruler, press `1`, adjust; reposition, press `2`, adjust; repeat across servos 3 to 8. Follow the calibration screen's numbering.

If the deviation is too large to adjust, go back to the servo-adjust step, set that servo to 0, and reassemble. The calibration screen is not a substitute for a horn mounted at the wrong angle. When the calibration passes, record the servo angles or export the configuration file so you do not repeat the work after a reinstall.

The pass test is a walk or posture example. Run a known motion and watch for smooth movement, no twitching, and no leg straining against its bracket. If a joint buzzes at rest or a leg lags then stop and check the servo zero and the calibration numbers before running a longer behavior. A buzzing servo is a small motor filing a complaint; listen to it before it escalates to smoke.

## Your first PiDog program

The `Pidog` class prototype accepts the leg pins, head pins, and tail pin, plus optional initial angles. The simplest initialization is:

```python
from pidog import Pidog

my_dog = Pidog()
```

The default servo groups are worth knowing. PiDog has 12 servos: eight leg servos on pins `2, 3, 7, 8, 0, 1, 10, 11`, three head servos on pins `4, 6, 5` for yaw and roll, plus one tail servo on pin `9`.

Those pins and the initial angles can be overridden in the constructor. Yaw turns left and right. Pitch tilts up and down, and roll leans sideways. Twelve servos and three words of rotation; the dog has more opinions than a steering committee.

Run the first vendor example:

```bash
cd ~/pidog/examples
sudo python3 1_wake_up.py
```

The wake-up script makes PiDog stretch, twist, sit, wag its tail, and pant. The source shows the flavor: it sets the RGB strip mode, calls `do_action('stretch', speed=50)`, moves the head, waits with `wait_all_done`, twists the body, sits, wags the tail and pants, then calls `my_dog.close()` in a `finally` block. The FAQ gives the shorter description: wake up, sit down, and wag the tail.

Always wrap motion code in `try` and `finally`, and close the dog in the `finally` block. The vendor wake-up example does this. A graceful `close()` lies the dog down and releases the servo threads. A killed process leaves the last PWM values on the servos, which can hold a leg against its stop and heat the servo. A dead process is not a safe stop; it is an unattended motor with a pulse.

```python
from pidog import Pidog

my_dog = Pidog()
try:
    my_dog.do_action("sit", speed=60)
finally:
    my_dog.close()
```

The snippet above is a minimal illustration of that wrapper. The complete vendor example adds several actions and waits between them. Use the wrapper from the first script you write, not as a cleanup step you add after something goes wrong.

## Actions, threads, and sensors

Preset actions are called through `do_action(action_name, step_count=1, speed=50)`. The docs list these preset names:

```text
sit, half_sit, stand, lie, lie_with_hands_out, forward, backward,
turn_left, turn_right, trot, stretch, push_up, doze_off,
nod_lethargy, shake_head, tilting_head_left, tilting_head_right,
tilting_head, head_bark, head_up_down, wag_tail
```

The vendor demonstration combines several of them:

```python
my_dog.do_action("half_sit", speed=60)
my_dog.do_action("push_up", step_count=10, speed=60)
my_dog.wait_all_done()
my_dog.do_action("sit", speed=60)
my_dog.do_action("wag_tail", step_count=100, speed=90)
my_dog.do_action("tilting_head", step_count=5, speed=20)
my_dog.wait_head_done()
my_dog.stop_and_lie()
```

The key detail is the wait calls. `do_action` returns before the motion necessarily finishes, so a second call can overlap or replace the first unless you wait or pass an immediate option deliberately. PiDog splits servo control into three threads, one each for the legs, the head and the tail, which is how the head can move while the body moves. That concurrency is useful, and it is also why the wait functions exist.

The blocking and stop functions each have a job. `wait_all_done()` waits until the three motion buffers finish. `body_stop()` stops all actions. `stop_and_lie()` stops all actions and resets the body to the lie pose. `close()` stops all actions, resets to lie, and closes the threads.

The lower-level APIs are `legs_move` and `head_move`. The vendor example uses `legs_move([[45, 35, -45, -35, 80, 70, -80, -70]], speed=30)` and `head_move([[0, 0, 0]], pitch_comp=-10, speed=80)`.

The FAQ points at `2_function_demonstration.py` for a quick tour of actions and sounds. Run it from `~/pidog/examples`, enter the number for an action such as `stand`, `sit`, or `wag_tail`, or a sound such as `bark`, `howling`, or `pant`. That demonstration is the easiest way to hear the speaker and see the action set before writing your own loop.

The ultrasonic sensor reads distance with `Pidog.ultrasonic.read_distance()`. The docs say it detects an object in front between 2 and 400 centimeters and returns a floating-point number. Their example rounds to two decimals and prints `Distance: <n> cm` every 0.5 seconds. A missing or out-of-range value should count as "not clear" for forward motion, and the article's rule for any robot applies here: an invalid reading must not authorize movement.

The dual touch sensor returns a short code from `Pidog.dual_touch.read()`. `"LS"` means a left-to-right swipe, `"RS"` a right-to-left swipe, `"L"` the left side touched, `"R"` the right side touched, and `"N"` no touch. The FAQ adds the intended uses: the front touch is an alert, and the back touch is enjoyment. Those are behavior conventions in the vendor examples, not safety interlocks. A pat on the back is not a stop button, no matter how the dog reacts.

The six-degree-of-freedom IMU has a three-axis accelerometer and a three-axis gyroscope. Read acceleration with `ax, ay, az = my_dog.accData` and angular velocity with `gx, gy, gz = my_dog.gyroData`. With PiDog flat, the x-axis acceleration is close to gravity at `-16384`, while y and z are near 0 and the gyro values sit near 0 at rest. The vendor lesson computes body pitch with `math.atan2(ay, ax)/math.pi*180%360-180` and feeds it into `head_move(..., pitch_comp=-body_pitch)` to keep the head level.

The vendor sensor lessons loop forever without a stop condition. Add a stop condition and a `try`/`finally` that calls `my_dog.close()`, just as you would for a motion script. The FAQ also mentions the sound direction sensor: it responds to the direction of a sound, and the docs cover it alongside the other inputs. The sensor pages were read for the API names and return shapes, not for exact field calibration values [?].

## Behaviors, power, and next steps

The vendor's Python project ladder has thirteen examples. They are `1_wakeup`, `2_function_demonstration`, `3_patrol`, `4_response`, `5_rest`, `6_be_picked_up`, `7_face_track`, `8_pushup`, `9_howling`, `10_balance`, `11_keyboard_control`, `12_app_control`, and `13_ball_track`.

The docs describe them as hands-on Python projects covering robotic motion control, sensor integration, computer vision, and remote control, which you can modify for your own applications.

The fundamentals track underneath the projects is a better map for a beginner. Its table of contents covers initialization, leg movement, head movement, tail movement, stopping actions, preset actions, speaking, reading distance, RGB light, IMU, sound direction, and dual touch. Work through those lessons in that order before attempting the patrol or face-tracking examples. The individual project pages beyond the toctree were not read for this article, so their exact behaviors are not described here [?].

The AI features are configurable rather than built in. PiDog supports text-to-speech through Espeak, Pico2Wave, Piper, and OpenAI; speech-to-text through Vosk offline; and large language models through Ollama locally or OpenAI online. The product overview also lists configurable local and online LLMs and OpenClaw agent integration.

The same overview says AI applications require additional software and model or service configuration. Do not expect the kit to answer a question before you have configured a model and its service. A robot dog that has not been given a model does not have an opinion; it has a speaker and a hopeful expression.

Power and heat deserve a short checklist. The vendor recommends a 5-volt, 3-amp USB-C supply and says to keep the cable connected during long programming or debugging sessions. The Robot HAT V5 accepts 6.0 to 8.4 volts on its three-pin power input and powers the Pi and HAT together.

The SF006PRO servo draws up to 350 milliamps with no load at 5 volts and up to 1.2 amps at stall, dropping to 250 milliamps or less after five seconds stalled. Those numbers add up quickly across twelve joints.

The Pi 4 thermal guidance is the same as for any robot build. The official documentation gives an ambient range of 0 to 50 degrees Celsius and progressive throttling between 80 and 85 degrees Celsius, with a hard limit at 85 degrees. A Pi 4 with no cooling throttled in under ten minutes under CPU stress in an official unventilated case. Put a fan or heatsink in the robot and vent the enclosure, especially if you plan to run the camera and the voice features at the same time.

One safety rule is specific to this hardware. A Raspberry Pi reboot stops the host, but it does not stop the HAT's PWM generation. A gracefully closed PiDog lies down, while a killed process leaves the last PWM values on the servos. The vendor provides `reset_mcu()` on GPIO 5 as recovery when the HAT's microcontroller wedges. Stop motion and let the dog lie down before calling the reset or cutting power, so the servos are not driven against their stops during the recovery.

When a behavior misbehaves, go back to the gates in order. Check the 64-bit OS and the branch pins. Confirm every servo was zeroed before assembly and the calibration pass is still good. Then check the code: the `try`/`finally`, the waits, and the sensor validity checks. Debug the behavior logic last.

The dog is a readable state machine once the hardware is right, and most first-week failures are a servo at the wrong zero or a missing wait. Hardware first, code second, behavior third; the order is boring and it works.

## Further reading

- [Servo calibration](https://docs.sunfounder.com/projects/pidog/en/latest/python/py_0_calibrate.html) - The mandatory calibration walkthrough with both the 60-degree and 90-degree rulers.

- [Preset actions](https://docs.sunfounder.com/projects/pidog/en/latest/python/py_b6_preset_action.html) - Action names and an example.

- [Stop all actions](https://docs.sunfounder.com/projects/pidog/en/latest/python/py_b5_stop_action.html) - Explains the three servo threads and the difference between the stop functions.

- [PiDog FAQ](https://docs.sunfounder.com/projects/pidog/en/latest/faq.html) - Version compatibility, the 64-bit OS requirement, zeroing button versus script, and the first demo commands.

- [Product overview](https://docs.sunfounder.com/projects/pidog/en/latest/product_overview.html) - The parts list, age guidance, and required separate purchases.

- [sunfounder/pidog on GitHub](https://github.com/sunfounder/pidog) - The vendor Python package source, useful when a behavior name or constructor pin needs checking.
