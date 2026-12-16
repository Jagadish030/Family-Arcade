# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack
delegated: static HTML/CSS/JS with ES modules, no build step (three.js for 3D, PeerJS/WebRTC for phone-to-TV). Hosted as a static site (Netlify, with GitHub Pages as backup); the TV runs it inside a small Google TV app (WebView wrapper) built the same way as the owner's earlier "Dodge the X v2" project. Chosen because it is proven on this family's exact devices.

## Users
Mostly adults (teens and grown-ups) in one household in India, playing together in the living room. One person's phone is the "host" and picks games; everyone else joins by scanning a QR code on the TV. Phones: Android (owner uses a vivo V40 Pro; most of the family is on Android). TV: Sony Bravia 3 (Google TV).

## Product Purpose
Family Arcade turns each person's Android phone into a motion controller (sword, pointer, wheel, racket, paint can, dart) for 13 games shown on the TV. Success: someone opens the TV app, people scan and are playing within a minute, and nothing interrupts play: no lag spikes, no dropped players, no confusing screens.

## Positioning
No console, no extra hardware: the phones already in everyone's pocket are the controllers, with real motion (orientation, swing speed, punches, jumps) instead of on-screen buttons. A private, all-in-one collection for this household.

## Operating Context
Living room, viewed from 2-4 m on a 4K TV; phones held in hand while moving, often not looked at. TV remote available but the host phone should be able to drive menus. Wi-Fi shared by TV and phones. Sessions of 15-60 minutes, players rotating in and out.

## Capabilities and Constraints
- 13 games: Blade Storm, Slice Fest, Wing Shot (bird shooting), Sky Sketch, Spray Wars, Sky Glide, Turbo Wheel, Sky Sprint, Glide Hockey, Bumper Brawl, Strike Lane, Bullseye, Power Punch. Each game has several modes. Every game plays with motion or with touch controls; each player chooses.
- Phone page needs HTTPS for motion sensors. The TV app needs no browser.
- The TV GPU is modest: graphics must adapt to hold a smooth frame rate.
- Up to 8 players connected; per-game player limits.
- Mostly adults, so timing can be tight and scoring competitive, but every game keeps an easier difficulty.
- English only, including an Indian-English announcer voice on the TV.

## Brand Commitments
Name: **Family Arcade** (TV, phone and Google TV app). Original names, characters and art only; no imitation of existing games or brands (the inspiration video was a commercial game, which is not copied).

## Evidence on Hand
No real photos, logos, testimonials or music. All sound is synthesised in the browser; all art is drawn in code. Do not invent ratings, press or download numbers.

## Product Principles
1. Zero disturbance: reconnects, pauses and recentering happen by themselves or with one tap.
2. The TV is for watching, the phone is for doing: the TV must read from across the room; the phone must be usable without looking.
3. Every game should feel different in the hand: a different grip, motion and way to win.
4. Fast to start: scan, pick, play.

## Accessibility & Inclusion
Large type readable at 3 m; never rely on colour alone to tell players apart (names and shapes too); a reduced-motion setting for camera shake and flashes; easy difficulty in every game.
