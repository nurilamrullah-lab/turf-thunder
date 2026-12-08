// The physical world: players, the ball (with height), boards, posts and the goal nets.
import { PITCH, GOAL, PLAYER, BALL, FORMATION } from './config.js';

const W = PITCH.w, H = PITCH.h;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export const attackDir = (team) => (team === 0 ? 1 : -1);
/** x measured from a team's own goal line (own goal = 0, opponent goal = W). Self-inverse. */
export const toAttackX = (team, x) => (team === 0 ? x : W - x);
export function formationSpot(team, slot) {
  const f = FORMATION[slot];
  return { x: toAttackX(team, f.x * W), y: f.y * H };
}
export function turnToward(cur, target, maxStep) {
  let d = target - cur;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return cur + clamp(d, -maxStep, maxStep);
}

export function createWorld(rng) {
  const players = [];
  for (let team = 0; team < 2; team++) {
    FORMATION.forEach((f, slot) => {
      const s = formationSpot(team, slot);
      players.push({
        team, slot, role: f.role, keeper: f.role === 'GK', number: f.num,
        x: s.x, y: s.y, vx: 0, vy: 0, face: team === 0 ? 0 : Math.PI,
        stamina: 1, spent: false, sprinting: false, carrying: false, hold: 0,
        kickCd: 0, lunge: 0, lungeCd: 0, lungeX: 0, lungeY: 0, stun: 0, run: 0, joy: 0, sad: 0,
      });
    });
  }
  return {
    rng, players, events: [], passTarget: null, lastKicker: null, lastPass: null, netSide: 0,
    ball: { x: W / 2, y: H / 2, z: 0, vx: 0, vy: 0, vz: 0, owner: null, roll: 0, trail: [] },
  };
}

export function startLunge(p, dx, dy) {
  if (p.keeper || p.lungeCd > 0 || p.lunge > 0 || p.stun > 0) return false;
  const len = Math.hypot(dx, dy) || 1;
  p.lunge = PLAYER.lungeTime; p.lungeCd = PLAYER.lungeCooldown;
  p.lungeX = dx / len; p.lungeY = dy / len;
  return true;
}

/** Moves one player toward an intent (ix, iy in -1..1); handles stamina, lunges and stuns. */
export function movePlayer(p, ix, iy, sprintWish, dt) {
  p.kickCd = Math.max(0, p.kickCd - dt);
  p.lungeCd = Math.max(0, p.lungeCd - dt);
  let tvx = 0, tvy = 0, moving = false;
  p.sprinting = false;
  if (p.stun > 0) {
    p.stun -= dt;
  } else if (p.lunge > 0) {
    p.lunge -= dt;
    const k = 0.35 + 0.65 * Math.max(0, p.lunge / PLAYER.lungeTime);
    tvx = p.lungeX * PLAYER.lungeSpeed * k; tvy = p.lungeY * PLAYER.lungeSpeed * k;
    if (p.lunge <= 0) p.stun = PLAYER.lungeStun * 0.5;
  } else {
    const len = Math.hypot(ix, iy);
    if (len > 0.04) {
      moving = true;
      const mag = Math.min(1, len);
      p.sprinting = sprintWish && !p.keeper && !p.spent && p.stamina > 0 && mag > 0.3;
      let top = p.keeper ? PLAYER.keeperSpeed : p.sprinting ? PLAYER.sprint : PLAYER.walk;
      if (p.carrying) top *= PLAYER.carryPenalty;
      tvx = (ix / len) * top * mag; tvy = (iy / len) * top * mag;
    }
  }
  if (p.sprinting) {
    p.stamina -= PLAYER.drain * dt;
    if (p.stamina <= 0) { p.stamina = 0; p.spent = true; }
  } else {
    p.stamina = Math.min(1, p.stamina + (moving ? PLAYER.regenMoving : PLAYER.regen) * dt);
    if (p.spent && p.stamina >= PLAYER.recover) p.spent = false;
  }
  let ax = tvx - p.vx, ay = tvy - p.vy;
  const m = Math.hypot(ax, ay), lim = PLAYER.accel * dt;
  if (m > lim) { ax *= lim / m; ay *= lim / m; }
  p.vx += ax; p.vy += ay;
  p.x = clamp(p.x + p.vx * dt, 7, W - 7);
  p.y = clamp(p.y + p.vy * dt, 7, H - 7);
  const sp = Math.hypot(p.vx, p.vy);
  if (sp > 25) p.face = turnToward(p.face, Math.atan2(p.vy, p.vx), 13 * dt);
  p.run += sp * dt * 0.045;
}

export function separatePlayers(world) {
  const ps = world.players, min = PLAYER.radius * 2 - 2;
  for (let i = 0; i < ps.length; i++) {
    for (let j = i + 1; j < ps.length; j++) {
      const a = ps[i], b = ps[j];
      const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
      if (d > 0.001 && d < min) {
        const push = (min - d) / 2, nx = dx / d, ny = dy / d;
        a.x -= nx * push; a.y -= ny * push; b.x += nx * push; b.y += ny * push;
      }
    }
  }
}

function pushTrail(b, fast) {
  if (fast) { b.trail.push({ x: b.x, y: b.y, z: b.z }); if (b.trail.length > 9) b.trail.shift(); } else if (b.trail.length) b.trail.shift();
}

function hitPost(world, b, px, py) {
  const dx = b.x - px, dy = b.y - py, d = Math.hypot(dx, dy), r = BALL.radius + GOAL.postR;
  if (d >= r || d < 0.001 || b.z > GOAL.crossbar + 6) return;
  const nx = dx / d, ny = dy / d, vn = b.vx * nx + b.vy * ny;
  b.x = px + nx * r; b.y = py + ny * r;
  if (vn < 0) {
    b.vx -= 1.75 * vn * nx; b.vy -= 1.75 * vn * ny;
    world.events.push({ type: 'post', v: -vn });
  }
}

/** Advances the ball one step. Emits events: bounce, board, post, goal. */
export function stepBall(world, dt) {
  const b = world.ball, R = BALL.radius;
  if (b.owner) {
    const o = b.owner, off = BALL.ownerOffset + (o.sprinting ? 4 : 0);
    const k = Math.min(1, 16 * dt);
    b.x += (o.x + Math.cos(o.face) * off - b.x) * k;
    b.y += (o.y + Math.sin(o.face) * off - b.y) * k;
    b.x = clamp(b.x, R, W - R); b.y = clamp(b.y, R, H - R);
    b.z = 0; b.vx = o.vx; b.vy = o.vy; b.vz = 0;
    b.roll += Math.hypot(b.vx, b.vy) * dt / R;
    pushTrail(b, false);
    return;
  }
  b.vz -= BALL.gravity * dt;
  b.z += b.vz * dt;
  if (b.z < 0) {
    b.z = 0;
    if (b.vz < -70) world.events.push({ type: 'bounce', v: -b.vz });
    b.vz = -b.vz * BALL.bounce;
    if (b.vz < 40) b.vz = 0;
  }
  const f = Math.exp(-(b.z > 0 ? BALL.airDrag : BALL.groundDrag) * dt);
  b.vx *= f; b.vy *= f;
  if (b.z === 0 && Math.hypot(b.vx, b.vy) < BALL.stop) { b.vx = 0; b.vy = 0; }
  b.x += b.vx * dt; b.y += b.vy * dt;
  const sp = Math.hypot(b.vx, b.vy);
  b.roll += sp * dt / R;

  if (world.netSide !== 0) { stepInsideNet(world, b); pushTrail(b, false); return; }

  for (const gy of [H / 2 - GOAL.mouth / 2, H / 2 + GOAL.mouth / 2]) { hitPost(world, b, 0, gy); hitPost(world, b, W, gy); }
  const inMouth = Math.abs(b.y - H / 2) < GOAL.mouth / 2 - R * 0.5;
  for (const side of [-1, 1]) {
    const past = side < 0 ? b.x < 0 : b.x > W;
    if (past && inMouth && b.z < GOAL.crossbar) {
      world.netSide = side;
      world.events.push({ type: 'goal', team: side < 0 ? 1 : 0, speed: sp });
      return;
    }
    const over = side < 0 ? b.x < R : b.x > W - R;
    if (over) {
      b.x = side < 0 ? R : W - R;
      if (side < 0 ? b.vx < 0 : b.vx > 0) { b.vx = -b.vx * 0.6; world.events.push({ type: inMouth ? 'post' : 'board', v: sp }); }
    }
  }
  if (b.y < R) { b.y = R; if (b.vy < 0) { b.vy = -b.vy * 0.62; world.events.push({ type: 'board', v: sp }); } }
  if (b.y > H - R) { b.y = H - R; if (b.vy > 0) { b.vy = -b.vy * 0.62; world.events.push({ type: 'board', v: sp }); } }
  pushTrail(b, sp > 230);
}

function stepInsideNet(world, b) {
  const R = BALL.radius, side = world.netSide;
  const lo = H / 2 - GOAL.mouth / 2 + R, hi = H / 2 + GOAL.mouth / 2 - R;
  if (b.y < lo) { b.y = lo; b.vy = Math.abs(b.vy) * 0.3; }
  if (b.y > hi) { b.y = hi; b.vy = -Math.abs(b.vy) * 0.3; }
  if (side < 0) {
    if (b.x < -GOAL.depth + R) { b.x = -GOAL.depth + R; b.vx = Math.abs(b.vx) * 0.2; }
    if (b.x > -2) { b.x = -2; b.vx = -Math.abs(b.vx) * 0.3; }
  } else {
    if (b.x > W + GOAL.depth - R) { b.x = W + GOAL.depth - R; b.vx = -Math.abs(b.vx) * 0.2; }
    if (b.x < W + 2) { b.x = W + 2; b.vx = Math.abs(b.vx) * 0.3; }
  }
  if (b.z > 46) { b.z = 46; b.vz = -Math.abs(b.vz) * 0.2; }
}
