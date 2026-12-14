# Pico ↔ game serial protocol

USB CDC serial at **115200** baud. One JSON object per line (newline-delimited).

## Browser → Pico (`t: "ev"`)

| `e` | Fields | Typical hardware use |
|-----|--------|-------------------|
| `ready` | `v` | Handshake after Web Serial connect |
| `ball_launch` | `p` (0–100 power) | Launch solenoid pulse scaled by `p` |
| `bumper` | `id`, `s` (speed) | Bumper knock + optional vibe from `s` |
| `flipper` | `side` `L`/`R` | Flipper solenoid tap (optional) |
| `drain` | — | Longer vibe / knock |
| `game_over` | — | Pattern of your choice |
| `solenoid` | `ch`, `ms`, `i?` | Drive output `ch` for `ms` milliseconds |
| `vibrate` | `ms`, `i?` | PWM motor, intensity 0–255 |

Example:

```json
{"t":"ev","e":"solenoid","ch":0,"ms":40,"i":220}
```

## Pico → browser (`t: "in"`)

| Message | Meaning |
|---------|---------|
| `{"t":"in","flipper":"L","d":1}` | Left flipper pressed (`d:0` released) |
| `{"t":"in","flipper":"R","d":1}` | Right flipper |
| `{"t":"in","launch":1,"p":65}` | Launch with power from button hold |
| `{"t":"in","ping":1}` | Pico boot / alive |

## Web Serial notes

- Use **Chrome** or **Edge**.
- `http://localhost` from `npm run dev` is a secure context.
- Click **Connect Pico** and pick the USB serial device (Pico CDC).

## Pin map

See `pico/main.py` for default GPIO. Match your driver transistors / MOSFETs and always use flyback diodes on solenoids.