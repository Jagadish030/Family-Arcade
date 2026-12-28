# Design: Family Arcade

## The look: Night Arena

A dark stage with one light on the thing that matters. Games are real 3D scenes with physical materials, soft shadows and out-of-focus backgrounds. The interface around them is flat, dark and quiet so the game is always the brightest thing on the TV.

- **Not** cartoonish, not childish, not plain or corporate. No violet gradients.
- One place per game: an orchard, a night market, a marsh at dusk, a pub wall, a boxing ring. No two games share a room.

## Colour

| Use | Value |
|---|---|
| Stage | `#05070d` to `#141d33` |
| Panels | `#0d1532`, `#101a30` |
| Text | `#ffffff`, second line `#c9d1ee` |
| Gold (perfect moves, best scores, the next step) | `#ffd23f`, `#f6c453` |
| Good / go | `#3ddc97` |
| Wrong / danger | `#ff8a7d`, `#ff5a4e` |

Each game has one accent (`ACCENT` in `web/js/tv/main.js`). Each player has one colour and one mark (circle, triangle, square and so on), so nobody has to rely on colour alone. The player's colour is on their blade, ball, car, gloves, suit and cursor.

## Type

Teko for numbers, titles and words inside the game. Hind for sentences. On the TV nothing is smaller than 2.2rem (1rem is about 10 px at 1080p), because it is read from a sofa.

## Rules for the TV

1. **Nothing covers the play field.** Scores sit along the top, the timer hangs under them, short words pop up beside the thing that caused them. Big banners appear only before a round.
2. Show it in the scene first: a red ring where a shot will land, a green light on the pad, a gold ring to paint. Words come second, three or four at most.
3. The first seconds of a game show its moves as moving pictures at the bottom; each is ticked when somebody does it.
4. A perfect move gets a beat of slow motion, a special sound, a buzz and bonus points.
5. Rounds build up: a warm-up, a surprise in the middle, a finale.

## Rules for the phone

1. One big instruction and only the buttons the game needs right now. Players look at the TV, so buttons are large enough to find by feel.
2. The strip at the top says what is happening ("Shake to refill", "Block!", "Perfect") in the matching colour.
3. Aim is taken from just before a flick, tap or throw. One move causes one action.
4. Touch controls exist for every game and mirror the motion: the pad is a small TV, a steering slider, a flight stick or a punch pad.
5. Waiting players always have something to do: guess the pins, call the round, pick the winner, cheer.

## Building a game

Shared pieces are in `web/js/tv/kit.js` (materials, water, terrain, weather, backdrops, people, crowds, trails) and `web/js/tv/stage3d.js` (camera, light, split screen, replay). A game is one file in `web/js/games/` that returns `update`, `onButton`, `onEvent` and `onChoice`. The seven games in `web/js/games/classic/` are the lighter canvas versions for slow TVs.
