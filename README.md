# Gilded Current

[![make.fun bounty](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/marysama/best-card-game-01/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/marysama/best-card-game-01/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000)

**Every card bends the river.** Match the Current's suit to FLOW — each match
hits +50% harder. Break it with another suit to steal momentum and draw a
card. Out-duel five river captains, draft your deck stronger after every
victory, and take the river from Old Man Current himself.

A complete, original card game that runs in a desktop browser from static
files: no network, no build step, no image or audio assets. All 28 cards
carry their own procedurally illustrated SVG river scene, the five captains
have distinct portraits, and every sound — layered card snaps, FLOW chimes
that climb in pitch with your streak, a chord-drifting river pad — is
synthesised with WebAudio.

**New in v2 (after blind round 1):** River Edicts (a different blessing
rolled every duel), Confluence combos (3 suits in one turn), live damage
previews with ☠ LETHAL flags on every card, a combat log, draft synergy
tags with deck composition, illustrated card art + captain portraits, a
moonlit river scenery, and pitch-climbing FLOW audio.

**New in v4:** a **★ BEST PLAY advisor** — one gold ribbon always marks the
strongest playable card (lethal first, then real damage through shield,
Confluence completion, survival when hurt), with the reason on hover and
the **B** key to play it. The spotlight tutorial no longer covers the
opening duel: it only appears if a new player has not played a card after
seven seconds. The title screen is trimmed to five feature chips so the
first impression reads in one glance.

**New in v3:** layered 3D card tilt — art, name and cost float at different
depths, a glare spot follows your pointer, rare/FLOW cards carry a shifting
foil sheen, and the shadow projects against the tilt. A three-step spotlight
tutorial teaches the Current, your first play, and Intent/Momentum inside
the first duel — since v4 only for players idle seven seconds without
playing a card (skippable, remembered, never shown to returning players).
The soundtrack is now adaptive: a pentatonic pluck score on a lookahead
scheduler opens new layers as your FLOW streak climbs, and both HP bars
leave a pale ghost trail that drains a beat after damage lands.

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
- **River Edicts & Confluence:** each duel rolls one of six blessings
  (Ember Dawn +2, High Tide, Leafshade, Starfall FLOW +75%/streak, Swift
  Current, Gilded Bank). Play three different suits in a single turn to
  trigger a **Confluence**: +1 energy, draw a card, heal 3. Every card in
  hand previews its real FLOW-adjusted value, flagging lethal plays.
- **Five captains:** Pippa Lark (♥26) → Brother Anselm (♥32) → Captain
  Vesper (♥38) → The Gilded Widow (♥44) → Old Man Current (♥52). Their
  blunder rate falls and their decks sharpen as you climb. After each win,
  heal and **draft 1 of 3 cards** into your deck.

## Controls

| Input | Action |
| --- | --- |
| Mouse / touch | Play a card, end turn, draft |
| 1–8 | Play the card in that hand slot |
| B | Play the ★ BEST PLAY advisor's pick |
| Enter / Space | End turn |
| H | How to play |
| M | Sound on/off |
| R | Restart run |
| ◐ button | Reduced motion |

## Screenshots

Real renders of the game's own code, staged with `?shot=1..4`:
`1-duel-flow.jpg` (cover: FLOW ×3 mid-duel vs Captain Vesper, Starfall
edict, Confluence pips, damage previews), `2-title.jpg`, `3-victory.jpg`,
`4-draft.jpg` (rare draft with synergy tags). `?test=1` runs the
built-in self-test (rules, flow/break, shield-piercing, AI planning).

## Tech & credits

Static HTML/CSS/ES modules under `game/` (`src/game.js` rules + rendering +
tilt/tutorial, `src/cards.js` card pool + captains, `src/art.js` procedural
SVG illustration, `src/audio.js` synth SFX + adaptive score,
`src/juice.js` easing/trauma-shake/particles). Best score and tutorial
completion persist in `localStorage`. `main.ts` (Node 22) hands in `game/`,
`screenshots/` and `dossier.json` via the vendored
`vendor/makefun-game.ts`, copied unchanged from the competition kit. Game
code is MIT-licensed (see `LICENSE`). Techniques written from scratch after
studying Atropos (nolimits4web, MIT — layered parallax cards), Driver.js
(MIT — spotlight tours) and Tone.js (MIT — lookahead music scheduling);
game-feel principles adapted from gamedev-skills' `game-feel` skill
(Apache-2.0). No third-party code or assets are bundled.
