# Family Arcade

Thirteen living-room games for the TV. Everyone plays with their own phone: swing it, aim it and steer it, or switch to on-screen touch controls.
The TV shows the game; each phone is a motion controller (up to 8 players). No app is needed on the phones; they use Chrome.

Built for a Sony Bravia 3 (Google TV) and Android phones such as the vivo V40 Pro.

**Play now:** https://j-family-arcade.netlify.app/ (open `tv.html` on the TV, or scan its QR code with each phone)

**Backup link (GitHub Pages):** https://jagadish030.github.io/Family-Arcade/

## What is in this folder

| Path | What it is |
|---|---|
| `web/` | The whole game as a static website. `index.html` (start page), `tv.html` (the TV), `play.html` (the phone controller). |
| `web/js/games/` | One file per game. |
| `android/` | The Google TV app: a full-screen wrapper that carries the TV half of the game inside it. |
| `dist/FamilyArcade-TV.apk` | The built TV app, ready to install. |
| `tools/serve.js` | A test server for this PC. `tools/make-icons.js` redraws the icons. |

## 1. Put the website online (once)

The phones open the game in Chrome, so `web/` must be on an **https** website. Either:

- **Netlify** (easiest): sign in at app.netlify.com, choose *Add new site → Deploy manually*, and drag the `web` folder onto the page. You get an address like `https://something.netlify.app`.
- **GitHub Pages**: put the contents of `web/` in a repository and turn on Pages for it.

## 2. Put the app on the TV (once)

1. On the PC, build the app with your website address baked in, so the QR code works from the first start:
   ```powershell
   .\android\build.ps1 -Site "https://something.netlify.app"
   ```
   (Without `-Site` the TV learns the address from the first phone that joins by typing the code.)
2. Copy `dist\FamilyArcade-TV.apk` to the TV. The simplest way is the **Send Files to TV** app (on the Play Store for both the phone/PC side and the TV). A USB stick and a file manager also work.
3. On the TV, allow installing it: *Settings → System → About* (or *Privacy → Security & restrictions*) → *Unknown sources* → turn on for the file manager you used.
4. Open the APK on the TV and install it. **Family Arcade** appears with the other apps.

No TV app? Open `https://something.netlify.app/tv.html` in the TV's browser, or on a laptop connected to the TV with HDMI.

## 3. Play

1. Open Family Arcade on the TV. It shows all 13 games and a ticket in the corner with a **QR code** and a **4-letter code**.
2. On each phone, scan the QR code with the camera (or open the website and type the code). Type a name.
3. The first phone to join is the **host**: it picks the game, mode and difficulty. The others see what is coming.
4. Before a game, everyone points their phone at the TV and taps **Centre**. Tap it again any time aim drifts.
5. Phones can drop out and come back: the game pauses and continues where it stopped, with the same colour and score.

**TV remote:** arrows move, OK picks and starts, Back pauses or goes back. Back twice on the game list closes the app.

### Phone tips
- Use Chrome. The first time, Chrome asks to allow motion sensors: allow it.
- Keep the phone's screen on and the app in front; the controller asks the phone not to sleep.
- Swinging and punching games: hold the phone firmly, ideally with a wrist strap, and keep clear of the TV and other people.
- If aim feels too fast or slow, change **Aim speed** in the phone's settings (the gear on the game list).
- **Motion or Touch:** every player picks their own controls (game intro screen, settings, or the chip in the top bar during a game). Touch gives a trackpad, a steering slider, a flight stick or swipe controls, depending on the game.
- Aiming works like a TV air-mouse: turn the phone and the cursor follows. Tap **Centre** if it drifts. Steering has a small dead zone and needs about 35° of turn for full lock.

## The games

| No. | Game | Players | How you play (motion) | Touch | Modes |
|---|---|---|---|---|---|
| 1 | Blade Storm | 1–2 | Sweep the phone to move a light blade into drone bolts; a red laser shows where each shot lands; swing hard to fire bolts back | Finger is the blade | Survival · Reflect · Blitz |
| 2 | Slice Fest | 1–4 | Sweep fast through flying fruit; golden fruit +50; never the firecrackers | Swipe on the pad | Classic · Rush · Calm |
| 3 | Wing Shot | 1–6 | Birds burst from the reeds at dusk: aim and fire; golden birds, protected owls, geese formations, power-up balloons | Trackpad + FIRE | Open Season · Two Shells · Flock Frenzy |
| 4 | Sky Sketch | 1–8 | Draw on the TV, everyone else guesses on their phones | Draw with your finger | Draw & Guess · Copy Cat |
| 5 | Spray Wars | 1–4 | Spray the wall in your colour; grab paint bombs and wide nozzles; shake to refill | Trackpad + REFILL | Turf · Stencil |
| 6 | Sky Glide | 1–6 | Fly a sailplane through rings; a chevron points to the next one | Flight stick | Ring Run · Star Hunt · Canyon |
| 7 | Turbo Wheel | 1–2 | Steer like a wheel, with gentle corner assist on Easy/Normal | Steering slider | Grand Prix · Time Attack · Highway |
| 8 | Sky Sprint | 1–6 | Twist to change lanes, flick up to jump, swing to slash | Swipes | Endless · 1 km Dash · Gauntlet |
| 9 | Glide Hockey | 1–4 | Air hockey; your mallet follows your aim | Finger is the mallet | First to 7 · 2 Minutes · Chaos |
| 10 | Bumper Brawl | 1–8 | Bumper cars on a floating arena; shove everyone off; bots fill in | Steering slider + GO/DASH | Last Car Rolling · Crown Chase · Meltdown |
| 11 | Strike Lane | 1–6 | Hold GRIP, swing, let go; twist to curve | Drag to aim, flick up | 10 Frames · Quick 3 · Spare Hunt |
| 12 | Bullseye | 1–6 | Hold AIM, flick to throw | Drag to aim, flick up | 301 · Round the Clock · High Score |
| 13 | Power Punch | 1–6 | Punch toward the TV | Tap or swipe the pad | Power · Speed Bag · Reflex · Sparring |

## Testing on this PC

```powershell
node tools\serve.js 8090
```
Then open `http://localhost:8090/tv.html?local` in one tab and `http://localhost:8090/play.html?local&sim` in another (add `&auto&name=Ravi` to join straight away). In the phone simulator, the mouse on the pad aims and keys stand in for gestures (S swing, F punch or throw, U/D flick, J jump, K shake, P spin, R rep, Z/C twist, Q/E steer, W/X lean). `?local` links the tabs inside the browser, with no internet.

## How it works

- Phones and TV connect peer-to-peer with WebRTC (PeerJS for the handshake). The TV is `kinarc-tv-<code>`.
- Each phone sends a 16-number motion packet about 60 times a second (orientation, aim point, roll, steering, rotation speed) on an unreliable channel, and buttons and gestures (swing, flick, jump, shake, spin, exercise reps) on a reliable one.
- 3D games use three.js; 2D games draw to a canvas. Music and sound effects are synthesised, so there are no audio files.
- Inside the TV app the page is served from `https://appassets.androidplatform.net/web/`, so it counts as a secure page. The app adds the TV's own text-to-speech voice for the announcer and handles the Back key.

## Credits

Fonts: Yatra One and Hind (SIL Open Font License, see `web/fonts/`). Libraries: three.js (MIT), PeerJS (MIT), QRCode.js (MIT).
All game names, art and music are original to this project.

## Credits

Sky Glide uses "UNDERPOLY: Free Sailplane Glider" by UNDERPOLY Project (CC BY 4.0). Sky lighting comes from Poly Haven (CC0). Full list: `web/CREDITS.txt`.
