# Christmas Pinball — Pico ↔ browser bridge (MicroPython)
# Copy to the Pico as main.py. USB serial @ 115200 (REPL disabled in boot.py if needed).
#
# Wiring example:
#   GP2  — left flipper button → GND (pull-up)
#   GP3  — right flipper button → GND
#   GP4  — launch button → GND
#   GP16 — solenoid CH0 (bumper knock)
#   GP17 — solenoid CH1 (optional)
#   GP18 — solenoid CH2 (ball launch)
#   GP20 — vibration motor (PWM)

import json
import sys
import time
import select
import machine
from machine import Pin, PWM

PIN_FLIP_L = 2
PIN_FLIP_R = 3
PIN_LAUNCH = 4
SOLENOID_PINS = (16, 17, 18)
PIN_VIBE = 20

flip_l = Pin(PIN_FLIP_L, Pin.IN, Pin.PULL_UP)
flip_r = Pin(PIN_FLIP_R, Pin.IN, Pin.PULL_UP)
launch = Pin(PIN_LAUNCH, Pin.IN, Pin.PULL_UP)
solenoids = [Pin(p, Pin.OUT, value=0) for p in SOLENOID_PINS]
vibe = PWM(Pin(PIN_VIBE))


def send(obj):
    sys.stdout.write(json.dumps(obj) + "\n")


def read_line():
    poll = select.poll()
    poll.register(sys.stdin, select.POLLIN)
    if not poll.poll(0):
        return None
    return sys.stdin.readline()


def pulse_solenoid(ch, ms):
    if ch < 0 or ch >= len(solenoids):
        return
    solenoids[ch].value(1)
    time.sleep_ms(max(5, int(ms)))
    solenoids[ch].value(0)


def pulse_vibe(ms, intensity=128):
    duty = min(65535, max(0, int(intensity) * 257))
    vibe.duty_u16(duty)
    time.sleep_ms(max(5, int(ms)))
    vibe.duty_u16(0)


last_l = None
last_r = None
launch_armed = False
launch_t0 = 0

send({"t": "in", "ping": 1})

while True:
    l = 1 if flip_l.value() == 0 else 0
    r = 1 if flip_r.value() == 0 else 0
    if l != last_l:
        send({"t": "in", "flipper": "L", "d": l})
        last_l = l
    if r != last_r:
        send({"t": "in", "flipper": "R", "d": r})
        last_r = r

    if launch.value() == 0:
        if not launch_armed:
            launch_armed = True
            launch_t0 = time.ticks_ms()
    elif launch_armed:
        launch_armed = False
        held = time.ticks_diff(time.ticks_ms(), launch_t0)
        p = min(100, max(10, held // 4))
        send({"t": "in", "launch": 1, "p": p})

    line = read_line()
    if line:
        line = line.strip()
        if line:
            try:
                msg = json.loads(line)
            except Exception:
                msg = None
            if isinstance(msg, dict) and msg.get("t") == "ev":
                e = msg.get("e")
                if e == "solenoid":
                    pulse_solenoid(int(msg.get("ch", 0)), int(msg.get("ms", 30)))
                elif e == "vibrate":
                    pulse_vibe(int(msg.get("ms", 50)), int(msg.get("i", 128)))
                elif e == "bumper":
                    pulse_solenoid(0, 35)

    time.sleep_ms(2)