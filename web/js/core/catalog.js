/* The 18 games: what the TV library, the game intro and the host phone show.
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
    how: ['Point the phone at the TV and tap Centre.', 'Move the blade into the red bolts to block them.', 'Purple orbs break only with a fast swing.'] },

  { id: 'glide', no: 2, title: 'Sky Glide', ink: '#12a150', cat: 'tilt', grip: 'wheel', players: [1, 6],
    tag: 'Fly a glider through rings over the islands.',
    modes: [
      { id: 'rings', name: 'Ring Run', desc: 'Every ring you pass adds time. Miss too many and you land.' },
      { id: 'stars', name: 'Star Hunt', desc: 'Collect as many stars as you can in 90 seconds.' },
      { id: 'canyon', name: 'Canyon', desc: 'A narrow canyon. One crash ends your run.' },
    ],
    how: ['Turn the phone like a wheel to bank left and right.', 'Tilt the top away to dive, toward you to climb.', 'Hold BOOST on the screen for speed.'] },

  { id: 'wheel', no: 3, title: 'Turbo Wheel', ink: '#e8341c', cat: 'tilt', grip: 'wheel', players: [1, 2],
    tag: 'Your phone is the steering wheel.',
    modes: [
      { id: 'gp', name: 'Grand Prix', desc: '3 laps against 5 rival cars.' },
      { id: 'time', name: 'Time Attack', desc: 'Beat your best lap. A ghost car drives your record.' },
      { id: 'traffic', name: 'Highway', desc: 'Endless traffic. Every car you pass scores. One crash and it ends.' },
    ],
    how: ['Turn the phone like a steering wheel.', 'Right thumb: GAS. Left thumb: BRAKE.', 'Shake the phone to fire the nitro when the bar is full.'] },

  { id: 'target', no: 4, title: 'Target Rush', ink: '#ffb000', cat: 'aim', grip: 'remote', players: [1, 6],
    tag: 'A fairground shooting gallery for everyone at once.',
    modes: [
      { id: 'carnival', name: 'Fairground', desc: '60 seconds. Gold targets score triple. Never hit the lamps.' },
      { id: 'quickdraw', name: 'Quick Draw', desc: 'One target at a time. First to hit it wins the round.' },
      { id: 'sharp', name: 'Sharpshooter', desc: 'Small, far targets. Six shots, then flick the phone up to reload.' },
    ],
    how: ['Point the phone at the TV to aim your mark.', 'Tap FIRE with your thumb.', 'Tap Centre any time your aim drifts.'] },

  { id: 'sketch', no: 5, title: 'Sky Sketch', ink: '#e4007c', cat: 'party', grip: 'remote', players: [1, 8],
    tag: 'Draw on the TV in the air. Everyone guesses.',
    modes: [
      { id: 'guess', name: 'Draw & Guess', min: 2, desc: 'One player draws, the others guess on their phones. Faster guesses score more.' },
      { id: 'copy', name: 'Copy Cat', desc: 'Trace the shape on screen. The closest copy wins.' },
    ],
    how: ['Point at the TV and hold DRAW to paint.', 'Let go to lift the pen. Use Undo if it goes wrong.', 'Guessers: tap the answer on your phone.'] },

  { id: 'spray', no: 6, title: 'Spray Wars', ink: '#12a150', cat: 'aim', grip: 'remote', players: [1, 4],
    tag: 'Cover the wall in your colour.',
    modes: [
      { id: 'turf', name: 'Turf', desc: '60 seconds. Paint over rivals. Most wall wins.' },
      { id: 'stencil', name: 'Stencil', desc: 'Fill the stencil shapes. Paint outside the lines costs points.' },
    ],
    how: ['Point at the wall and hold SPRAY.', 'When the can runs dry, shake the phone to refill it.', 'Paint over other colours to take their turf.'] },

  { id: 'beat', no: 7, title: 'Beat Slash', ink: '#ffb000', cat: 'swing', grip: 'sword', players: [1, 2],
    tag: 'Slash the blocks on the beat.',
    modes: [
      { id: 'monsoon', name: 'Monsoon', desc: 'A rolling groove at 100 beats a minute.' },
      { id: 'bazaar', name: 'Night Bazaar', desc: 'A busy dance track at 120 beats a minute.' },
      { id: 'cracker', name: 'Cracker', desc: 'A fast 140 beats a minute. For experts.' },
    ],
    how: ['Each block shows an arrow.', 'Swing the phone in that direction as the block reaches you.', 'Keep the chain going for a bigger multiplier.'] },

  { id: 'slice', no: 8, title: 'Slice Fest', ink: '#e8341c', cat: 'swing', grip: 'hand', players: [1, 4],
    tag: 'Slice the flying fruit. Never the crackers.',
    modes: [
      { id: 'classic', name: 'Classic', desc: 'Miss three fruits and the game ends.' },
      { id: 'arcade', name: 'Rush', desc: '60 seconds with freeze, frenzy and double-score fruit.' },
      { id: 'zen', name: 'Calm', desc: '90 seconds. No crackers. Just fruit.' },
    ],
    how: ['Your blade follows where the phone points.', 'Move fast through a fruit to slice it.', 'Slice several in one swing for a combo.'] },

  { id: 'runner', no: 9, title: 'Sky Sprint', ink: '#e4007c', cat: 'tilt', grip: 'remote', players: [1, 6],
    tag: 'Run the sky road. Jump, dodge and slash.',
    modes: [
      { id: 'endless', name: 'Endless', desc: 'Run as far as you can. Coins add to your score.' },
      { id: 'dash', name: '1 km Dash', desc: 'Reach 1,000 metres in the fastest time.' },
      { id: 'gauntlet', name: 'Gauntlet', desc: 'Guards everywhere. Three hearts.' },
    ],
    how: ['Twist the phone left or right to change lanes.', 'Flick the phone up to jump.', 'Swing it to slash a guard in front of you.'] },

  { id: 'tennis', no: 10, title: 'Smash Court', ink: '#12a150', cat: 'swing', grip: 'racket', players: [1, 2],
    tag: 'Swing your phone like a racket.',
    modes: [
      { id: 'match', name: 'Match', desc: 'First to 2 games. Play the computer or a friend.' },
      { id: 'rally', name: 'Rally', desc: 'Keep the rally alive as long as you can.' },
      { id: 'targets', name: 'Targets', desc: 'Hit the targets on the court for points.' },
    ],
    how: ['Your player runs to the ball by themselves.', 'Swing when the ball reaches you. Earlier pulls it, later pushes it.', 'A faster swing hits harder.'] },

  { id: 'bowl', no: 11, title: 'Strike Lane', ink: '#ffb000', cat: 'swing', grip: 'hand', players: [1, 6],
    tag: 'Bowl with a real arm swing.',
    modes: [
      { id: 'tenpin', name: '10 Frames', desc: 'A full game with strikes and spares.' },
      { id: 'quick', name: 'Quick 3', desc: 'Three frames. Fast family rounds.' },
      { id: 'spares', name: 'Spare Hunt', desc: 'Ten tricky pin setups. Clear each in one ball.' },
    ],
    how: ['Point at the arrow to aim, then hold GRIP.', 'Swing your arm back and forward, and let go of GRIP to bowl.', 'Twist your wrist as you let go to curve the ball.'] },

  { id: 'punch', no: 12, title: 'Power Punch', ink: '#e8341c', cat: 'active', grip: 'hand', players: [1, 6],
    tag: 'Punch hard, punch fast, punch first.',
    modes: [
      { id: 'power', name: 'Power', desc: 'Three punches. Your hardest one counts.' },
      { id: 'speed', name: 'Speed Bag', desc: 'Most punches in 20 seconds.' },
      { id: 'reflex', name: 'Reflex', desc: 'Punch the moment the pad lights. Too early is a foul.' },
      { id: 'spar', name: 'Sparring', desc: 'Raise the phone to block. Punch when the robot opens up.' },
    ],
    how: ['Hold the phone firmly. Use the strap if you have one.', 'Punch straight toward the TV.', 'Keep space around you.'] },

  { id: 'darts', no: 13, title: 'Bullseye', ink: '#12a150', cat: 'aim', grip: 'remote', players: [1, 6],
    tag: 'Aim, then flick the phone to throw.',
    modes: [
      { id: '301', name: '301', desc: 'Count down from 301 to exactly zero.' },
      { id: 'clock', name: 'Round the Clock', desc: 'Hit 1 to 20 in order. First to finish wins.' },
      { id: 'high', name: 'High Score', desc: 'Eight rounds of three darts. Highest total wins.' },
    ],
    how: ['Point at the board and hold AIM.', 'Flick the phone forward and let go to throw.', 'A gentle flick drops low. A hard flick flies high.'] },

  { id: 'runes', no: 14, title: 'Rune Caster', ink: '#e4007c', cat: 'aim', grip: 'remote', players: [1, 2],
    tag: 'Draw runes in the air to cast spells.',
    modes: [
      { id: 'defense', name: 'Defend', desc: 'Stop the waves before they reach the gate.' },
      { id: 'speed', name: 'Speed Cast', desc: 'Cast the shown runes as fast as you can.' },
      { id: 'duel', name: 'Duel', min: 2, desc: 'Two casters. Attack and shield.' },
    ],
    how: ['Hold CAST and draw a shape in the air, then let go.', 'Circle = ice, triangle = fire, zigzag = lightning.', 'Square = shield, V = heal.'] },

  { id: 'crew', no: 15, title: 'Star Crew', ink: '#ffb000', cat: 'party', grip: 'remote', players: [1, 4],
    tag: 'Fly one ship together. Everyone has a job.',
    modes: [
      { id: 'campaign', name: 'Mission', desc: 'Three sectors and a mothership.' },
      { id: 'endless', name: 'Endless', desc: 'Survive as long as you can.' },
      { id: 'rocks', name: 'Rock Run', desc: 'A dense asteroid field. Just survive.' },
    ],
    how: ['Pilot: turn the phone to steer.', 'Gunner: point and tap FIRE.', 'Engineer: shake to charge shields. Shield: point to cover the hull.'] },

  { id: 'hockey', no: 16, title: 'Glide Hockey', ink: '#e8341c', cat: 'aim', grip: 'remote', players: [1, 4],
    tag: 'Air hockey on the big screen.',
    modes: [
      { id: 'seven', name: 'First to 7', desc: 'Classic. First to seven goals.' },
      { id: 'timed', name: '2 Minutes', desc: 'Most goals when the clock runs out.' },
      { id: 'chaos', name: 'Chaos', desc: 'Three pucks at once.' },
    ],
    how: ['Point at your half of the table to move your mallet.', 'Move fast through the puck to hit hard.', 'One player plays the computer. Four play two against two.'] },

  { id: 'moves', no: 17, title: 'Move Master', ink: '#12a150', cat: 'party', grip: 'hand', players: [1, 8],
    tag: 'Copy the moves, but only when the Master says so.',
    modes: [
      { id: 'simon', name: 'Master Says', desc: 'Only obey when the master says so. Wrong move and you are out.' },
      { id: 'speed', name: 'Fastest', desc: 'Everyone does the move. Fastest scores most.' },
      { id: 'memory', name: 'Memory', desc: 'Watch the chain of moves, then repeat it.' },
    ],
    how: ['Moves: tilt, point up, point down, shake, punch, jump, spin, freeze.', 'Do the move as soon as you hear it.', 'Freeze means do not move at all.'] },

  { id: 'fit', no: 18, title: 'Fit Rush', ink: '#e4007c', cat: 'active', grip: 'body', players: [1, 8],
    tag: 'Squats, jumps and jacks, counted for you.',
    modes: [
      { id: 'sixty', name: '60 Seconds', desc: 'Pick an exercise. Most reps in a minute.' },
      { id: 'circuit', name: 'Circuit', desc: 'Five exercises, 30 seconds each.' },
      { id: 'race', name: 'Race to 20', desc: 'First to 20 reps wins.' },
    ],
    how: ['Squats: hold the phone to your chest with both hands.', 'Jumping jacks: hold it in one hand, arm straight.', 'The phone counts every rep.'] },
];

export const gameById = (id) => GAMES.find((g) => g.id === id);
