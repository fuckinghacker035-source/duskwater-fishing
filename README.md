# Duskwater — One Day at the Estuary

[![make.fun bounty](https://make.fun/badge/best-fishing-game-20261213-1200.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![current rank](https://make.fun/badge/best-fishing-game-20261213-1200/fuckinghacker035-source/duskwater-fishing/rank.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![prize](https://make.fun/badge/best-fishing-game-20261213-1200/fuckinghacker035-source/duskwater-fishing/reward.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)

My entry to the make.fun bounty "Make the best fishing game": a complete
canvas fishing game that plays offline in a desktop browser from the static
files under `game/`, with no network requests and no build step.

You get one day on the estuary, dawn to dusk, and a goal: $150 worth of fish.
Three spots (Old Jetty, Mangrove Roots, Deep Channel) hold different species
at different hours — a golden koi at first light, silver tarpon rolling at
dusk. Hold to charge a cast, release to throw, read the nibbles, strike on
the dive, then fight the fish on a tension meter: reel while it rests, ease
off when it runs, or the line snaps. Every catch is weighed, priced and
written into the day's log; the money buys better bait and permanent gear
upgrades at Mabel's Tackle Shop.

## Play it

Serve `game/` with any static file server and open it in Chrome:

```sh
npx serve game        # or: python3 -m http.server -d game
```

Controls: hold mouse or Space to charge, release to cast, click on the bite,
hold to reel. `1`/`2`/`3` change spot, `B` opens the shop, `L` the catch
log, `Q` cycles bait.

## Layout

- `game/index.html` + `game/style.css` — the page shell
- `game/src/config.js` — species, spots, baits, gear, sky
- `game/src/world.js` — fish simulation and what bites where
- `game/src/render.js` — sky, water, angler, fish and panels
- `game/src/audio.js` — synthesized splashes, reel clicks and jingles
- `game/src/main.js` — the day loop: cast, bite, fight, log, shop
- `main.ts` — hands the game in: copies `game/` and `screenshots/` to
  `/output` and writes `dossier.json` via `vendor/makefun-game.ts`

## License

Released under the MIT License; the full text lives in [LICENSE](LICENSE).
