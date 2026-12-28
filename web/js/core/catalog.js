/* The 13 games: what the TV library, the game intro and the host phone show.
   moves = the pictures of what to do (core/moves.js; '*X' is a button), want = the quick moves the phone listens for,
   places = looks to choose from, cup = the short mode used in the Family Cup, daily = mode + score to beat.
   Game logic lives in js/games/<id>.js and is only loaded when the game starts. */

export const GRIPS = {
  sword: { name: 'Sword grip', text: 'Hold the phone upright like a sword handle, screen facing you.' },
  remote: { name: 'Remote grip', text: 'Point the top of the phone at the TV, like a TV remote.' },
  wheel: { name: 'Wheel grip', text: 'Hold the phone sideways in both hands, like a steering wheel.' },
  hand: { name: 'Free hand', text: 'Hold the phone firmly in your hand. Use the wrist strap if you have one.' },
  body: { name: 'Body', text: 'Hold the phone against your chest with both hands.' },
};

export const CATEGORIES = [
  { id: 'all', name: 'All games' },
  { id: 'swing', name: 'Swing' },
  { id: 'aim', name: 'Aim' },
  { id: 'tilt', name: 'Tilt' },
  { id: 'party', name: 'Party' },
  { id: 'active', name: 'Active' },
];

export const DIFFICULTIES = [
  { id: 'easy', name: 'Easy' },
  { id: 'normal', name: 'Normal' },
  { id: 'hard', name: 'Hard' },
];

export const GAMES = [
  { id: 'blade', no: 1, title: 'Blade Storm', ink: '#e4007c', cat: 'swing', grip: 'sword', players: [1, 4],
    tag: 'Block the drone fire with a light blade.',
    want: ['swing'], cup: 'blitz', daily: ['blitz', 6000], places: ['Temple', 'Skyport', 'Ice cave'],
    moves: [['aim', 'Move the phone: the blade goes there'], ['swing', 'Swing hard: bolts fly back at the drones'], ['aim', 'Block just as it lands: Perfect Parry']],
    modes: [
      { id: 'survival', name: 'Survival', desc: 'Three lives. New drones every wave, and a boss every fourth.' },
      { id: 'reflect', name: 'Reflect', desc: 'Aim your blocks so bolts fly back into the drones.' },
      { id: 'blitz', name: 'Blitz', desc: '60 seconds. Block as many bolts as you can.' },
    ],
    touch: 'Swipe across the pad: your blade follows your finger. Fast swipes send bolts back and break the big orange orbs.' },

  { id: 'slice', no: 2, title: 'Slice Fest', ink: '#e8341c', cat: 'swing', grip: 'hand', players: [1, 4],
    tag: 'Slice the flying fruit. Never the crackers.',
    want: ['swing'], cup: 'arcade', daily: ['arcade', 900], places: ['Orchard', 'Night market', 'Beach'],
    moves: [['aim', 'Your blade follows the phone'], ['swing', 'Sweep fast through the fruit'], ['swing', 'Three or more in one sweep: combo']],
    modes: [
      { id: 'classic', name: 'Classic', desc: 'Miss three fruits and the game ends.' },
      { id: 'arcade', name: 'Rush', desc: '60 seconds with freeze, frenzy and double-score fruit.' },
      { id: 'zen', name: 'Calm', desc: '90 seconds. No crackers. Just fruit.' },
    ],
    touch: 'The pad is a mini TV. Swipe through the fruit with your finger.' },

  { id: 'wingshot', no: 3, title: 'Wing Shot', ink: '#ffb000', cat: 'aim', grip: 'remote', players: [1, 6],
    tag: 'Birds burst from the reeds. Aim, fire, grab the power-ups.',
    want: ['up'], cup: 'frenzy', daily: ['season', 9000], places: ['Marsh at dusk', 'Mountain lake', 'Snow valley'],
    moves: [['aim', 'Point at a bird: the aim helps a little'], ['*FIRE', 'Tap FIRE'], ['up', 'Flick up to reload (Two Shells)']],
    modes: [
      { id: 'season', name: 'Open Season', desc: '75 seconds of flocks. Golden birds score big, owls cost you, power-up balloons change everything.' },
      { id: 'shells', name: 'Two Shells', desc: 'Five waves. Two shells each, then flick up to reload. Every shot has to count.' },
      { id: 'frenzy', name: 'Flock Frenzy', desc: '45 seconds of giant flocks. Chain hits without missing to build your multiplier.' },
    ],
    touch: 'Drag on the pad to aim, like a laptop trackpad. Tap FIRE. Tap RELOAD in Two Shells.' },

  { id: 'sketch', no: 4, title: 'Sky Sketch', ink: '#e4007c', cat: 'party', grip: 'remote', players: [1, 8],
    tag: 'Draw on the TV in the air. Everyone guesses.',
    want: [], cup: 'copy', daily: ['copy', 300],
    moves: [['aim', 'Point where you want to draw'], ['*DRAW', 'Hold DRAW to paint'], ['*ABC', 'Others: type or tap the answer']],
    modes: [
      { id: 'guess', name: 'Draw & Guess', min: 2, desc: 'One draws, the others type or tap the answer. Typed answers score double.' },
      { id: 'copy', name: 'Copy Cat', desc: 'Trace the shape on screen. The closest copy wins.' },
    ],
    touch: 'The pad is a mini TV. Touch and drag to draw.' },

  { id: 'spray', no: 5, title: 'Spray Wars', ink: '#12a150', cat: 'aim', grip: 'remote', players: [1, 4],
    tag: 'Cover the wall in your colour.',
    want: ['shake'], cup: 'turf', daily: ['stencil', 550], places: ['Brick alley', 'Train carriage', 'Rooftop'],
    moves: [['aim', 'Point at the wall'], ['*SPRAY', 'Hold SPRAY to paint'], ['shake', 'Shake to refill the can']],
    modes: [
      { id: 'turf', name: 'Turf', desc: '60 seconds. Paint over rivals. Most wall wins.' },
      { id: 'stencil', name: 'Stencil', desc: 'Fill the stencil shapes. Paint outside the lines costs points.' },
      { id: 'team', name: 'Team Turf', min: 2, only3d: true, desc: 'Two teams, two colours. Most wall wins.' },
    ],
    touch: 'Drag on the pad to aim, hold SPRAY. Tap REFILL when the can runs dry.' },

  { id: 'glide', no: 6, title: 'Sky Glide', ink: '#12a150', cat: 'tilt', grip: 'wheel', players: [1, 6],
    tag: 'Fly a glider through rings over the islands.',
    want: [], cup: 'stars', daily: ['stars', 400], places: ['Island morning', 'Golden evening', 'Storm front'],
    moves: [['wheel', 'Turn like a wheel to bank'], ['lean', 'Tip away to dive, toward you to climb'], ['*BOOST', 'Hold BOOST for speed']],
    modes: [
      { id: 'rings', name: 'Ring Run', desc: 'Everyone flies together. First through a ring scores double.' },
      { id: 'stars', name: 'Star Hunt', desc: 'Collect as many stars as you can in 90 seconds.' },
      { id: 'canyon', name: 'Canyon', desc: 'Race the canyon together. One crash ends your run.' },
    ],
    touch: 'Left thumb on the stick: left and right to bank, pull down to climb, push up to dive. Right thumb: BOOST.' },

  { id: 'wheel', no: 7, title: 'Turbo Wheel', ink: '#e8341c', cat: 'tilt', grip: 'wheel', players: [1, 4],
    tag: 'Your phone is the steering wheel.',
    want: ['shake'], cup: 'gp', daily: ['traffic', 1500], places: ['Green valley', 'Desert canyon', 'Night city'],
    moves: [['wheel', 'Turn the phone like a steering wheel'], ['*GAS', 'Hold GAS. BRAKE while turning to drift'], ['shake', 'Shake to use your item or nitro']],
    modes: [
      { id: 'gp', name: 'Grand Prix', desc: '3 laps, item boxes, drifting and rival cars.' },
      { id: 'time', name: 'Time Attack', desc: 'Beat your best lap. A ghost car drives your record.' },
      { id: 'traffic', name: 'Highway', desc: 'Two and a half minutes of traffic. Every car you pass scores. One crash and you are out.' },
    ],
    touch: 'Left thumb slides to steer. Right thumb: GAS, with BRAKE below. BRAKE while turning to drift. Tap USE for your item or nitro.' },

  { id: 'runner', no: 8, title: 'Sky Sprint', ink: '#e4007c', cat: 'tilt', grip: 'remote', players: [1, 6],
    tag: 'Run the sky road. Jump, dodge and slash.',
    want: ['up', 'down', 'fwd'], cup: 'dash', daily: ['endless', 900],
    moves: [['lanes', 'Point left, middle or right: that is your lane'], ['up', 'Flick up to jump'], ['down', 'Flick down to slide'], ['*SLASH', 'Tap SLASH or push forward']],
    modes: [
      { id: 'endless', name: 'Endless', desc: 'Run as far as you can. Coins add to your score.' },
      { id: 'dash', name: '1 km Dash', desc: 'Reach 1,000 metres in the fastest time.' },
      { id: 'gauntlet', name: 'Gauntlet', desc: 'Guards everywhere. Three hearts.' },
    ],
    touch: 'Swipe left or right to change lanes, swipe up to jump, down to slide, tap to slash.' },

  { id: 'hockey', no: 9, title: 'Glide Hockey', ink: '#e8341c', cat: 'aim', grip: 'remote', players: [1, 4],
    tag: 'Air hockey on the big screen.',
    want: [], cup: 'timed', daily: ['timed', 5],
    moves: [['aim', 'Your mallet follows the phone'], ['swing', 'Move fast into the puck to hit hard'], ['*POWER', 'Tap POWER when the bar is full']],
    modes: [
      { id: 'seven', name: 'First to 7', desc: 'Classic. First to seven goals.' },
      { id: 'timed', name: '2 Minutes', desc: 'Most goals when the clock runs out.' },
      { id: 'chaos', name: 'Chaos', desc: 'Three pucks at once.' },
    ],
    touch: 'Drag on the pad to move your mallet. Push fast through the puck to smash it. Tap POWER when the bar is full.' },

  { id: 'brawl', no: 10, title: 'Bumper Brawl', ink: '#4cc9ff', cat: 'party', grip: 'wheel', players: [1, 8],
    tag: 'Bumper cars on a floating arena. Shove everyone off the edge.',
    want: ['fwd', 'shake'], cup: 'crown', daily: ['crown', 40], places: ['Sky ring', 'Lava ring', 'Ice ring'],
    moves: [['wheel', 'Turn like a wheel to steer'], ['*GO', 'Hold GO to drive'], ['punch', 'Push the phone forward: DASH']],
    modes: [
      { id: 'last', name: 'Last Car Rolling', desc: 'Knock the others off. Last car on the arena wins the round. First to 3 rounds.' },
      { id: 'crown', name: 'Crown Chase', desc: 'Bump the crown off whoever holds it. Hold it longest in 90 seconds.' },
      { id: 'shrink', name: 'Meltdown', desc: 'The arena crumbles from the edges. Survive as long as you can.' },
    ],
    touch: 'Left thumb slides to steer. Right thumb: GO. Tap DASH for a shove.' },

  { id: 'bowl', no: 11, title: 'Strike Lane', ink: '#ffb000', cat: 'swing', grip: 'hand', players: [1, 6],
    tag: 'Bowl with a real arm swing.',
    want: ['swing'], cup: 'quick', daily: ['quick', 60],
    moves: [['aim', 'Point to aim the arrow'], ['*GRIP', 'Hold GRIP: your aim locks'], ['bowl', 'Swing forward and let go. Twist to curve']],
    modes: [
      { id: 'tenpin', name: '10 Frames', desc: 'A full game with strikes and spares.' },
      { id: 'quick', name: 'Quick 3', desc: 'Three frames. Fast family rounds.' },
      { id: 'spares', name: 'Spare Hunt', desc: 'Ten tricky pin setups. Clear each in one ball.' },
    ],
    touch: 'Drag to aim, then flick your finger up the pad to bowl. Flick sideways a little to curve it.' },

  { id: 'darts', no: 12, title: 'Bullseye', ink: '#12a150', cat: 'aim', grip: 'remote', players: [1, 6],
    tag: 'Aim, steady your hand, flick to throw.',
    want: ['throw'], cup: 'move', daily: ['high', 400],
    moves: [['aim', 'Point at the board'], ['*AIM', 'Hold AIM: your hand steadies'], ['throw', 'Flick forward to throw']],
    modes: [
      { id: '301', name: '301', desc: 'Count down from 301 to exactly zero.' },
      { id: 'clock', name: 'Round the Clock', desc: 'Hit 1 to 20 in order. First to finish wins.' },
      { id: 'high', name: 'High Score', desc: 'Eight rounds of three darts. Highest total wins.' },
      { id: 'move', name: 'Moving Targets', only3d: true, desc: 'Targets slide, spin and pop. 45 seconds, everyone throws at once.' },
    ],
    touch: 'Drag to aim, then flick your finger up the pad to throw. Medium speed flies straight.' },

  { id: 'punch', no: 13, title: 'Power Punch', ink: '#e8341c', cat: 'active', grip: 'hand', players: [1, 6],
    tag: 'Punch hard, punch fast, punch first.',
    want: ['fwd', 'left', 'right', 'up'], cup: 'speed', daily: ['power', 700],
    moves: [['punch', 'Punch forward: jab'], ['hook', 'Swing across: hook'], ['up', 'Punch up: uppercut'], ['guard', 'Hold BLOCK, or stand the phone up']],
    modes: [
      { id: 'power', name: 'Power', desc: 'Three punches. Your hardest one counts.' },
      { id: 'speed', name: 'Speed Bag', desc: 'Most punches in 20 seconds.' },
      { id: 'reflex', name: 'Reflex', desc: 'Punch the moment the pad lights. Too early is a foul.' },
      { id: 'spar', name: 'Sparring', desc: 'Jab, hook, uppercut and block against a trained robot.' },
      { id: 'duel', name: 'Duel', min: 2, only3d: true, desc: 'Player against player. Best of three rounds; winner stays in.' },
    ],
    touch: 'Tap the pad to punch: a sharp quick tap hits hardest. Swipe sideways for a hook, up for an uppercut. Hold BLOCK to guard.' },
];

export const gameById = (id) => GAMES.find((g) => g.id === id);

/** the challenge of the day: the same game, mode and score for the whole family */
export function daily(d = new Date()) {
  const n = Math.floor((d.getTime() - d.getTimezoneOffset() * 6e4) / 864e5), g = GAMES[(n * 5 + 3) % GAMES.length];
  return { key: n, game: g.id, mode: g.daily[0], score: g.daily[1], title: g.title, modeName: g.modes.find((m) => m.id === g.daily[0]).name };
}
