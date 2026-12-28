/* Finishes you unlock by playing: they change your blade, ball, car, gloves, suit and trails. */
export const STYLES = [
  { name: 'Classic', lvl: 1, rough: .35, metal: .25, coat: .8, glow: 0 },
  { name: 'Matte', lvl: 2, rough: .85, metal: .05, coat: 0, glow: 0 },
  { name: 'Metal', lvl: 3, rough: .24, metal: .95, coat: .4, glow: 0 },
  { name: 'Neon', lvl: 5, rough: .4, metal: .1, coat: .3, glow: .75 },
  { name: 'Chrome', lvl: 7, rough: .06, metal: 1, coat: 1, glow: 0, color: '#dfe5ee', trail: '#dff2ff' },
  { name: 'Ember', lvl: 9, rough: .5, metal: .4, coat: .3, glow: .35, color: '#ff5a1f', trail: '#ff8a3a' },
  { name: 'Ice', lvl: 12, rough: .08, metal: .15, coat: 1, glow: .15, color: '#9fe6ff', trail: '#a8efff' },
  { name: 'Gold', lvl: 15, rough: .18, metal: 1, coat: .6, glow: .05, color: '#ffc64a', trail: '#ffd97a' },
];
export const levelOf = (xp) => Math.floor(Math.sqrt((xp || 0) / 50)) + 1;
export const xpFor = (lvl) => (lvl - 1) * (lvl - 1) * 50;
