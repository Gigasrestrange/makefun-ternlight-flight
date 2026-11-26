# Ternlight

[![make.fun · best-flight-game-20261126-0057](https://make.fun/badge/best-flight-game-20261126-0057.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![rank](https://make.fun/badge/best-flight-game-20261126-0057/Gigasrestrange/makefun-ternlight-flight/rank.svg)](https://make.fun/bounty/best-flight-game-20261126-0057/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![reward](https://make.fun/badge/best-flight-game-20261126-0057/Gigasrestrange/makefun-ternlight-flight/reward.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)

Air mail over the Saltmarrow Isles: a flight game for the browser, written for make.fun's
"Make the best flight game" bounty. You fly the Tern Mk II, a high-wing mail plane, through an
evening over four islands, in a chase view or from the cockpit.

Everything is drawn and synthesised in code: WebGL 2 for the world, a 2D canvas for the
instruments, Web Audio for the engine, wind, effects and music. No libraries, no asset files,
no build step, no network.

## Sorties

1. **Beacon Run**: take off from Gullhaven, thread nine beacon rings in order round Marrow, land.
2. **Mail Drop**: drop a sack on each of three drop zones (four sacks), land at Cinder Strand.
3. **Home on Fumes**: seven litres left over The Thimble; glide and nurse the engine home.
   Green rings hold fuel drums, low and off your line.

Fuel burns with throttle and what is left scores; treetops, hard landings, overspeed and
over-g damage the hull; the debrief adds up rings, mail, landing, time, fuel and airframe.

## Controls

| Keys | Action |
| --- | --- |
| W / S or ↑ / ↓ | push / pull the stick |
| A / D or ← / → | roll |
| Q / E | rudder (steers on the ground) |
| Shift / Z, X | throttle up / down, full |
| F, B | flaps, wheel brakes |
| Space | drop a mail sack |
| C | cockpit / chase view |
| Click, wheel | mouse yoke on or off, throttle |
| M, P, R, Esc | mute, pause, restart, back to the title |

Sound starts at the first key press or click.

## Run it

    node serve.ts            # serves game/ on http://localhost:8080
    mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # the hand-in: game/, screenshots/, dossier.json

Needs Node 22.18 or later and a desktop browser with WebGL 2.

## Layout

- `main.ts`: the hand-in program. `vendor/makefun-game.ts`: the kit's library, unchanged.
- `game/src/flight/`: aerodynamics, landing gear, fuel, damage, autopilot.
- `game/src/mission/`: the three sorties, ring course, mail drop, runner, scoring, records.
- `game/src/world/`: terrain, scenery, airfields, sky, baked ground texture.
- `game/src/render/`, `model/`: WebGL passes and the meshes built in code.
- `game/src/hud/`, `camera/`, `input/`, `audio/`, `effects/`, `game/`: the rest, one job a file.
- `screenshots/`: renders of the game's own scenes (`?shot=beacon|approach|mail|title`, listed
  in `shots.json`; `?shot=debrief` shows the end screen), taken in headless Chromium.

MIT licensed.
