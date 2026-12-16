# Family Arcade

Eighteen living-room games for the TV. Everyone plays with their own phone: swing it, aim it, steer it, move with it.
The TV shows the game; each phone is a motion controller (up to 8 players). No app is needed on the phones; they use Chrome.

Built for a Sony Bravia 3 (Google TV) and Android phones such as the vivo V40 Pro.

**Play now:** https://j-family-arcade.netlify.app/ (open `tv.html` on the TV, or scan its QR code with each phone)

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

1. Open Family Arcade on the TV. It shows all 18 games and a ticket in the corner with a **QR code** and a **4-letter code**.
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

## The games

| No. | Game | Grip | Players | How you play | Modes |
|---|---|---|---|---|---|
| 1 | Blade Storm | Sword | 1–2 | Block drone bolts with a light blade; a fast swing breaks purple orbs | Survival · Reflect · Blitz |
| 2 | Sky Glide | Wheel | 1–6, taking turns | Bank and dive a glider through rings and stars | Ring Run · Star Hunt · Canyon |
| 3 | Turbo Wheel | Wheel | 1–2, split screen | Steer like a wheel, GAS and BRAKE thumbs, shake for nitro | Grand Prix · Time Attack (ghost car) · Highway |
| 4 | Target Rush | Remote | 1–6 | Point and fire at a fairground shooting booth | Fairground · Quick Draw · Sharpshooter |
| 5 | Sky Sketch | Remote | 1–8 | Draw in the air; everyone else guesses on their phone | Draw & Guess · Copy Cat |
| 6 | Spray Wars | Remote | 1–4 | Spray paint the wall, shake to refill | Turf · Stencil |
| 7 | Beat Slash | Sword | 1–2 | Slash blocks in the arrow's direction, on the beat | Monsoon · Night Bazaar · Cracker |
| 8 | Slice Fest | Hand | 1–4 | Sweep through fruit; never slice the firecrackers | Classic · Rush · Calm |
| 9 | Sky Sprint | Remote | 1–6 | Twist to change lanes, flick up to jump, swing to slash | Endless · 1 km Dash · Gauntlet |
| 10 | Smash Court | Racket | 1–2 | Swing at the right moment; timing aims, swing speed is power | Match · Rally · Targets |
| 11 | Strike Lane | Hand | 1–6, taking turns | Hold GRIP, swing your arm, let go; twist to curve | 10 Frames · Quick 3 · Spare Hunt |
| 12 | Power Punch | Hand | 1–6 | Punch toward the TV | Power · Speed Bag · Reflex · Sparring |
| 13 | Bullseye | Remote | 1–6, taking turns | Hold AIM, flick forward to throw | 301 · Round the Clock · High Score |
| 14 | Rune Caster | Remote | 1–2 | Hold CAST and draw a rune in the air | Defend · Speed Cast · Duel |
| 15 | Star Crew | Remote | 1–4, together | One ship, everyone has a job: pilot, gunner, engineer, shield | Mission · Endless · Rock Run |
| 16 | Glide Hockey | Remote | 1–4 | Point to move your mallet | First to 7 · 2 Minutes · Chaos |
| 17 | Move Master | Hand | 1–8 | Point up, tilt, shake, punch, jump, spin, freeze, but only when told | Master Says · Fastest · Memory |
| 18 | Fit Rush | Body | 1–8 | The phone counts squats, jacks, high knees, punches and jumps | 60 Seconds · Circuit · Race to 20 |

The numbers match the labels on the TV. They cover games 1, 2, 3, 5, 8, 9, 10, 11, 12, 13, 17, 18, 21, 26, 29, 30, 32 and 36 from the original idea list.

Difficulty (Easy, Normal, Hard) changes speed, timing windows and how clever the computer is.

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
