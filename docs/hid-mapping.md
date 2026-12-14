# HID input and feedback

Primary path: map **standard HID gamepads** (and later **WebHID** vendor devices) to pinball actions. The older USB-serial Pico sketch in `pico/` remains optional; new hardware should expose **HID gamepad + optional HID output reports** for solenoids/vibe.

## Input (browser)

| Source | API | Notes |
|--------|-----|--------|
| Gamepad | `navigator.getGamepads()` | Xbox, PS, arcade encoders in gamepad mode |
| Keyboard | fallback | Left/right flipper, space launch |
| WebHID | future | Custom Pico firmware exposing HID gamepad + vendor output reports |

Default bindings (editable in **Settings → Controls**):

| Action | Default |
|--------|---------|
| Left flipper | `A` / `Btn0` |
| Right flipper | `D` / `Btn1` |
| Launch / plunger | `Space` / `Btn2` |
| Nudge | `Shift` / `Btn3` |

Mappings persist in `localStorage` (`pinball-hid-map-v1`).

## Feedback (browser → device)

| Event | Gamepad rumble | Future HID vendor report |
|-------|----------------|---------------------------|
| Bumper hit | weak pulse | solenoid ch0 |
| Slingshot | medium | ch0 |
| Launch | strong short | ch2 |
| Drain | long weak | vibe |

`FeedbackBus` calls `gamepad.vibrationActuator.playEffect("dual-rumble", …)` when a gamepad is selected. Custom HID output reports can be added without changing game code.