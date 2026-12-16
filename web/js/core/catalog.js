/* The 13 games: what the TV library, the game intro and the host phone show.
   Game logic lives in js/games/<id>.js and is only loaded when the game starts. */

export const GRIPS = {
  sword: { name: 'Sword grip', text: 'Hold the phone upright like a sword handle, screen facing you.' },
  remote: { name: 'Remote grip', text: 'Point the top of the phone at the TV, like a TV remote.' },
  wheel: { name: 'Wheel grip', text: 'Hold the phone sideways in both hands, like a steering wheel.' },
  racket: { name: 'Racket grip', text: 'Hold the phone like a racket handle, screen facing left.' },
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
  { id: 'blade', no: 1, title: 'Blade Storm', ink: '#e4007c', cat: 'swing', grip: 'sword', players: [1, 2],
    tag: 'Block the drone fire with a light blade.',
    modes: [
      { id: 'survival', name: 'Survival', desc: 'Three lives. Every wave of drones fires faster.' },
      { id: 'reflect', name: 'Reflect', desc: 'Aim your blocks so bolts fly back into the drones.' },
      { id: 'blitz', name: 'Blitz', desc: '60 seconds. Block as many bolts as you can.' },
    ],
    touch: 'Swipe across the pad: your blade follows your finger. Fast swipes break the purple orbs.',
    how: ['Point the phone at the TV and tap Centre.', 'Move the blade into the red bolts to block them.', 'Purple orbs break only with a fast swing.'] },

  { id: 'slice', no: 2, title: 'Slice Fest', ink: '#e8341c', cat: 'swing', grip: 'hand', players: [1, 4],
    tag: 'Slice the flying fruit. Never the crackers.',
    modes: [
      { id: 'classic', name: 'Classic', desc: 'Miss three fruits and the game ends.' },
      { id: 'arcade', name: 'Rush', desc: '60 seconds with freeze, frenzy and double-score fruit.' },
      { id: 'zen', name: 'Calm', desc: '90 seconds. No crackers. Just fruit.' },
    ],
    touch: 'The pad is a mini TV. Swipe through the fruit with your finger.',
    how: ['Your blade follows where the phone points.', 'Move fast through a fruit to slice it.', 'Slice several in one swing for a combo.'] },

  { id: 'wingshot', no: 3, title: 'Wing Shot', ink: '#ffb000', cat: 'aim', grip: 'remote', players: [1, 6],
    tag: 'Birds burst from the reeds. Aim, fire, grab the power-ups.',
    modes: [
      { id: 'season', name: 'Open Season', desc: '75 seconds of flocks. Golden birds score big, owls cost you, power-up balloons change everything.' },
      { id: 'shells', name: 'Two Shells', desc: 'Five waves. Two shells each, then flick up to reload. Every shot has to count.' },
      { id: 'frenzy', name: 'Flock Frenzy', desc: '45 seconds of giant flocks. Chain hits without missing to build your multiplier.' },
    ],
    touch: 'Drag on the pad to aim, like a laptop trackpad. Tap FIRE. Tap RELOAD in Two Shells.',
    how: ['Point the phone at the TV to aim your crosshair. Tap Centre if it drifts.', 'Tap FIRE. Hit several birds in a row for a combo.', 'Shoot the balloons for Rapid Fire, Spread Shot, Slow-mo and Double Points.'] },

  { id: 'sketch', no: 4, title: 'Sky Sketch', ink: '#e4007c', cat: 'party', grip: 'remote', players: [1, 8],
    tag: 'Draw on the TV in the air. Everyone guesses.',
    modes: [
      { id: 'guess', name: 'Draw & Guess', min: 2, desc: 'One player draws, the others guess on their phones. Faster guesses score more.' },
      { id: 'copy', name: 'Copy Cat', desc: 'Trace the shape on screen. The closest copy wins.' },
    ],
    touch: 'The pad is a mini TV. Touch and drag to draw.',
    how: ['Point at the TV and hold DRAW to paint.', 'Let go to lift the pen. Use Undo if it goes wrong.', 'Guessers: tap the answer on your phone.'] },

  { id: 'spray', no: 5, title: 'Spray Wars', ink: '#12a150', cat: 'aim', grip: 'remote', players: [1, 4],
    tag: 'Cover the wall in your colour.',
    modes: [
      { id: 'turf', name: 'Turf', desc: '60 seconds. Paint over rivals. Most wall wins.' },
      { id: 'stencil', name: 'Stencil', desc: 'Fill the stencil shapes. Paint outside the lines costs points.' },
    ],
    touch: 'Drag on the pad to aim, hold SPRAY. Tap REFILL when the can runs dry.',
    how: ['Point at the wall and hold SPRAY.', 'When the can runs dry, shake the phone to refill it.', 'Paint over other colours to take their turf.'] },

  { id: 'glide', no: 6, title: 'Sky Glide', ink: '#12a150', cat: 'tilt', grip: 'wheel', players: [1, 6],
    tag: 'Fly a glider through rings over the islands.',
    modes: [
      { id: 'rings', name: 'Ring Run', desc: 'Every ring you pass adds time. Miss too many and you land.' },
      { id: 'stars', name: 'Star Hunt', desc: 'Collect as many stars as you can in 90 seconds.' },
      { id: 'canyon', name: 'Canyon', desc: 'A narrow canyon. One crash ends your run.' },
    ],
    touch: 'Left thumb on the stick: left and right to bank, pull down to climb, push up to dive. Right thumb: BOOST.',
    how: ['Turn the phone like a wheel to bank left and right.', 'Tilt the top away to dive, toward you to climb.', 'Hold BOOST on the screen for speed.'] },

  { id: 'wheel', no: 7, title: 'Turbo Wheel', ink: '#e8341c', cat: 'tilt', grip: 'wheel', players: [1, 2],
    tag: 'Your phone is the steering wheel.',
    modes: [
      { id: 'gp', name: 'Grand Prix', desc: '3 laps against 5 rival cars.' },
      { id: 'time', name: 'Time Attack', desc: 'Beat your best lap. A ghost car drives your record.' },
      { id: 'traffic', name: 'Highway', desc: 'Endless traffic. Every car you pass scores. One crash and it ends.' },
    ],
    touch: 'Left thumb slides to steer. Right thumb: GAS, with BRAKE below. Tap NITRO when the bar is full.',
    how: ['Turn the phone like a steering wheel.', 'Right thumb: GAS. Left thumb: BRAKE.', 'Shake the phone to fire the nitro when the bar is full.'] },

  { id: 'runner', no: 8, title: 'Sky Sprint', ink: '#e4007c', cat: 'tilt', grip: 'remote', players: [1, 6],
    tag: 'Run the sky road. Jump, dodge and slash.',
    modes: [
      { id: 'endless', name: 'Endless', desc: 'Run as far as you can. Coins add to your score.' },
      { id: 'dash', name: '1 km Dash', desc: 'Reach 1,000 metres in the fastest time.' },
      { id: 'gauntlet', name: 'Gauntlet', desc: 'Guards everywhere. Three hearts.' },
    ],
    touch: 'Swipe left or right to change lanes, swipe up to jump, tap to slash.',
    how: ['Twist the phone left or right to change lanes.', 'Flick the phone up to jump.', 'Swing it to slash a guard in front of you.'] },

  { id: 'hockey', no: 9, title: 'Glide Hockey', ink: '#e8341c', cat: 'aim', grip: 'remote', players: [1, 4],
    tag: 'Air hockey on the big screen.',
    modes: [
      { id: 'seven', name: 'First to 7', desc: 'Classic. First to seven goals.' },
      { id: 'timed', name: '2 Minutes', desc: 'Most goals when the clock runs out.' },
      { id: 'chaos', name: 'Chaos', desc: 'Three pucks at once.' },
    ],
    touch: 'Drag on the pad to move your mallet. Push fast through the puck to smash it.',
    how: ['Point at your half of the table to move your mallet.', 'Move fast through the puck to hit hard.', 'One player plays the computer. Four play two against two.'] },

  { id: 'brawl', no: 10, title: 'Bumper Brawl', ink: '#4cc9ff', cat: 'party', grip: 'wheel', players: [1, 8],
    tag: 'Bumper cars on a floating arena. Shove everyone off the edge.',
    modes: [
      { id: 'last', name: 'Last Car Rolling', desc: 'Knock the others off. Last car on the arena wins the round. First to 3 rounds.' },
      { id: 'crown', name: 'Crown Chase', desc: 'Bump the crown off whoever holds it. Hold it longest in 90 seconds.' },
      { id: 'shrink', name: 'Meltdown', desc: 'The arena crumbles from the edges. Survive as long as you can.' },
    ],
    touch: 'Left thumb slides to steer. Right thumb: GO. Tap DASH for a shove.',
    how: ['Hold the phone like a wheel. Turn to steer.', 'Hold GO with your right thumb. Tap DASH for a big shove.', 'Bots fill in when there are only a few of you.'] },

  { id: 'bowl', no: 11, title: 'Strike Lane', ink: '#ffb000', cat: 'swing', grip: 'hand', players: [1, 6],
    tag: 'Bowl with a real arm swing.',
    modes: [
      { id: 'tenpin', name: '10 Frames', desc: 'A full game with strikes and spares.' },
      { id: 'quick', name: 'Quick 3', desc: 'Three frames. Fast family rounds.' },
      { id: 'spares', name: 'Spare Hunt', desc: 'Ten tricky pin setups. Clear each in one ball.' },
    ],
    touch: 'Drag to aim, then flick your finger up the pad to bowl. Flick sideways a little to curve it.',
    how: ['Point at the arrow to aim, then hold GRIP.', 'Swing your arm back and forward, and let go of GRIP to bowl.', 'Twist your wrist as you let go to curve the ball.'] },

  { id: 'darts', no: 12, title: 'Bullseye', ink: '#12a150', cat: 'aim', grip: 'remote', players: [1, 6],
    tag: 'Aim, then flick the phone to throw.',
    modes: [
      { id: '301', name: '301', desc: 'Count down from 301 to exactly zero.' },
      { id: 'clock', name: 'Round the Clock', desc: 'Hit 1 to 20 in order. First to finish wins.' },
      { id: 'high', name: 'High Score', desc: 'Eight rounds of three darts. Highest total wins.' },
    ],
    touch: 'Drag to aim, then flick your finger up the pad to throw. A faster flick throws higher.',
    how: ['Point at the board and hold AIM.', 'Flick the phone forward and let go to throw.', 'A gentle flick drops low. A hard flick flies high.'] },

  { id: 'punch', no: 13, title: 'Power Punch', ink: '#e8341c', cat: 'active', grip: 'hand', players: [1, 6],
    tag: 'Punch hard, punch fast, punch first.',
    modes: [
      { id: 'power', name: 'Power', desc: 'Three punches. Your hardest one counts.' },
      { id: 'speed', name: 'Speed Bag', desc: 'Most punches in 20 seconds.' },
      { id: 'reflex', name: 'Reflex', desc: 'Punch the moment the pad lights. Too early is a foul.' },
      { id: 'spar', name: 'Sparring', desc: 'Raise the phone to block. Punch when the robot opens up.' },
    ],
    touch: 'Tap the pad to punch: a sharp quick tap hits hardest. Swipe up for an uppercut.',
    how: ['Hold the phone firmly. Use the strap if you have one.', 'Punch straight toward the TV.', 'Keep space around you.'] },
];

export const gameById = (id) => GAMES.find((g) => g.id === id);
