// Football rules in motion: who owns the ball, kicking, passing, tackling and goalkeeper saves.
import { PLAYER, KICK, BALL } from './config.js';
import { attackDir } from './world.js';

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

export function canKick(world, p) {
  const b = world.ball;
  if (b.owner === p) return true;
  if (b.owner) return false;
  return p.kickCd <= 0 && b.z < 22 && dist(p, b) < PLAYER.reach + 7;
}

export function kick(world, p, angle, speed, lift, kind) {
  const b = world.ball;
  b.owner = null;
  b.vx = Math.cos(angle) * speed + p.vx * 0.2;
  b.vy = Math.sin(angle) * speed + p.vy * 0.2;
  b.vz = lift; b.z = Math.max(b.z, 0.01);
  p.kickCd = KICK.cooldown; p.face = angle;
  world.lastKicker = p; world.lastKind = kind;
  world.events.push({ type: 'kick', kind, team: p.team, keeper: p.keeper, power: Math.min(1, speed / KICK.shootMax) });
}

export function shoot(world, p, angle, power) {
  if (!canKick(world, p)) return false;
  const pw = Math.max(0.25, Math.min(1, power));
  const wobble = (world.rng() - 0.5) * 2 * (0.012 + 0.05 * pw * (p.spent ? 2 : 1));
  const speed = KICK.shootMin + (KICK.shootMax - KICK.shootMin) * pw;
  const lift = KICK.liftMin + (KICK.liftMax - KICK.liftMin) * pw * pw;
  world.passTarget = null; world.lastPass = null;
  kick(world, p, angle + wobble, speed, lift, 'shot');
  return true;
}

/** Best team-mate to receive a pass in roughly the aimed direction. */
export function choosePassTarget(world, p, aim, wide = false) {
  const cone = wide ? 1.5 : 0.85;
  let best = null, bestScore = -1e9;
  for (const q of world.players) {
    if (q === p || q.team !== p.team || q.keeper) continue;
    const dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy);
    if (d < 55) continue;
    let diff = Math.abs(Math.atan2(dy, dx) - aim);
    if (diff > Math.PI) diff = Math.PI * 2 - diff;
    if (diff > cone) continue;
    let open = 80, blocked = 0;
    for (const o of world.players) {
      if (o.team === p.team) continue;
      open = Math.min(open, dist(o, q));
      const t = Math.max(0, Math.min(1, ((o.x - p.x) * dx + (o.y - p.y) * dy) / (d * d)));
      if (Math.hypot(p.x + dx * t - o.x, p.y + dy * t - o.y) < 22 && t > 0.1) blocked = 1;
    }
    const forward = (dx * attackDir(p.team)) / d;
    const score = (1 - diff / cone) * 2 + open / 80 + forward * 0.5 - Math.abs(d - 250) / 450 - blocked * 1.6;
    if (score > bestScore) { bestScore = score; best = q; }
  }
  return best ? { target: best, score: bestScore } : null;
}

export function pass(world, p, aim, forcedTarget = null) {
  if (!canKick(world, p)) return false;
  const pick = forcedTarget ? { target: forcedTarget } : choosePassTarget(world, p, aim);
  const err = (world.rng() - 0.5) * (0.04 + (p.spent ? 0.07 : 0));
  if (pick) {
    const q = pick.target, d0 = dist(p, q);
    const lead = Math.min(0.55, d0 / 600);
    const tx = q.x + q.vx * lead, ty = q.y + q.vy * lead;
    const d = Math.hypot(tx - p.x, ty - p.y);
    const speed = Math.max(KICK.passMin, Math.min(KICK.passMax, d * BALL.groundDrag + 175));
    world.passTarget = q; world.lastPass = { team: p.team, from: p };
    kick(world, p, Math.atan2(ty - p.y, tx - p.x) + err, speed, 0, 'pass');
  } else {
    world.passTarget = null; world.lastPass = null;
    kick(world, p, aim + err, 250, 0, 'pass');
  }
  return true;
}

function dispossess(world, owner, by) {
  const b = world.ball, a = Math.atan2(owner.y - by.y, owner.x - by.x) + (world.rng() - 0.5);
  b.owner = null; b.vx = Math.cos(a) * 150 + by.lungeX * 90; b.vy = Math.sin(a) * 150 + by.lungeY * 90; b.vz = 0;
  owner.kickCd = 0.55; owner.stun = Math.max(owner.stun, 0.25);
  world.passTarget = null;
  world.events.push({ type: 'tackle', team: by.team });
}

function take(world, p, speed) {
  const b = world.ball;
  if (world.lastPass && world.lastPass.from !== p) {
    world.events.push({ type: world.lastPass.team === p.team ? 'passDone' : 'intercept', team: p.team });
  }
  world.lastPass = null; world.passTarget = null;
  b.owner = p; b.vx = p.vx; b.vy = p.vy; b.vz = 0; b.z = 0;
  p.hold = 0;
  world.events.push({ type: 'touch', team: p.team, keeper: p.keeper, speed });
}

/** Decides every ball-vs-player interaction for one step. */
export function resolveContacts(world, dt) {
  const b = world.ball;
  if (world.netSide !== 0) return;
  for (const p of world.players) { p.carrying = b.owner === p; p.hold = p.carrying ? p.hold + dt : 0; }

  if (b.owner) {
    const o = b.owner;
    for (const q of world.players) {
      if (q.team === o.team) continue;
      if (q.lunge > 0 && dist(q, o) < PLAYER.radius * 2 + 10) {
        if (world.rng() < 0.55) dispossess(world, o, q);
        else { q.stun = PLAYER.lungeStun; q.lunge = 0; }
        return;
      }
      if (q.stun <= 0 && dist(q, b) < 12 && !q.keeper) {
        if (world.rng() < (o.sprinting ? 2.2 : 0.9) * dt) { dispossess(world, o, q); return; }
      }
    }
    return;
  }

  const speed = Math.hypot(b.vx, b.vy);
  let best = null, bestD = 1e9;
  for (const p of world.players) {
    if (p.kickCd > 0) continue;
    const reach = (p.keeper ? PLAYER.keeperReach : PLAYER.reach) + (p.lunge > 0 ? 7 : 0);
    const d = dist(p, b);
    if (d < reach && b.z < (p.keeper ? 40 : 16) && d < bestD) { best = p; bestD = d; }
  }
  if (!best) return;
  const limit = best.keeper ? KICK.keeperCatch : best === world.passTarget ? KICK.targetTrapLimit : KICK.trapLimit;
  if (speed <= limit) { take(world, best, speed); return; }
  const shotAtMe = world.lastKicker && world.lastKicker.team !== best.team && world.lastKind === 'shot';
  if (best.keeper) {
    if (world.rng() > 0.62) { best.kickCd = 0.25; return; } // fingertips miss it
    b.vx = -b.vx * 0.35 + (world.rng() - 0.5) * 120; b.vy = b.vy * 0.5 + (world.rng() - 0.5) * 240; b.vz = 70;
    best.kickCd = 0.4; world.lastKicker = best;
    world.events.push({ type: 'save', team: best.team, parry: true });
  } else if (shotAtMe && world.rng() < 0.4) {
    b.vx *= -0.35; b.vy = b.vy * 0.4 + (world.rng() - 0.5) * 220; b.vz = Math.max(b.vz, 60);
    best.kickCd = 0.3; world.lastKicker = best;
    world.events.push({ type: 'block', team: best.team });
  }
}

export const nearestOpponent = (world, p) => {
  let best = null, bd = 1e9;
  for (const o of world.players) {
    if (o.team === p.team) continue;
    const d = dist(o, p);
    if (d < bd) { bd = d; best = o; }
  }
  return { player: best, d: bd };
};
