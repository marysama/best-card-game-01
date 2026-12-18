# Gilded Current

[![make.fun bounty](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/marysama/best-card-game-01/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/marysama/best-card-game-01/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000)

**Every card bends the river.** Match the Current's suit to FLOW — each match
hits +50% harder. Break it with another suit to steal momentum and draw a
card. Out-duel five river captains, draft your deck stronger after every
victory, and take the river from Old Man Current himself.

A complete, original card game that runs in a desktop browser from static
files: no network, no build step, no image or audio assets. Every card,
portrait and particle is drawn with CSS/canvas, and every sound — layered
card snaps, flow chimes, a breathing river pad — is synthesised with WebAudio.

## How to play

Open `game/index.html` in desktop Chrome (or serve `game/` with
`node serve.ts` and visit the printed address).

- **The Current** (glowing orb, centre-left) takes the suit of the last card
  played. Your hand is tagged **FLOW!** or **BREAK** so the choice is always
  readable at a glance.
- **FLOW:** play the Current's suit again to build a streak — ×2, ×3, up to
  ×5 — and every effect grows **+50% per streak**. A FLOW ×3 Falling Star
  deals 30 damage through shield.
- **BREAK:** play a different suit to swing **momentum 2 toward you** and
  **draw a card**. Fill the momentum bar for a **River Surge: +2 energy** —
  but if the rival fills it their way, they gain a wall of shield.
- **Read the intent:** each captain telegraphs next turn's damage, so you
  know when to guard, heal, or race them down. Weak, shield, drain, surge
  and draw cards round out 28 cards across four suits — Ember, Tide, Leaf,
  Star.
- **Five captains:** Pippa Lark (♥26) → Brother Anselm (♥32) → Captain
  Vesper (♥38) → The Gilded Widow (♥44) → Old Man Current (♥52). Their
  blunder rate falls and their decks sharpen as you climb. After each win,
  heal and **draft 1 of 3 cards** into your deck.

## Controls

| Input | Action |
| --- | --- |
| Mouse / touch | Play a card, end turn, draft |
| 1–8 | Play the card in that hand slot |
| Enter / Space | End turn |
| H | How to play |
| M | Sound on/off |
| R | Restart run |
| ◐ button | Reduced motion |

## Screenshots

Real renders of the game's own code, staged with `?shot=1..4`:
`1-duel-flow.jpg` (cover: FLOW ×3 mid-duel vs Captain Vesper),
`2-title.jpg`, `3-victory.jpg`, `4-defeat.jpg`. `?test=1` runs the
built-in self-test (rules, flow/break, shield-piercing, AI planning).

## Tech & credits

Static HTML/CSS/ES modules under `game/` (`src/game.js` rules + rendering,
`src/cards.js` card pool + captains, `src/audio.js` synth SFX,
`src/juice.js` easing/trauma-shake/particles). Best score persists in
`localStorage`. `main.ts` (Node 22) hands in `game/`, `screenshots/` and
`dossier.json` via the vendored `vendor/makefun-game.ts`, copied unchanged
from the competition kit. Game code is MIT-licensed (see `LICENSE`);
game-feel principles adapted from gamedev-skills' `game-feel` skill
(Apache-2.0) — no third-party code or assets are bundled.
