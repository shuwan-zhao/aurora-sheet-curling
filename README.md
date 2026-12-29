# Aurora Sheet — Curling

[![make.fun](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125)
![rank](https://make.fun/badge/best-curling-game-20261228-2125/shuwan-zhao/aurora-sheet-curling/rank.svg)
![reward](https://make.fun/badge/best-curling-game-20261228-2125/shuwan-zhao/aurora-sheet-curling/reward.svg)

Entry for [Make the best curling game](https://make.fun/bounty/best-curling-game-20261228-2125) on make.fun.

A complete, original curling game that plays offline in a desktop browser from its own
static files. You are **Coral**, sliding stones against the **Gold** skip's AI (or a second
player on the same sheet) over four ends, under a wash of northern lights on pebbled ice.

![Sweeping a draw toward the button](screenshots/1-play.jpg)

## How to play

- **Aim** with the mouse (or drag on the sheet). The dotted line previews how the stone
  will curl; the dashed ring is where it should come to rest.
- **Weight** (slider, mouse wheel, or ↑/↓) is how hard you throw: guard weight stops in
  front of the house, draw weight reaches the button, take-out weight removes stones.
  Guard / Draw / Take-out presets set it in one click.
- **Turn** (Q/E or the buttons) bends the stone sideways as it slows. Aim wide of the
  house and let it curl in.
- **Throw** with Space or the Throw button.
- **Sweep** by holding S, the mouse, or the Sweep button while your stone slides: it
  travels farther and holds its line, leaving a frosty brush trail.
- Eight stones per team per end. Only the team closest to the button scores — one point
  per stone closer than the other team's best. Stones that stop before the hog line or
  leave the sheet are removed. Scoring gives up the **hammer** (last stone); a blank end
  keeps it. A tied match goes to an extra end.

The Gold skip calls its shots — draws, guards and take-outs — and sweeps its own stones.

## Run it

No build step and no network requests: every file the game loads lives under `game/`.

```sh
node serve.ts          # then open http://localhost:8080
```

Or serve `game/` with any static file server, or open `game/index.html` directly.

Hand-in program (Node 22.18+):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # writes out/dossier.json
```

## How it is built

Plain ES modules, no library, split by job:

| File | Job |
| --- | --- |
| `game/index.html` | Page, HUD, scoreboard and control panel |
| `game/styles.css` | Layout and styling |
| `game/src/config.js` | Sheet geometry, teams, physics tuning |
| `game/src/physics.js` | Ice friction, curl, sweeping, stone collisions, aim preview |
| `game/src/ai.js` | The Gold skip: shot choice, aim solving, end scoring |
| `game/src/game.js` | Match state: ends, hammer, turns, deliveries |
| `game/src/render.js` | Canvas rendering: pebbled ice, house, stones, brush trail |
| `game/src/input.js` | Mouse, touch and keyboard controls |
| `game/src/audio.js` | Generated sound (slide, clacks, chimes) — no audio files |
| `game/src/main.js` | Wiring: HUD sync, banners, main loop, screenshot setups |
| `main.ts` | Copies `game/` + `screenshots/` to the output and writes `dossier.json` |
| `vendor/makefun-game.ts` | The kit's dossier library, copied unchanged |

Physics runs at 240 Hz substeps: friction slows the stone, the turn curls it harder as it
slows, sweeping reduces both friction and curl, and stone-on-stone collisions exchange
momentum with a little energy loss — so draws, guards, freezes and take-outs all behave
the way the weight you set says they should.

## License

MIT — see `LICENSE`.
