/* Wire format between phone and TV.
   Motion stream: 16 float32 values (64 bytes) sent ~60 times a second on the unreliable 'ka-fast' channel.
   Everything else is JSON on the reliable 'ka-ctl' channel. */
export const PK = {
  SEQ: 0,   // packet counter
  BTN: 1,   // pressed buttons bitmask (bit i = layout button i)
  FX: 2, FY: 3, FZ: 4, // direction the top edge of the phone points, in TV space (x right, y up, -z toward the TV), yaw-centred
  PX: 5, PY: 6,        // pointer on the TV: -1..1 is the screen edge (can go beyond), y up
  ROLL: 7,  // twist around the top edge (remote grip), radians, + = clockwise
  STEER: 8, // wheel angle around the screen normal (wheel grip), radians, + = turn right
  LEAN: 9,  // tilt toward/away in wheel grip relative to the centred pose, radians, + = top away (dive)
  UX: 10, UY: 11, UZ: 12, // "up" in phone coordinates (gravity direction), unit
  ROT: 13,  // rotation speed, degrees / second
  LIN: 14,  // linear acceleration without gravity, m/s^2
  EN: 15,   // shake energy (smoothed), m/s^2
};
export const PK_LEN = 16;

export const TV_PREFIX = 'kinarc-tv-';
export const CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const PROTO_VERSION = 1;

/* Each player owns an ink AND a shape, so players are never told apart by colour alone. */
export const PLAYER_COLORS = [
  { name: 'Rani', hex: '#e4007c', fg: '#f4e9d4', shape: 'circle' },
  { name: 'Marigold', hex: '#ffb000', fg: '#111111', shape: 'triangle' },
  { name: 'Parrot', hex: '#12a150', fg: '#111111', shape: 'square' },
  { name: 'Sky', hex: '#2ec5f0', fg: '#111111', shape: 'diamond' },
  { name: 'Vermilion', hex: '#e8341c', fg: '#f4e9d4', shape: 'star' },
  { name: 'Violet', hex: '#9a5cff', fg: '#111111', shape: 'hexagon' },
  { name: 'Paper', hex: '#f4e9d4', fg: '#111111', shape: 'plus' },
  { name: 'Tangerine', hex: '#ff7a1a', fg: '#111111', shape: 'bolt' },
];
export const MAX_PLAYERS = 8;
