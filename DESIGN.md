---
name: Family Arcade
description: Thirteen living-room games on the TV, played with the phones already in everyone's pocket (motion or touch).
colors:
  board: "#1c2fa8"
  board-deep: "#111d73"
  board-ink: "#0b1450"
  rani-pink: "#e4007c"
  rani-pink-deep: "#a8005b"
  marigold: "#ffb000"
  parrot-green: "#12a150"
  vermilion: "#e8341c"
  sky: "#2ec5f0"
  keyline-ink: "#111111"
  label-paper: "#f4e9d4"
  label-paper-2: "#e9dcc1"
  paper-ink: "#3a2f22"
  on-board: "#f4e9d4"
  on-board-2: "#c9cff5"
  violet: "#9a5cff"
  tangerine: "#ff7a1a"
typography:
  display:
    fontFamily: "Yatra One, Hind, serif"
    fontSize: "9.6rem"
    fontWeight: 400
    lineHeight: 1
    letterSpacing: "0.02em"
  headline:
    fontFamily: "Yatra One, Hind, serif"
    fontSize: "7.2rem"
    fontWeight: 400
    lineHeight: 1
  title:
    fontFamily: "Yatra One, Hind, serif"
    fontSize: "3.2rem"
    fontWeight: 400
    lineHeight: 1.05
  label-name:
    fontFamily: "Yatra One, Hind, serif"
    fontSize: "2.8rem"
    fontWeight: 400
    lineHeight: 1
  digit:
    fontFamily: "Yatra One, Hind, serif"
    fontSize: "4.5rem"
    fontWeight: 400
    lineHeight: 1
  body:
    fontFamily: "Hind, Segoe UI, system-ui, sans-serif"
    fontSize: "2.3rem"
    fontWeight: 500
    lineHeight: 1.38
  label:
    fontFamily: "Hind, Segoe UI, system-ui, sans-serif"
    fontSize: "2.2rem"
    fontWeight: 700
    lineHeight: 1.1
    letterSpacing: "0.1em"
  phone-body:
    fontFamily: "Hind, Segoe UI, system-ui, sans-serif"
    fontSize: "17px"
    fontWeight: 500
    lineHeight: 1.45
  phone-button:
    fontFamily: "Yatra One, Hind, serif"
    fontSize: "24px"
    fontWeight: 400
    lineHeight: 1
rounded:
  die-cut: "0px"
  medallion: "50%"
spacing:
  hairline: "0.25rem"
  keyline: "0.45rem"
  grid-row: "2.2rem"
  grid-col: "2rem"
  hud-inset: "3rem"
  stage-margin: "6rem"
  phone-gutter: "18px"
  phone-gap: "10px"
components:
  game-label:
    backgroundColor: "{colors.rani-pink}"
    textColor: "{colors.label-paper}"
    rounded: "{rounded.die-cut}"
    padding: "0.6rem"
    height: "21.6rem"
  game-label-name:
    backgroundColor: "{colors.keyline-ink}"
    textColor: "{colors.label-paper}"
    typography: "{typography.label-name}"
  game-label-lit-name:
    backgroundColor: "{colors.marigold}"
    textColor: "{colors.keyline-ink}"
  join-ticket:
    backgroundColor: "{colors.label-paper}"
    textColor: "{colors.keyline-ink}"
    rounded: "{rounded.die-cut}"
    height: "15.6rem"
  hud-chip:
    backgroundColor: "{colors.label-paper}"
    textColor: "{colors.keyline-ink}"
    rounded: "{rounded.die-cut}"
    padding: "0.5rem 0.8rem 0.5rem 0.6rem"
  digit-slot:
    backgroundColor: "{colors.keyline-ink}"
    textColor: "{colors.marigold}"
    typography: "{typography.digit}"
    width: "3.9rem"
    height: "5.8rem"
  mode-slip:
    backgroundColor: "transparent"
    textColor: "{colors.label-paper}"
    padding: "1.3rem 1.8rem"
  mode-slip-on:
    backgroundColor: "{colors.label-paper}"
    textColor: "{colors.keyline-ink}"
  player-stamp:
    backgroundColor: "{colors.label-paper}"
    textColor: "{colors.keyline-ink}"
    padding: "0.6rem 1.8rem 0.6rem 0.7rem"
  paper-sheet:
    backgroundColor: "{colors.label-paper}"
    textColor: "{colors.keyline-ink}"
    rounded: "{rounded.die-cut}"
    padding: "4rem 6rem"
  phone-press-button:
    backgroundColor: "{colors.label-paper}"
    textColor: "{colors.keyline-ink}"
    typography: "{typography.phone-button}"
    rounded: "{rounded.die-cut}"
    padding: "10px 18px"
    height: "60px"
  phone-press-button-gold:
    backgroundColor: "{colors.marigold}"
    textColor: "{colors.keyline-ink}"
  phone-trigger:
    backgroundColor: "{colors.marigold}"
    textColor: "{colors.keyline-ink}"
    typography: "{typography.phone-button}"
  phone-input:
    backgroundColor: "{colors.label-paper}"
    textColor: "{colors.keyline-ink}"
    rounded: "{rounded.die-cut}"
    height: "58px"
---

> **TV direction changed on 2026-12-11: "Night Arena".** The owner found the cracker-box print look static and cartoonish
> and asked for a premium, dynamic game UI. The TV (library, intro, HUD, results, 3D and 2D games) now follows the
> Night Arena rules below. **2026-12-12: the phone controller moved to Night Arena as well** (dark stage lit by the player's colour, Teko display type, Hind for body text, rounded 3D-press buttons, touch pads). The cracker-box sections further down are historical.
>
> **Night Arena (TV)**
> - Stage: deep night gradient `#04060d` → `#0e1630`, two slow drifting light pools, faint light motes. No halftone, no keylines.
> - Surfaces: dark panels `rgba(12,18,40,.86)`, 1px borders `rgba(255,255,255,.1–.18)`, radius 1.4–2.6rem, soft long shadows.
> - Accent: gold `#f6c453` for focus and key numbers; one jewel-tone accent per game (see `ACCENT` in `js/tv/main.js`).
> - Type: **Teko 600** (uppercase) for titles, numbers and banners; **Hind** for reading text. Solid colours only, no gradient text.
> - Icons: the game badges drawn as white line icons on the TV.
> - Motion: card lift + sheen on focus, screen cross-scale, floating intro medallion; everything honours reduced motion.
> - In-game: the 3-2-1 countdown is a small ring badge at the top centre; once play is live, banners become a slim strip
>   under the score chips. Nothing is ever stamped over the middle of the play field.
> - 3D: PBR materials, filmic tone mapping, generated studio environment, gradient sky dome, glowing lamps; no outlines or toon ramps.
> - 2D: `arena()` backdrop and `card()` panels from `js/tv/fx2d.js`; soft contact edges instead of black keylines.


# Design System: Family Arcade

## Overview

**Creative North Star: "The Cracker-Box Press"**

Every surface is a printed firecracker-box label pulled from a Sivakasi press: a deep ultramarine board under a fine halftone, a handful of flat spot inks, black keylines, and unbleached label paper. Nothing glows, blurs or floats in glass. Depth comes from ink layers printed slightly out of register, and state comes from light: only the thing you are pointing at is lit (marigold rim, a turning ray-burst behind it, a burning fuse leading to it); everything else stays printed and still.

The TV is a 192 x 108rem stage (1rem = 1/108 of screen height, 10px at 1080p) scaled whole to the set, designed for a 75-inch screen at 2 to 4 m. The phone is the hand, not the eye: px-based, huge press targets, feedback you can feel without looking. Both share one token file (`web/css/base.css`) and one art module (`web/js/core/art.js`), and the canvas and 3D games print with the same inks through `fx2d.js` and `stage3d.js`.

The world refuses the dark-glass neon game grid, soft drop shadows, gradients-as-decoration, and anything cartoony or corporate. It is festive by print, not by effects.

**Key Characteristics:**
- Ultramarine halftone board as the ground on every screen, including over the game canvases.
- Four spot inks (rani pink, marigold, parrot green, vermilion) plus black keyline and label paper.
- Square die-cut shapes with heavy black keylines; circles only for medallions, marks and lamps.
- Misregistration offsets (a solid ink plate behind the shape) instead of shadows.
- Yatra One for anything lettered; Hind for every piece of UI copy.
- Scores live in fixed black digit slots that roll like a counter.
- Every player is an ink and a shape, never an ink alone.

## Colors

A press palette: one saturated blue ground, four hot spot inks, black and paper. Every colour is flat; tints come only from halftone dots.

### Primary
- **Ultramarine Board** (#1c2fa8): the ground of every TV screen, the phone, the start page and the 2D game boards. Always carries the halftone dot (`--halftone`, 0.7rem cell on TV, 7px on phone).
- **Board Deep** (#111d73) and **Board Ink** (#0b1450): recessed wells (grip card, phone meter) and the game screen's backdrop and overlay scrim (`rgba(11,20,80,.82)`).

### Secondary (spot inks)
- **Marigold** (#ffb000): the light. The lit label rim and name band, the fuse spark, the brand lettering, digit-slot numerals, step numbers, primary phone buttons.
- **Rani Pink** (#e4007c): the misregistration plate. Offset layer behind lettering, the ticket, the sheet and the lit label. Deep variant (#a8005b) for pink-on-pink contexts.
- **Parrot Green** (#12a150): connected, good, done (network dot, ready ticks, toast plate, correct answers).
- **Vermilion** (#e8341c): lost connection, bad, wrong, the "best" rubber stamp, dial needle.
- **Sky** (#2ec5f0): a supporting game ink and player ink only; never a UI state colour.

### Neutral
- **Keyline Ink** (#111111): every border, name banner, digit slot and outline, in CSS, canvas and 3D.
- **Label Paper** (#f4e9d4): the second surface; tickets, chips, stamps, sheets, cards, phone buttons. Also the text colour on board (`--on-board`).
- **Label Paper 2** (#e9dcc1): podium steps, skin tone in grip pictograms.
- **Paper Ink** (#3a2f22): secondary text printed on paper.
- **Board Lavender** (#c9cff5): secondary text on board (`--on-board-2`).

### Player inks
Eight inks, each locked to a shape (`web/js/core/proto.js`): Rani circle, Marigold triangle, Parrot square, Sky diamond, Vermilion star, Violet (#9a5cff) hexagon, Paper plus, Tangerine (#ff7a1a) bolt. Violet and Tangerine exist only as player inks.

### Named Rules
**The Light Is State Rule.** Marigold light marks exactly one thing at a time: the focused label, the selected slip, the current turn. If two things are lit, one is wrong.

**The Ink Plus Shape Rule.** A player is always shown as their ink filled into their shape with a black keyline (`markSVG`, `drawMark`). Colour never identifies a player alone; names and shapes ride with it.

## Typography

**Display Font:** Yatra One (self-hosted woff2), falling back to Hind, serif. A Devanagari-rooted brush display face that reads like hand-cut wood type on a cracker label.
**UI Font:** Hind 400/500/600/700 (self-hosted), falling back to Segoe UI, system-ui. Plain, sturdy, readable across a room.

Yatra One is set at weight 400 only. Lettering on board is usually two-ink: marigold face with a rani-pink plate offset down-right (`.mis`), and on large banners a black stroke painted under the fill (`paint-order: stroke fill`).

### Hierarchy (TV, rem)
- **Display** (Yatra One 400, 9.6rem, line-height 1, +0.02em): the "Family Arcade" brand; pause title at 9rem; countdown numerals at 24rem and banners at 12rem.
- **Headline** (Yatra One 400, 6.6 to 7.6rem): results title, intro game name, join code (7.6rem, +0.14em).
- **Title** (Yatra One 400, 3.0 to 4.0rem): mode slips, section heads, grip card head, result names, prompts.
- **Label Name** (Yatra One 400, 2.8rem): game names on the black banner of each label.
- **Digit** (Yatra One 400, 4.4 to 4.6rem): score digits in slots and the timer face.
- **Body** (Hind 500, 2.3rem, line-height 1.38): instructions, steps, taglines.
- **Label** (Hind 700, 2.2rem, uppercase, +0.1 to +0.18em): hints, subtitles, chip status, label numbers.

### Hierarchy (phone, px)
- **Title** (Yatra One 40 to 44px), **H2** (30px), **Button** (Yatra One 24px), **Lead** (Hind 500 17px/1.45), **Small** (Hind 600 14px), **Label** (Hind 700 13px uppercase +0.14em). Trigger faces letter at 44px; count and rank numerals at 96 to 120px.

### Named Rules
**The Sofa Floor Rule.** On the TV no readable text is set below 2.2rem (22px at 1080p). Anything smaller is not read from the sofa.

**The Two Faces Rule.** Yatra One letters names, numbers and titles; Hind carries every sentence and every control label. No third face, and no system display face.

## Layout

- **TV stage:** fixed 192 x 108rem box centred and scaled with `html{font-size:min(100vh/108,100vw/192)}`; every position is absolute on that stage. Stage margins 6rem left and right; HUD insets 3rem.
- **Library:** header band 15.6rem high at top 3.6rem (brand left, join ticket right); a strict 6 x 3 grid of equal labels from top 23.2rem (columns `repeat(6,1fr)`, gaps 2.2rem rows by 2rem columns, labels 21.6rem tall); footer band 7rem high, player stamps left, host hint right.
- **Intro:** big label 52 x 76rem at left; two equal columns (gap 3.4rem) for modes and how-to; ready row 13rem high at the bottom right.
- **Game:** canvas fills the stage; HUD chips centred in a wrapping top row; starburst timer centred beneath; prompts docked bottom-centre (max 120rem wide).
- **Results:** a single paper sheet 110rem wide centred at 46% height; podium of up to three steps, then ranked rows (grid `8rem 5rem 1fr auto`).
- **Phone:** full-viewport views with 16 to 18px padding plus safe-area insets; vertical stacks with 10 to 14px gaps; footers pinned. The wheel grip is a landscape three-column layout (1fr 1.1fr 1fr); portrait shows a rotate hint.
- **Start page:** one centred paper label up to 560px wide on the board.

## Elevation & Depth

There are no blurred shadows anywhere. Depth is printing: a solid ink plate offset down-right of the shape, zero blur, as if a second colour was laid slightly out of register. Stacking is keyline over plate over board.

**Shadow Vocabulary**
- **Lettering plate** (`text-shadow: var(--mis) var(--mis) 0 var(--pink)`, 0.25 to 1rem on TV): two-ink lettering.
- **Label plate** (`box-shadow: .7rem .7rem 0 var(--pink)` on the ticket; `1.2rem 1.2rem 0 var(--pink)` on sheets, big intro label and pause card; `.6rem .6rem 0` on prompts and toasts): the paper object sits on a pink plate. On a pink label the plate turns marigold.
- **Player plate** (`box-shadow: .45rem .45rem 0 var(--pc)`): a HUD chip printed over its player's ink.
- **Ink plate** (`5px 5px 0 var(--ink)` on phone press buttons, `.8rem .8rem 0 var(--ink)` on podium steps): a black base under a paper face. Pressing seats the face onto the plate (`translate(4px,4px)`, plate shrinks to 1px).
- **Light** (marigold `outline` at 0.5rem or a `0 0 0 .4rem` gold ring): the only non-offset ring, reserved for focus and turn.

In 3D, materials are banded toon ink (`MeshToonMaterial` with a 3-step nearest ramp) with back-face black outlines; lamps are flat printed discs with a keyline (`printLamp`); confetti is hard-edged printed chips. Additive glow sprites are reserved for things that are active or being hit.

### Named Rules
**The Misregistration Rule.** Every offset is a solid colour with zero blur, offset down-right. A blurred shadow is never part of this world.

**The Printed Light Rule.** Glow is earned: only a live, active or hit object may glow (marigold lit label, additive sprites on hits). Ambient lighting, lamps and confetti are printed flat.

## Shapes

- **Die-cut squares:** every container (labels, tickets, chips, slips, sheets, buttons, inputs) has square corners (0 radius) and a black keyline: 0.45rem on labels and tickets, 0.6rem on the big label, sheets and cards, 0.35rem on chips and stamps; 3 to 5px on the phone.
- **Inner rule:** labels and sheets carry a second, thinner rule inset from the keyline (0.25rem paper rule on labels, 0.25rem ink rule inset 1rem on the results sheet, 2px inset 8px on the start page), the way a cracker label frames its art.
- **Circles:** reserved for medallions (paper disc with keyline holding a badge), player marks, status dots, the phone centre button, round triggers and the wheel dial.
- **Starburst rosette:** a 24-point burst with a black keyline and a centre disc (`starburstSVG`), used for the brand, the timer, podium ranks and the boot screen.
- **Perforation:** dashed keylines mark tear lines (ticket stub, empty stamp slot, result row separators).
- **The fuse:** a dashed black path with a marigold dashed core running to the lit label, ending in a stepped spark.

## Components

### Game Label (signature)
A die-cut box label in the game's ink: 0.45rem black keyline, 0.6rem ink margin, an inner paper rule, a light halftone over the ink, a black "No." tab top-left and player-count tab top-right, a 10.8rem paper medallion holding the two-ink badge, and the name on a full-width black banner. **Lit:** lifts 1.1rem and scales 1.07, marigold outline, pink plate (marigold on pink labels), name banner turns marigold with black text, a spinning ray-burst sits behind it and the fuse burns to it. **Unavailable:** greyscale 0.55, brightness 0.7. **Chosen:** bursts out (scale 1.6, fade) into the game.

### Join Ticket
Paper ticket with a 0.45rem keyline and pink plate; a QR stub separated by a dashed perforation, then the instruction, the 4-letter code in Yatra One with wide tracking, and a network dot (green ok, vermilion bad).

### HUD Chip and Digit Slots
Paper chip, 0.35rem keyline, the player's ink as its plate, mark at 4.4rem, name in Hind 700 2.6rem, status line (green good, red bad). The score is a row of black slots (3.9 x 5.8rem) with marigold Yatra One numerals; leading zeros print dark brown; a changed digit rolls in from above (0.35s). **Turn:** chip drops 0.8rem with a marigold ring. **Out:** 38% opacity.

### Starburst Timer
13rem rosette behind a Yatra One count; small label beneath. On the last seconds it kicks (scale 1.18, rotate 8deg).

### Mode Slips and Difficulty Strip
Outlined paper-rule slips on the board, Yatra One name over Hind description. **On:** fills with paper, slides 1rem right with a marigold tab plate on its left edge. **Off:** 40% opacity. Difficulty is a single outlined strip with the active cell filled paper.

### Player Stamp
Paper stamp with keyline, mark and name; stamps in (from scale 1.5, -6deg). Host carries a crown; ready players carry a green tick disc at the corner; away players fade to 45%. Empty slots are dashed paper outlines.

### Paper Sheets and Cards
Results sheet, pause card and prompts are paper on a pink plate with heavy keylines. The results sheet adds an inset ink rule, podium steps in Label Paper 2 with a top band in the player's ink and a rosette rank, and a rotated vermilion "best" rubber stamp.

### Banners and Countdown
Huge Yatra One lettering with a black stroke under a marigold fill and a pink plate, stamped in from scale 1.8. Good banners shift to mint, bad banners to paper on a vermilion plate.

### Phone Press Buttons
Paper face, 4px keyline, 5px black ink plate, Yatra One 24px, minimum 60px tall. Gold, pink, green and red variants. **Pressed:** face seats onto the plate. **Disabled:** 45% opacity. Triggers are the same object at full width in the player's own ink (`--me`), lettered at 44px, optionally round.

### Phone Inputs
58px paper field, 4px keyline, no radius, Hind 600 22px. **Focus:** a 3px marigold ring. Errors print as a vermilion slip with a keyline.

### Icons and Badges
UI icons are 24-unit stroked line glyphs (2.5 stroke, round caps) in `currentColor`. Game badges are 64-unit authored two-ink drawings with black keylines; grip pictograms are 160 x 120 scenes of hands holding a phone with motion arrows.

## Do's and Don'ts

### Do:
- **Do** start every screen on the Ultramarine Board (#1c2fa8) with the halftone dot, including a halftone layer over game canvases (55% opacity).
- **Do** give every container a black keyline and square corners (0 radius); reserve circles for medallions, marks, dots and dials.
- **Do** make depth with a solid offset ink plate (zero blur, down-right), pink behind paper objects, black behind press buttons.
- **Do** light exactly one thing with marigold (#ffb000): the focused label, slip or turn.
- **Do** show every player as their ink in their shape with a keyline, plus their name.
- **Do** put scores in fixed black digit slots with marigold Yatra One numerals that roll on change.
- **Do** keep TV text at 2.2rem or larger, and size everything in rem on the 192 x 108rem stage.
- **Do** honour reduced motion: stop rotating bursts, the fuse burn, the spark and entry animations (`prefers-reduced-motion` and the `calm` class).

### Don't:
- **Don't** use blurred box-shadows, glass, backdrop blur or neon glows on interface chrome.
- **Don't** let anything but an active or hit object glow; lamps and confetti are printed flat.
- **Don't** round the corners of labels, chips, buttons or inputs.
- **Don't** tell players apart by colour alone.
- **Don't** set a sentence in Yatra One or a title in Hind, and don't add a third typeface.
- **Don't** use Sky, Violet or Tangerine as interface state colours; they are player and game inks.
- **Don't** add gradients as decoration; tone comes from halftone dots only.
