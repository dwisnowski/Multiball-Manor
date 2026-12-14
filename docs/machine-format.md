# Machine definition format

Machines live under `public/machines/<id>/machine.json`. Coordinates are **normalized** `0–1` per layer (origin top-left).

## Top level

```json
{
  "id": "christmas-night",
  "title": "Christmas Night",
  "theme": "Holiday workshop pinball",
  "version": 1,
  "art": { "backglass": "assets/backglass.png", "layers": { "main": "assets/main.png", "upper": "assets/upper.png" } },
  "magnific": "magnific-prompts.json",
  "layout": { "aspect": 0.666 },
  "layers": [ … ],
  "transfers": [ … ]
}
```

## Layer

```json
{
  "id": "main",
  "z": 0,
  "flippers": [ { "id": "fl-l", "side": "left", "pivot": [0.36, 0.88], "length": 0.14 } ],
  "elements": [ … ]
}
```

## Element types

| `type` | Key fields |
|--------|------------|
| `wall` | `polyline` closed polygon |
| `bumper` | `pos`, `radius`, `score` |
| `slingshot` | `pos`, `angle`, `size` |
| `ramp` | `from`, `to`, `width`, `oneWay` |
| `wireform` | `points[]`, `radius` |
| `rollover` | `segment`, `id` |
| `spinner` | `pos`, `length` |
| `kicker` | `pos`, `impulse` |
| `orbit` | `arc` center, angles |
| `magnet` | `pos`, `radius`, `holdMs` |

## Transfers (multi-level)

```json
{
  "fromLayer": "main",
  "toLayer": "upper",
  "trigger": { "type": "rampEnd", "elementId": "ramp-left-up" },
  "spawn": [0.5, 0.75]
}
```

## Collection manifest

`public/machines/index.json` lists `{ id, title, description, thumb }` for the gallery.