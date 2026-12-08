// Every tunable number and every team/formation definition lives here.
export const PITCH = { w: 1000, h: 600 };
// Canvas size and where the pitch's top-left corner sits on it.
export const VIEW = { w: 1280, h: 720, offX: 140, offY: 96 };
export const GOAL = { mouth: 176, depth: 46, crossbar: 34, postR: 3.6 };
export const BOX = { penaltyW: 150, penaltyH: 330, sixW: 56, sixH: 170, spotX: 105, circleR: 80 };
export const MATCH = { seconds: 90, halfAt: 45, kickoffWait: 1.7, goalWait: 3.7, halftimeWait: 2.6, step: 1 / 60 };
export const PLAYER = {
  radius: 11, walk: 138, sprint: 202, accel: 800, keeperSpeed: 160,
  drain: 0.33, regen: 0.17, regenMoving: 0.07, recover: 0.28,
  lungeSpeed: 320, lungeTime: 0.28, lungeCooldown: 1.0, lungeStun: 0.6,
  reach: 21, keeperReach: 26, carryPenalty: 0.94,
};
export const BALL = { radius: 5.5, gravity: 560, bounce: 0.5, groundDrag: 1.05, airDrag: 0.12, stop: 6, ownerOffset: 15 };
export const KICK = {
  shootMin: 300, shootMax: 640, liftMin: 35, liftMax: 150, chargeRate: 1.5, cooldown: 0.32,
  passMin: 210, passMax: 560, trapLimit: 330, targetTrapLimit: 420, keeperCatch: 350,
};
export const TEAMS = [
  { id: 'home', name: 'Cobalt Foxes', short: 'CFX', shirt: '#2f5bff', trim: '#ffd23f', dark: '#13236b', keeper: '#ff4fa3', glove: '#fff0f7', hair: '#2b1b12' },
  { id: 'away', name: 'Ember Owls', short: 'EOW', shirt: '#ff5a2c', trim: '#fff4e0', dark: '#5a1608', keeper: '#18d6d6', glove: '#e8ffff', hair: '#e6d3a3' },
];
// x is the fraction of pitch length measured from the team's own goal line.
export const FORMATION = [
  { role: 'GK', x: 0.035, y: 0.5, num: 1 },
  { role: 'DEF', x: 0.2, y: 0.5, num: 4 },
  { role: 'WING', x: 0.4, y: 0.2, num: 7 },
  { role: 'WING', x: 0.4, y: 0.8, num: 11 },
  { role: 'FWD', x: 0.55, y: 0.5, num: 9 },
];
export const SKINS = ['#f1c9a0', '#c98f63', '#8a5a3b', '#e5b88a', '#6b432a'];
export const AI_SKILL = [1.0, 0.9]; // [home teammates, away opponents]
