# Magnific art pipeline for new machines

When you provide a **theme**, we add a machine folder and a `magnific-prompts.json` with one prompt per asset. You (or the agent via MCP) generate into `public/machines/<id>/assets/`.

## Standard asset pack (top-down orthographic unless noted)

| Asset | Prompt pattern |
|-------|----------------|
| `main.png` | Lower playfield board, **{theme}**, top-down orthographic, empty of plastic toys, painted surface only, lane guides visible, lights OFF, no text |
| `upper.png` | Raised upper playfield deck, same theme, top-down orthographic, lights OFF, no text |
| `backglass.png` | Pinball backglass, **{theme}**, front view vertical, empty title banner, lights OFF, no text |
| `bumpers.png` | Sprite sheet: 4 pop bumpers, theme styling, top-down, gray background, lights OFF |
| `flippers.png` | Sprite sheet: slingshots + 2 flippers, theme, top-down, gray background |
| `rails.png` | Metal rails and wire guides, theme candy/metal styling, top-down sheet |
| `ramps.png` | 2 ramps curved + straight, theme, top-down sheet |

## Rules (match your Christmas pack)

- **Lights OFF** / unlit inserts for gameplay-driven lighting later.
- **No text** on playfields (score on HUD only).
- **Orthographic top-down** for collision painting alignment.

After generation, tune `machine.json` element positions to match art (editor tooling TBD).