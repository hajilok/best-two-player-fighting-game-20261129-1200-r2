[![make.fun · best-two-player-fighting-game-20261129-1200](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?ref=41fw6r6c)
[![rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/hajilok/best-two-player-fighting-game-20261129-1200-r2/rank.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200/leaderboard?ref=41fw6r6c)
[![reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/hajilok/best-two-player-fighting-game-20261129-1200-r2/reward.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?ref=41fw6r6c)

# Rooftop Rumble — Ember Fist vs Tide Blade

A two-player fighting game on one keyboard, fought on a neon rooftop at dusk.
Kara, the Ember Fist, trades fire against Rin, the Tide Blade, in best-of-three
60-second rounds — first to two rounds takes the match.

## Round 3 defense (30 Nov 2026, ship-candidate)

Special-move spectacle + K.O. readability, mechanics untouched: projectiles
redrawn as big travelling blasts (white-hot core, halo, comet tail — Kara's
ember wave flickers a flame tongue, Rin's tide surge crests), specials now
announce their name on screen ("EMBER WAVE!" / "TIDE SURGE!"), heavy-hit
sparks boosted (24 particles, bigger starburst, spread inside hitstop so the
cover hit lands), K.O. loser now falls head-away from the winner so both
fighters read in the frame (edge-aware flip), stale COUNTER! cleared on round
end, round-winner line redrawn outlined white, stage depth added (stars in the
upper sky, antenna beacon on the water tower), special shot re-staged at
distance 420 so both waves cross mid-screen, K.O. shot finished at heavy range
130. All 4 screenshots retaken with headless Chromium (real renders,
1280×720). Judge-sim vs round 2 final (contact sheets 768×480): NEW wins both
orders at margin 4, mean 0.90 — passes the 0.85 defense gate (first build
scored margin 3, 0.80; the starburst iteration lifted the cover itself).
QA: node --check all 10 game/src files, zero console errors, main.ts twice
byte-identical. Verdict: /tmp/fight-r3/judge-verdict.md.

## Round 2 defense (30 Nov 2026, ship-candidate)

Fighter readability overhaul, mechanics untouched: draw scale 1.3 → Kara 1.95
/ Rin 1.75 (visual only, hitboxes unchanged), distinct silhouettes (bulky ember
Kara vs lean blade Rin, thick outlined limbs, bigger heads), hit-lean fixed
(lean now mirrors with facing, so a hit rocks the head *away* from the
attacker), K.O. pose redrawn fully in frame, attack visuals matched to physics
reach, staged shots re-framed at distance ≥115. All 4 screenshots retaken with
headless Chrome (real renders, 1280×720). Judge-sim vs round 1 final (contact
sheets 768×480): NEW wins both orders at margin 4, mean 0.90 — passes the 0.85
defense gate. QA: node --check all 10 game/src files, zero console errors,
main.ts twice byte-identical. Verdict: /tmp/fight-r2/judge-verdict.md.

## How it plays

- **Moves with distinct reach and recovery:** a fast short jab, a slow long
  roundhouse, a launching uppercut, and a meter-burning fireball / tide surge
  projectile. Every move has its own startup, active and recovery frames.
- **Reads matter:** block to eat only chip damage, dash through with a double-tap,
  and punish a whiffed heavy with a counter hit (25% bonus damage, called out
  on screen).
- **Feel:** hitstop freezes the action on every landed blow, hits burst into
  sparks, the screen shakes, and a K.O. ends the round with the winner posing.
- **HUD:** two health bars with round pips, a 60-second timer, and a meter bar
  each — a special costs 50 meter, earned by landing and taking hits.

## Controls

| | Player 1 — Kara | Player 2 — Rin |
| --- | --- | --- |
| Move | A / D | ← / → |
| Jump | W | ↑ |
| Block | S | ↓ |
| Jab | F | , |
| Heavy | G | . |
| Uppercut | H | / |
| Special (50 meter) | J | ' |
| Dash | double-tap A / D | double-tap ← / → |

Space / Enter / click starts and rematches; P or Escape pauses.

## Run it

```sh
node serve.ts   # then open http://localhost:8080
```

Plain static files under `game/` — no build step, no network request, no
library. `main.ts` (Node 22, standard library only) copies `game/` and
`screenshots/` to `/output` and writes `/output/dossier.json`:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Screenshots are real renders of the game's own code, staged deterministically
with `?shot=fight|clash|special|ko&seed=1` (see `shots.json` and
`game/src/shots.js`).

## Layout

- `game/src/config.js` — tuning, palette, fighters, moves
- `game/src/fighter.js` — fighter state machine (walk, jump, dash, block, strikes)
- `game/src/world.js` — match rules: rounds, timer, hit resolution, hitstop
- `game/src/projectiles.js` — special-move waves
- `game/src/input.js` — two-player keyboard + mouse
- `game/src/render.js` — rooftop stage, vector fighters, HUD, sparks, banners
- `game/src/audio.js` — synthesized WebAudio hits, blocks and bells
- `game/src/shots.js` — deterministic screenshot scenes
- `game/src/main.js` — boot and the fixed-step loop
- `main.ts` — the make.fun hand-in program
