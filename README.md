[![make.fun bounty](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/fulede9394/makefun-racing-game/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/fulede9394/makefun-racing-game/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)

# Harbourlight Coast Loop

A complete top-down 2D racing game that plays offline in a desktop browser.
Three laps around a coastal loop: a fast straight along the bay, sweeping
right-handers, and a tight left hairpin that rewards braking early. You start
at the back of a five-car grid and fight through four rivals — Marina, Coral,
Violet and Fern — each with its own silhouette, top speed and cornering grip.

## How to play

Open `game/index.html` (or serve `game/` with any static server) and press
**START RACE**.

- **↑ / W** accelerate · **↓ / S** brake / reverse · **← → / A D** steer
- **Space** handbrake for a drift through the hairpin
- **R** restart · **M** mute · click the buttons with the mouse

The HUD shows your lap (3 laps), live speed, race position, race time and
best lap, plus a minimap of the whole loop. Off the asphalt you lose speed;
drift too hard and you scrub speed too. The chequered line is the finish —
cross it after lap 3 and the results table shows the final order and times.

## What is in the game

- `game/src/track.js` — the loop: a closed Catmull-Rom centreline, arc-length
  samples, lap and position maths
- `game/src/cars.js` — the five drivers, their profiles and the starting grid
- `game/src/physics.js` — arcade driving, braking zones, drift, off-track
  drag and car-to-car bumps
- `game/src/render.js` — the bay, the track, kerbs, skid marks, speed lines
  and the minimap
- `game/src/hud.js` — lap, speed, position, time and results readouts
- `game/src/input.js` — keyboard and mouse
- `game/src/audio.js` — generated WebAudio engine hum, beeps and fanfare
- `game/src/main.js` — race state machine and game loop

Sound is generated with WebAudio — no audio files, no network requests, no
external libraries. Everything is original art, code and names.

## Hand-in

`main.ts` (Node 22, standard library only) copies `game/` and `screenshots/`
into the output directory and writes `dossier.json` with `buildDossier` from
`vendor/makefun-game.ts`:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Screenshots in `screenshots/` are real renders of this game's own code
(`?shot=start`, `?shot=race`, `?shot=corner`, `?shot=finish` set the scene).
