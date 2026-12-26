# Biomia

A creature battle game with two modes. In Watch & Predict, pick two of 27 creatures and one of eight arenas, then watch them fight. Features and environment decide the winner. In Fight to Win, one or two players control the creatures. The only luck in Watch & Predict is that about one battle in ten is hit by an environmental challenge.

It is a plain website with no build step. Open `index.html` through any web server, or host the folder with GitHub Pages.

## Changing things

- **Cards:** replace `cards/<id>.webp`
- **Creature cutouts:** replace `creatures/<id>.webp`
- **Stats, traits, map positions, counters:** edit `data.js`
- **How battles are decided:** edit `rules.js`
- **Special moves:** edit `attacks.js`
- **Environmental challenges:** edit `events.js`. `CHALLENGE_CHANCE` sets how often they appear. Add `?challenge=flood` (or `heat`, `drought`, `sand`, `wind`, `storm`, `cold`, `dark`, `salt`, `quake`, `any`) before the `#` in the address to see one every time.
- **Points and badges:** edit `score.js`. They are saved in each visitor's own browser, not online.
- **Fight speed:** edit `PACE` in `game.js`. `FREEZE` there sets the pause on big hits. `KO` sets the slow-motion knockout.
- **After-match interviews:** every joke is in `taunts.js`, and the loser's cartoon injuries are placed in `injuries.js`
- **Fight to Win mode:** `RULE` in `duel.js` sets round length, damage, jump height and power gains, and `CPU` there sets how tough each computer opponent is; keys are at the top of `versus.js`. Its hall of fame is saved in each browser, not online
- **Title screen:** `TITLE` in `game.js` sets the arena order, how long each stays and the crossfade time
- **Blocks, parries and dodges:** `blocks`, `dodges` and `RIPOSTE` in `rules.js`; dodge wording is `dodgeWhy` in `data.js`
- **"Why will it win?" answers:** `whyOptions` in `rules.js`
- **Tournament:** `cup.js`
- **Music:** the eight themes are `SONGS` in `audio.js`, one character per sixteenth note. Each arena has its own lead and chord instruments (`INST`), drums (`KITS`) and nature sounds (`NATURE`)
- **Music and sound effects:** made in code in `audio.js`; announcer lines are in `voice/`. Shouted move names are `voice/move-<id>.mp3`, so replace that file if you rename a move. Creature voices are `voice/grunt-*`, `hya-*` (attacking) and `yell-*` (knocked out)
- **3D arenas:** edit `world.js`. Devices without WebGL see the drawings in `scenes.js` instead.
- **Icons:** replace the files in `icons/`

## Credits

3D by [three.js](https://threejs.org) (MIT, see `vendor/three-LICENSE.txt`). Announcer lines were generated with the Kokoro text-to-speech model (Apache 2.0).

`homes/` holds the habitat pictures behind each creature in the selection grid.
