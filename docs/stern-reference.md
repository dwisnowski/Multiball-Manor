# Modern Stern tables (≈2015–2025) — what to simulate

This is a design checklist for our **data-driven machines**, not a licensing guide. Recent Stern games mix deep rules with repeating physical layouts.

## Layout patterns (almost every title)

| Element | Role in gameplay |
|--------|-------------------|
| **2–4 flippers** | Main + often upper / mini-playfield flippers |
| **Plunger lane** | Skill shot, ball launch |
| **Inlanes / outlanes** | Feed flippers; drain risk on outlanes |
| **Pop bumpers** (3–5) | Chaos, combos, jackpots |
| **Slingshots** (2) | Above flippers, high energy |
| **Steel orbits** | Left/right loops, combo shots |
| **2–4 ramps** | Plastic or metal, often **wireform returns** to inlanes |
| **Scoop / VUK** | Vertical up-kicker, locks, modes |
| **Drop targets / standups** | Mode progress, banks |
| **Spinner** | Speed = value |
| **Rollovers / lanes** | Spelling, mode lights |
| **Magnet / lock** | Trap ball, multiball staging (Godzilla, Avengers, Mando) |
| **Diverter** | Ramp sends ball to upper PF, loop, or wireform |
| **Interactive toy** | Motorized (often Premium/LE) — collapse, rotate, pop-up scoop |

## Multi-level playfields (common on Premium)

- **Upper mini-PF** with its own flippers (GoT castle, Mandalorian Encounter).
- **Ramps / diverters** lift ball to upper level; **exit post** or ramp returns to main PF.
- **Wireforms** (chrome paths) return from backpanel / helix to flipper area (Godzilla, Mando).

## What we model in software (v1 → v2)

| Stern idea | Our machine format |
|-----------|-------------------|
| Main + upper PF | `layers[]` with `z` and `transfers[]` |
| Ramps | `ramp` segments (angled static colliders) |
| Wireforms | `wireform` polyline of guide colliders |
| Bumpers / slings | `bumper`, `slingshot` |
| Loops | `orbit` walls or sensors + scoring |
| Scoop / VUK | `kicker` sensor → impulse upward |
| Diverter | `diverter` toggles ramp exit routing |
| Magnet lock | `magnet` zone (hold / release) |
| Toys | `toy` hooks + future animations |

## Titles useful as layout references

- **Godzilla** — building diverter, helix wireforms, jump ramp, upper lock paths.
- **Mandalorian** — rotating mini-PF, horseshoe scoop loop, 4-flipper flow.
- **Avengers: Infinity Quest** — subway lock, tower magnet ramp, multi-entry ramps.
- **Led Zeppelin** — 3 ramps, drop bank, motorized feature area (simplified as magnet/bash zone).

When you pick a **theme**, we clone a **layout template** (e.g. `stern-prototype`) and run **Magnific prompts** for that theme’s art pack.