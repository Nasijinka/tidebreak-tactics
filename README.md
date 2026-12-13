# 🌊 Tidebreak Tactics

[![make.fun competition](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/Nasijinka/tidebreak-tactics/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/Nasijinka/tidebreak-tactics/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)

Entered in the make.fun competition **[Make the best turn-based tactics game](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)**.

Four lighthouse wardens hold a flooding causeway against the tide-ghosts.
Three encounters — the flooded causeway, the deck of a drowned wreck, the
lighthouse steps — and a lamp that must not drown. If all four wardens fall,
the dark water closes over the light.

Pure canvas + WebAudio, no assets, no network: every sprite is drawn in
code and every sound is synthesized. Runs offline in a desktop browser.

## How to play

```bash
node serve.ts            # then open http://localhost:8080
node serve.ts --port 18080
```

- **Turns interleave by speed** — the queue strip at the top always shows
  who acts next. Each activation: move (blue tiles), then one action.
- **Click** a blue tile to move, a ghost in red range to attack.
  **Hover a ghost first**: the forecast panel lists your hit % and every
  modifier behind it (cover −20%, high ground +10%, flanking +15%, …).
- Keys: `1` attack, `2`/`3` skills, `4` or `Space` wait, `Tab` inspect the
  next warden, `H` help, `M` mute, `R` restart. Right-click / `Esc` cancels.
- Add `?seed=42` for a deterministic replay; `?shot=cover|battle|forecast|upgrade`
  renders the four screenshot scenes.

## The wardens

| Warden | Role | Skills |
|---|---|---|
| **Maren, Keeper** | Lantern maul; lantern aura gives adjacent allies +10% accuracy | Ignite Oil, Banishing Flare (stun) |
| **Ivo, Harpooner** | Harpoon, range 2–4 (dead zone up close) | Drag Hook (pull 1 tile), Pinning Shot (root) |
| **Sella, Tidecaller** | Tide bolt, healer | Shoving Wave (push 2 + soak), Mend & Shield |
| **Pip, Scout** | Move 6, twin knives strike twice | Mark Prey (+15% for the whole squad), Smoke Veil |

## The tide-ghosts

- **Drifters** swarm in melee. **Brine Spitters** shoot from reef cover.
- **Tide Brutes** are slow, vast, and hit like a hull.
- **The Tide Caller** summons new Drifters and hastens the rest.
- Icons over each ghost show its **intent** — who it plans to attack.
  Ghosts focus the weakest warden they can reach, prefer cover, and avoid
  burning oil when they can.

## Terrain is the plan

- **Reef cover** −20% to be hit at range. **Lighthouse steps** +1 range,
  +10% accuracy. **Shallow water** costs 2 to enter and soaks you (soaked
  targets take +2 from harpoons and tide bolts).
- **Lamp oil** can be ignited and burns whoever stands in it — drag or
  shove ghosts into the fire.
- **The tide rises every round**: flashing tiles flood into shallows, so
  the map shrinks under both sides. Combos win: mark + focus fire,
  drag into shallows, ignite oil under a brute, shield + hold the steps.
- Between encounters, pick **one of three blessings** (+damage, +move,
  +accuracy, healing, vitality, warded lanterns) — they really apply.

## Packaging

```bash
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` copies `game/` and `screenshots/` to the output directory
(`$MAKEFUN_OUTPUT_DIR`, else `/output`) and writes `dossier.json` with the
kit's `buildDossier` from `vendor/makefun-game.ts`.

## File structure

```
main.ts                  packaging entry (Node 22, standard library only)
serve.ts                 tiny static server for game/
vendor/makefun-game.ts   make.fun kit dossier builder (unmodified)
shots.json               screenshot scenes (?shot=…)
screenshots/             1-cover, 2-battle, 3-forecast, 4-upgrade
game/index.html          canvas shell
game/src/
  config.js        board geometry, palette, terrain & status rules, seeded RNG
  maps.js          the three encounters + tide-claim order
  units.js         warden/ghost definitions and spawning
  state.js         game state, initiative queue, log, banners
  pathing.js       Dijkstra movement, range rings, line of sight, flanking
  combat.js        hit/damage forecasts with named reasons, resolution
  abilities.js     skills, statuses, forced movement, burning oil, the tide
  ai.js            ghost AI with visible intent (focus fire, cover, summoning)
  render-board.js  night sea, tiles, terrain tells, range overlays, floaters
  render-units.js  code-drawn silhouettes, name/HP/AP plates, intent icons
  hud.js           turn-order strip, forecast panel, log, buttons, overlays
  input.js         mouse/keyboard, letterbox coordinate mapping
  audio.js         synthesized WebAudio cues + sea-pad ambience
  shots.js         deterministic screenshot scenes + upgrade pool
  main.js          assembly and the turn engine
```

MIT licensed — see `LICENSE`.
