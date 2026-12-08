// The stands: a few thousand spectators that bob, cheer for their own team, wave flags, plus goal confetti.
import { TEAMS, SKINS } from './config.js';
import { makeRng } from './rng.js';

const NEUTRAL = ['#8aa0b8', '#c9a96b', '#6b5b95', '#4a8f6a', '#b0b7c3', '#d7788a'];
const AREAS = [
  { x: 4, y: 92, w: 70, h: 618, home: 0.8 },
  { x: 1206, y: 92, w: 70, h: 618, home: 0.2 },
  { x: 4, y: 5, w: 1272, h: 72, home: 0.5 },
];

export function createCrowd(seed) {
  const rng = makeRng(seed);
  const people = [];
  for (const a of AREAS) {
    for (let y = a.y; y < a.y + a.h; y += 8.4) {
      for (let x = a.x; x < a.x + a.w; x += 7.2) {
        const px = x + rng() * 2, py = y + rng() * 2;
        const homeBias = a.w > 200 ? (px < 640 ? 0.75 : 0.25) : a.home;
        const r = rng();
        const team = r < 0.62 ? (rng() < homeBias ? 0 : 1) : 2;
        const shirt = team === 2 ? rng.pick(NEUTRAL) : rng() < 0.65 ? TEAMS[team].shirt : TEAMS[team].trim;
        people.push({ x: px, y: py, team, shirt, skin: rng.pick(SKINS), ph: rng() * 6.28, sp: rng() * 3, flag: rng() < 0.012 });
      }
    }
  }
  const shirtGroups = new Map(), skinGroups = new Map();
  people.forEach((p, i) => {
    if (!shirtGroups.has(p.shirt)) shirtGroups.set(p.shirt, []);
    shirtGroups.get(p.shirt).push(i);
    if (!skinGroups.has(p.skin)) skinGroups.set(p.skin, []);
    skinGroups.get(p.skin).push(i);
  });
  return {
    rng, people, shirtGroups, skinGroups, off: new Float32Array(people.length),
    exc: 0.18, cheerTeam: -1, cheerLevel: 0, confetti: [],
  };
}

export function excite(c, amount) { c.exc = Math.max(c.exc, amount); }

export function cheerGoal(c, team) {
  c.exc = 1; c.cheerTeam = team; c.cheerLevel = 1;
  const t = TEAMS[team], palette = [t.shirt, t.trim, '#ffffff', '#ffd23f'];
  for (let i = 0; i < 190; i++) {
    c.confetti.push({
      x: 120 + c.rng() * 1040, y: -10 - c.rng() * 120, vx: (c.rng() - 0.5) * 50, vy: 50 + c.rng() * 110,
      ph: c.rng() * 6.28, rot: c.rng() * 6.28, vr: (c.rng() - 0.5) * 9, color: palette[i % 4], life: 3.6 + c.rng(),
    });
  }
}

/** `pressure` (0..1) is how dangerous the play is; it lifts the crowd noise. */
export function updateCrowd(c, pressure, dt) {
  const target = 0.16 + 0.4 * pressure;
  c.exc += (target - c.exc) * Math.min(1, dt * (target > c.exc ? 4 : 0.5));
  if (c.cheerLevel > 0) { c.cheerLevel -= dt / 4.6; if (c.cheerLevel <= 0) { c.cheerLevel = 0; c.cheerTeam = -1; } }
  for (const p of c.confetti) {
    p.life -= dt; p.y += p.vy * dt; p.x += (p.vx + Math.sin(p.ph + p.life * 3) * 24) * dt; p.rot += p.vr * dt;
  }
  if (c.confetti.length) c.confetti = c.confetti.filter((p) => p.life > 0 && p.y < 760);
}

export function drawCrowd(ctx, c, t) {
  const n = c.people.length, lvl = c.cheerLevel;
  for (let i = 0; i < n; i++) {
    const p = c.people[i];
    let amp;
    if (c.cheerTeam === p.team || (c.cheerTeam >= 0 && p.team === 2)) amp = 1.5 + 7 * lvl;
    else amp = 0.5 + 3 * c.exc;
    let off = Math.abs(Math.sin(t * (5 + p.sp) + p.ph)) * amp;
    if (c.cheerTeam >= 0 && c.cheerTeam !== p.team && p.team !== 2) off = -1.6 * lvl;
    c.off[i] = off;
  }
  for (const [color, list] of c.shirtGroups) {
    ctx.fillStyle = color;
    for (const i of list) { const p = c.people[i]; ctx.fillRect(p.x - 3, p.y + 1 - c.off[i], 6, 5); }
  }
  for (const [color, list] of c.skinGroups) {
    ctx.fillStyle = color;
    for (const i of list) {
      const p = c.people[i], by = p.y - c.off[i];
      ctx.fillRect(p.x - 2, by - 3, 4, 4);
      if (lvl > 0.2 && (c.cheerTeam === p.team || p.team === 2)) { ctx.fillRect(p.x - 5, by - 6, 1.6, 6); ctx.fillRect(p.x + 3.4, by - 6, 1.6, 6); }
    }
  }
  for (let i = 0; i < n; i++) {
    const p = c.people[i];
    if (!p.flag || p.team === 2) continue;
    const by = p.y - c.off[i], w = Math.sin(t * 6 + p.ph) * 2;
    ctx.fillStyle = '#e8e8e8'; ctx.fillRect(p.x + 3, by - 15, 1.5, 15);
    ctx.fillStyle = TEAMS[p.team].shirt; ctx.fillRect(p.x + 4.5, by - 15 + w * 0.3, 10, 6);
    ctx.fillStyle = TEAMS[p.team].trim; ctx.fillRect(p.x + 4.5, by - 12 + w * 0.3, 10, 2);
  }
  if (c.exc > 0.7 || lvl > 0.3) {
    ctx.fillStyle = '#ffffff';
    const f = Math.floor(t * 10);
    for (let k = 0; k < 26; k++) {
      const h = Math.sin((f * 31 + k * 97) * 12.9898) * 43758.5453, r = h - Math.floor(h);
      const q = c.people[Math.floor(((r * 977 + k * 131) % 1) * n)] || c.people[0];
      ctx.fillRect(q.x - 1, q.y - 4, 3, 3);
    }
  }
}

export function drawConfetti(ctx, c) {
  for (const p of c.confetti) {
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
    ctx.fillStyle = p.color; ctx.fillRect(-3.5, -2, 7, 4);
    ctx.restore();
  }
}
