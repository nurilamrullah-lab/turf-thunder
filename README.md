[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/nurilamrullah-lab/turf-thunder/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/nurilamrullah-lab/turf-thunder/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

# Turf Thunder

An original top-down, five-a-side arcade soccer game for the make.fun "Make the best soccer game" bounty.
Cobalt Foxes (you) face the Ember Owls in a 90-second match (one second of real time is one match minute,
with a half-time break) that ends with a full-time stats screen. Teams, kits, ad boards and sounds are all invented.

## Play

Serve `game/` with any static server and open `index.html` in desktop Chrome, e.g. `cd game && python3 -m http.server 8080`.
No build step, no network requests, no audio files (every sound is synthesized with WebAudio).

| Input | Action |
| --- | --- |
| `W A S D` / arrow keys | Move the highlighted player (control passes to the player nearest the ball, or to a pass receiver) |
| `Space` / `J` / left click | Shoot: hold to charge power, release to fire. Off the ball it is a slide tackle |
| `K` / right click | Pass to the best-placed team-mate in the direction you aim; hold `K` to sprint |
| `Shift` | Sprint (drains the stamina bar; you tire out and must recover) |
| Mouse | Aim shots and passes at the cursor |
| `P` / `M` | Pause / mute |

Shots rise off the ground (a lifted shot can clear the bar), passes travel and are led to the receiver, the
keepers parry or catch, posts ring, and a goal triggers a crowd eruption, confetti and a celebration run.

## URL options

* `?seed=N` fixes the random seed. `?speed=N` speeds up time. `?auto=1` lets the computer play both sides.
* `?shot=title|action|goal|fulltime` builds a deterministic, frozen scene (used for the screenshots; `&t=` tunes the moment).

## Structure

```
game/index.html        page shell and canvas
game/src/config.js     every tunable number, teams and formation
game/src/rng.js        seeded random generator
game/src/input.js      keyboard and mouse state
game/src/world.js      players, ball physics (with height), boards, posts, nets
game/src/play.js       possession, kicks, passes, tackles, keeper saves
game/src/ai.js         computer players for both teams (carrier, support, press, defend, keeper)
game/src/controls.js   turns input into the human player's intent (charge, aim, pass, tackle)
game/src/match.js      state machine, clock, score, stats, kickoff/goal/half/full time
game/src/crowd.js      stands, crowd reactions, confetti
game/src/audio.js      synthesized sounds and crowd ambience
game/src/field.js      static stadium and pitch painting
game/src/render.js     dynamic scene drawing
game/src/hud.js        scoreboard, clock, panels, banners, title and full-time screens
game/src/shots.js      ?shot= preset scenes
game/src/main.js       animation loop wiring it all together
main.ts                hands the entry in: copies game/ and screenshots/, writes dossier.json
vendor/makefun-game.ts the kit's dossier library (unchanged)
screenshots/           real renders of the game
```

## Hand-in

`MAKEFUN_OUTPUT_DIR=/tmp/out node main.ts` (the grader uses `/output`).

## License

MIT, see `LICENSE`.
