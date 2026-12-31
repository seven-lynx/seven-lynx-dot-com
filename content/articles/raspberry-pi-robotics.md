---
title: "Raspberry Pi robotics: motors, sensors, power, safety"
slug: "raspberry-pi-robotics"
summary: "How to budget power, drive motors, read sensors safely, add control-loop deadlines, and design a real stop before a Pi robot moves on its own."
published: "2026-12-22"
updated: "2026-12-22"
featured: "false"
tags: [robotics, raspberry-pi, gpiozero]
reading_time: "16"
table_of_contents: "true"
---

## Overview

A small Raspberry Pi robot that survives its first month is five systems that each need a budget. The compute board needs clean power and enough cooling. Motors need a supply that can survive a stall, and sensors need inputs that never exceed the Pi's 3.3-volt logic level. The control loop needs a deadline on every command and a validity check on every reading. Five systems, five budgets, and one shared ground wire that everyone treats as magic.

The robot also needs an independent way to stop. I am treating "autonomy" as the point where software chooses the next motion without a person holding a controller. Autonomy is a lovely word for a machine that has been handed the keys and not told where the brakes are.

Before it, a capable beginner can wire one motor through a driver, read one ultrasonic sensor without damaging a GPIO pin, and measure the real current and temperature under load. The examples use gpiozero 2.0.1.post3 and official Pi docs accessed 2026-12-22. No robot hardware was attached, so the snippets are quoted from the gpiozero docs and were not executed here [?].

The five systems interact. A stalled servo can brown out the Pi, and a hot CPU can slow the control loop. A stale sensor reading can authorize a move into furniture. Treat the budgets as one design. A robot is not five separate projects in a trench coat; it is one system that fails wherever you were not looking.

## Budget power and heat before selecting motors

Start with the compute rail. The Raspberry Pi 4 Model B datasheet asks for a good quality USB-C supply that delivers 5 volts at 3 amps. A 5-volt, 2.5-amp supply is allowed only when downstream USB devices draw less than 500 milliamps. That 2.5-amp allowance is a conditional clause, and the condition is doing a lot of work.

The official power-supply documentation measured a Pi 4 running the standard 2019 Raspberry Pi OS image at 0.6 amps idle. H.264 video playback averaged 0.78 amps, and a stress test averaged 1.2 amps with peaks near 1.25 amps. Boot averaged 0.7 amps and halt drew 0.023 amps. Those figures exclude USB devices and HATs. Halt drawing 0.023 amps is the closest a Raspberry Pi gets to holding its breath.

Add the accessories you plan to run. A Raspberry Pi Camera Module draws about 250 milliamps, and a Pi 4 case fan draws about 60 milliamps at 5 volts, or 300 milliwatts. The official docs put the combined limit for GPIO pins at 50 milliamps, so no motor and no servo belongs on that budget. Fifty milliamps is enough to light an LED and not much else; a motor sees that number and laughs in torque, then files a complaint with the battery.

The same page warns that a low-voltage condition appears below 4.63 volts, with a tolerance of 5 percent. Poor power supplies can corrupt storage or cause unpredictable behavior. On a moving robot, unpredictable behavior is a safety problem as much as a data problem. A filesystem that corrupts is annoying; a wheel that twitches toward the stairs is a different category of annoying.

Idle, a Pi 4 with camera and fan draws about 0.91 amps, or 4.6 watts, which is a polite way of saying the board is barely awake. Stressed, it draws about 1.51 amps, or 7.6 watts. That leaves about 1.5 amps of headroom on a 3-amp supply before inference or a motor HAT. I treat that as a ceiling to check, because the measurements come from a room-temperature bench without motors.

If you add a servo HAT, measure again. Bench numbers are a rumor until your own hardware confirms them.

Servos and motors belong on their own battery-to-driver rail, with a common ground tying the two supplies together. The SunFounder SF006PRO servo used on PiDog shows why. Its published figures are 5 milliamps or less in standby and up to 350 milliamps with no load at 5 volts. At stall it draws up to 1.2 amps, dropping to 250 milliamps or less after five seconds stalled.

Multiply 350 milliamps by twelve servos and you get about 4.2 amps of no-load motion, which is arithmetic rather than a bench measurement. Simultaneous stalls are far beyond what a small battery or HAT budget can supply. Twelve servos all deciding to stall at once is not a robot; it is a small, expensive space heater with legs.

The SunFounder Robot HAT V5 accepts 6.0 to 8.4 volts on a three-pin XH2.54 power input. It powers the Pi and HAT together. The vendor FAQ for PiDog recommends a 5-volt, 3-amp Type-C adapter and says to keep the cable connected during long programming sessions.

Heat shares the same enclosure and the same budget. The Pi 4 datasheet gives an ambient operating range of 0 to 50 degrees Celsius. It explains that the internal governor reduces CPU speed and voltage so the CPU never exceeds 85 degrees Celsius. The official thermal documentation says the Arm cores begin progressive throttling between 80 and 85 degrees Celsius, and at 85 degrees both CPU and GPU are throttled. The Pi 4 has no soft temperature limit.

A fan or heatsink reduces throttling, and the datasheet says continuous full-performance work at high temperature may need further cooling. Jeff Geerling's independent 2019 test, updated in December 2020, found that an unventilated official Pi 4 case hit 80 degrees Celsius and throttled in under ten minutes under CPU stress. A fan kept the board at or under 60 degrees for an hour. That is the difference between a computer and a slow-cooker with a Linux prompt.

A robot enclosure is tighter than the official plastic case, so plan for a fan and vents before you drill anything, and then drill the vents. Measure the actual workload later with `vcgencmd measure_temp` and `vcgencmd get_throttled` on the Pi. Those commands tell you whether the thermal design is losing. Budget the power rail for the stressed case and the cooling for a closed box on the bench.

[?] Motor driver part numbers such as L298N, TB6612FNG, and DRV8833 were not verified here. Pick one generic H-bridge driver that matches your motor voltage and current, then check its datasheet before wiring it. LiPo charging chemistry, fuse sizing, and battery capacity were also not researched from a primary safety source, so this article does not offer a fuse rating or a runtime estimate.

## Drive a motor through an H-bridge

GPIO stands for general-purpose input/output, the programmable pins on the 40-pin header. On the Pi, those pins use 3.3-volt logic and are not 5-volt tolerant; only the two 5-volt power pins are designed to supply 5 volts. The header carries 26 GPIO pins, two 5-volt pins, two 3.3-volt pins, and eight ground pins. It is a power strip and a communication panel in one, and it is very particular about who gets which voltage.

Many GPIO pins on the header can act as inputs or outputs, or carry an alternate function such as SPI or I2C. Internal pull-up or pull-down resistors can hold an input at a defined state when nothing drives it. That is useful for a button and useless for driving a motor. A pull-up resistor is a polite suggestion about voltage; a motor needs a power stage with a real job and a real current rating.

An H-bridge is a switching circuit that can reverse the voltage across a motor's two terminals. That reversal makes a motor turn forward or backward. The gpiozero `Motor` class represents a generic motor connected to a bidirectional driver. You connect the power source to the driver, the driver outputs to the two motor terminals, and the driver inputs to two GPIO pins.

With default settings, gpiozero uses one pin for forward and one for backward and enables PWM for variable speed. PWM stands for pulse-width modulation, a way of switching a pin on and off quickly so the average power looks like a lower voltage.

```python
from gpiozero import Motor

motor = Motor(17, 18)
motor.forward()
```

The `Motor` constructor takes a forward pin, a backward pin, and an optional enable pin. The documentation shows `Motor(17, 18)` and `motor.forward()` as a complete example. Keep the motor current off the GPIO pin itself.

The combined GPIO current limit is 50 milliamps, so anything larger needs a transistor, a MOSFET, or a motor driver. A driver board takes the logic signal and switches the motor supply, which is the whole reason it exists. The GPIO pin is a signpost, not a power plant.

Two habits keep the wiring sane. First, connect the motor driver's ground to the Pi's ground and to the battery's ground so the logic signal has a reference. Second, power the driver from the motor battery, not from the Pi's 5-volt pin. A stalled motor can pull current that makes the Pi's supply sag below 4.63 volts, and a sagging Pi can reset in the middle of a command. The motor rail and the compute rail can share a ground without sharing a load.

If you need a servo instead of a wheel motor, gpiozero provides `Servo`, a PWM-controlled servo connected to one GPIO pin and a power source. The value runs from -1 to 1, with 0 at the midpoint. `AngularServo` extends that class and lets you set angles in degrees after you measure the real minimum and maximum endpoints. A `PWMOutputDevice` defaults to 100 hertz and accepts a different frequency; its duty cycle runs from 0.0 to 1.0.

Servos still need their own power path. A stalled servo is a mechanical and electrical fault. Detect the stall current or the lack of motion, stop the joint, and let it cool rather than holding full torque. Holding full torque on a stalled servo is how you turn a 5-dollar part into a smell.

## Read sensors safely

Sensor inputs are where 5-volt parts meet a 3.3-volt board. The HC-SR04 ultrasonic sensor is a common example: gpiozero's `DistanceSensor` class uses one GPIO pin for trigger and one for echo.

The official docs are blunt about the echo pin: a voltage divider is required so the 5 volts from echo do not damage the Pi. The echo pin is the sensor's idea of a friendly greeting; it is also a 5-volt threat.

The documented example uses a 330-ohm resistor from echo to the GPIO pin and a 470-ohm resistor from the GPIO pin to ground, with VCC connected to a 5-volt pin. The divider puts the signal at about 3 volts rather than a full 3.3 volts, which is acceptable according to the docs. Any resistor ratio close to 2:3 should give the same result in practice.

```python
from gpiozero import DistanceSensor

sensor = DistanceSensor(echo=18, trigger=17)
print(sensor.distance)
```

The `DistanceSensor(echo=18, trigger=17)` example returns distance in meters through the `.distance` property. The docs' loop prints centimeters, so check the units before deciding. An alternative is the HC-SR04P, which the same docs describe as 3.3-volt tolerant and usable without a divider. Either way, check the sensor module you actually bought, because a 5-volt-only module needs the divider no matter what the listing said. A listing that says "3.3V compatible" is marketing copy until you have the datasheet in your hand.

The PiDog ultrasonic module reports objects between 2 and 400 centimeters. Its `Pidog.ultrasonic.read_distance()` method returns a floating-point number. That gives you a range for the sensor, not a guarantee that every reading is good. A sensor range is what the hardware can report, not what the world promised.

A missing reading should mean "not clear" for any forward motion, no matter what the rest of the loop wants to believe. A value of `None`, a value outside the published range, or a reading that jumps impossibly between samples must not silently authorize movement. Treat the invalid case as an obstacle and stop. In safety code, "I do not know" is a synonym for "do not move", and it is the most useful synonym in the room.

Buttons are simpler but still need a defined state. A GPIO input with an internal pull-up reads high until a switch connects it to ground, and a pull-down does the opposite. That keeps a floating pin from reporting random presses. A floating input is a pin listening to the weather.

If you add an inertial measurement unit, a chip that reports acceleration and rotation, check its supply voltage and logic levels against the Pi's 3.3-volt inputs before connecting it; its datasheet is the source for those numbers [?]. The general rule covers the whole robot: 3.3-volt logic on one side, the sensor's required supply on the other, and a shared ground.

## Put deadlines on the control loop

A control loop is the code that reads sensors, decides what to do, and sends motion commands. The dangerous failure is not always a crash. A broken loop can keep sending the last command after the reason for it is gone. A frozen service driving the last "forward" command is a ghost with a motor.

ROS 2's `diff_drive_controller` gives a concrete default. Its `cmd_vel_timeout` is 0.5 seconds, after which a command on the `cmd_vel` topic is stale and the controller stops automatically. You do not need ROS 2 to copy the idea. Give every motion command an expiry time, and make the motor controller stop when the expiry passes without a fresh command.

PX4's failsafe documentation shows the next part of the pattern. When a failsafe triggers, the default behavior is to enter Hold for `COM_FAIL_ACT_T` seconds before performing the associated failsafe action. If several failsafes trigger at once, the more severe action wins. A tie goes to the option that keeps the machine from doing something regrettable.

PX4 also warns that a manual-control timeout must stay short, because the vehicle continues using the last stick position until the timeout fires. The same logic applies to a Pi robot. A command that is still being executed is an active decision, and it should expire quickly when the operator or planner goes quiet. A stale command is a decision nobody is making anymore.

Sensor failure has three distinct shapes, and a single "is the sensor alive?" check misses two of them. Data can be stale because no new sample arrived. A completed read can be invalid because the value is out of range or the bus returned an error. A reading can be fresh yet stuck, repeating a plausible value while the world changed.

Range checks, rate-of-change checks, and agreement checks against another sensor catch the stuck case. The EDN watchdog article makes a related point about coverage: a separate time base without a window gives low diagnostic coverage, a windowed watchdog raises it, and logical sequence monitoring can reach high coverage. A claimed coverage level can only be validated through fault insertion testing, where you break an input on purpose and watch the system. A watchdog that has never been tripped is a decoration with a timer.

Timeouts should follow the real workload rather than a guessed constant. HoundMind, a Python control framework for the SunFounder PiDog, measured a scan sweep at about 2.6 seconds.

Its scan timeout window was therefore the larger of 2.0 seconds and 1.5 times the measured sweep, instead of a fixed 0.8 seconds that marked healthy scans stale. That is the right method for a beginner's robot too. Measure the motion or scan, set the deadline with margin above it, and test what happens when the deadline is missed.

```python
# Illustrative control-loop guard, not vendor code.
now = time.monotonic()
command_valid = (now - last_command_at) < COMMAND_TIMEOUT
reading_ok = distance is not None and 0.02 <= distance <= 4.00
if not command_valid or not reading_ok:
    motor.stop()
```

The guard above is illustrative rather than copied from a library. It checks the command age and the sensor validity before the interlock, and it stops the motor when either check fails. A thread-alive check would not catch a loop that runs yet is stuck on an old command, so use the deadline and data checks as the gate. A loop can look alive and still be handing the motor a command from another era.

## Design the stop and its watchdogs

The stop is a separate system from the normal motion path. IEC 60204-1 describes three stop categories, and the Universal Robots manual reproduces them. Category 0 is immediate removal of power. Category 1 is an orderly, controlled stop followed by removal of power once the robot has stopped. Category 2 keeps drive power available while maintaining the trajectory.

ISO 13849-1 adds the reset rule. After a safeguard initiates a stop, the stop condition stays in place until safe restart conditions exist. The reset must not initiate motion or a hazardous situation by itself. It only enables the control system for a separate start command. A reset button that also starts the robot is a trap with a nice label.

For a standing legged robot, an immediate category-0 power cut is a fall onto whatever is underneath. I would default to a controlled stop into stance, then de-energize. Provide a physical power switch or relay as the last resort, independent of the Python process. The software stop cannot be the only stop if the software is the thing that failed. That sentence sounds paranoid until the first time the Python process is the problem, and then it sounds like a limited warranty.

Latches are how the stop survives a restart. HoundMind's design mirrors the standards in several ways. A compiled interlock cannot be disabled by user configuration, and a tilt latch needs a human to clear it.

Motion commands are context-only and expire, and a service restart resumes in idle rather than resuming motion. Those choices are worth copying even if you never run HoundMind. A latched fault should require a deliberate reset, and the reset should not also command the next movement.

Runtime assurance offers another model. In the Simplex pattern, an internal monitor watches for a violation of a safety property and hands control to a trusted controller when an untrusted controller breaks the property. On a robot, that trusted path can be a small monitor process that owns the stop and refuses invalid commands from the larger planning process. The trusted monitor should be simple enough to review in one sitting. If a safety monitor needs a meeting to understand, it is not a safety monitor; it is a committee.

Watchdogs catch the case where the monitor itself stops running. The Linux watchdog API defines a watchdog timer as a hardware circuit that can reset the computer if software fails. A driver can also check a service before pinging the watchdog.

systemd's `WatchdogSec=` requires a service to send `WATCHDOG=1` regularly. If the interval passes without a notification, systemd places the unit in a failed state and terminates it with SIGABRT. `Restart=on-watchdog` can bring it back, and a default of 0 disables the feature.

On Raspberry Pi, `kernel_watchdog_timeout` hands a hardware watchdog to the operating system at boot. The reused report notes that on Bookworm, `RuntimeWatchdogSec` is not enabled by default and must be configured in `/etc/systemd/system.conf` first. A watchdog reset is not a graceful stop, so reconcile it with the stop design rather than treating a reboot as a safe outcome. A reboot is the computer giving up and starting over; it is not a motion planner, and it is not a brake.

## A pre-autonomy checklist

Before letting the robot choose its own motion, measure the real workload. HoundMind's measured control-plane cost was about 12.5 megabytes of resident memory. Its full-resolution MJPEG camera pipeline delivered 6.8 frames per second at 1944 by 2592 pixels for about 45 percent of one CPU core. Resident memory was around 206 to 207 megabytes, with about 4.6 milliseconds of CPU per frame. End-to-end latency was not measured in that baseline.

Those numbers show the gap between an idle Pi and a Pi doing vision, and they are the kind you should collect on your own stack. A prompt on a laptop is not a measurement; it is a hope with a keyboard.

Next, test failure on purpose. Disconnect a sensor, freeze a reading, stop the planner process, and unplug the motor battery while watching the stop path. Fault insertion shows whether the watchdog, command timeout, and latch really work. The EDN article makes the same point from the hardware side: claimed diagnostic coverage needs fault insertion testing.

Keep the source of truth in code. HoundMind's motion-risk rule is that no tool moves the dog unless a person asks. Read-only checks run first, and motion tools default to dry. Its `docs/TOOLS.md` lists 25 device tools, and the quickstart ladder has seven read-only steps. That is a good model for any robot: make the safe path the default, make motion an explicit request, and let the operator inspect the state before anything moves.

Only then add autonomy. The compute, motor power, sensor inputs, control loop, and independent stop each need evidence that they hold under the real load. If one budget is still a guess, the robot is not ready to decide where to go.

The next measurement is the one you have not taken yet. Take it, write it down, and compare it with the limit before you give the robot another degree of freedom. A robot that has not survived a fault test has not earned the right to surprise you.

## Further reading

- [gpiozero output devices](https://gpiozero.readthedocs.io/en/latest/api_output.html) - The motor and servo APIs plus PWM, with the H-bridge wiring model on one page.

- [PX4 safety configuration](https://docs.px4.io/main/en/config/safety) - A worked failsafe state machine with a hold grace period, severity precedence, and final failsafe values.

- [Universal Robots stop categories](https://www.universal-robots.com/manuals/EN/HTML/SW5_19/Content/prod-usr-man/complianceUR5e/H_g5_sections/safetyFunctionsAndinterfaces/stop_categories.htm) - Short definitions of IEC 60204-1 stop categories 0, 1, and 2 for picking a safe stop on a legged robot.

- [Raspberry Pi thermal control](https://www.raspberrypi.com/documentation/computers/raspberry-pi.html#frequency-management-and-thermal-control) - The official 80 to 85 degrees Celsius throttle thresholds and cooling advice.

- [EDN watchdog timers](https://www.edn.com/program-sequence-monitoring-using-watchdog-timers/) - A simple-to-logical watchdog coverage ladder and why fault insertion matters.

- [Raspberry Pi power supplies](https://github.com/raspberrypi/documentation/blob/master/documentation/asciidoc/computers/raspberry-pi/power-supplies.adoc) - The current-by-workload table and undervoltage threshold behind the power budget.
