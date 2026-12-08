// Computer players: a per-team plan each step, then one intent per player (move, sprint, shoot/pass/lunge).
import { PITCH, GOAL, PLAYER } from './config.js';
import { attackDir, toAttackX, formationSpot } from './world.js';
import { choosePassTarget, nearestOpponent } from './play.js';

const W = PITCH.w, H = PITCH.h;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const blank = () => ({ dx: 0, dy: 0, sprint: false, act: null, aim: 0, power: 0, target: null });

/** Shared facts for one team this step; `skip` is the human-controlled player, left out of the chase order. */
export function planTeam(world, team, skip) {
  const b = world.ball, owner = b.owner;
  const px = b.x + b.vx * 0.22, py = b.y + b.vy * 0.22;
  const order = world.players
    .filter((p) => p.team === team && !p.keeper && p !== skip)
    .sort((a, c) => Math.hypot(a.x - px, a.y - py) - Math.hypot(c.x - px, c.y - py));
  return {
    team, dir: attackDir(team), owner, px, py, order,
    mine: !!owner && owner.team === team, theirs: !!owner && owner.team !== team,
    keeper: world.players.find((p) => p.team === team && p.keeper),
  };
}

function seek(it, p, tx, ty, sprintFrom = 150) {
  const dx = tx - p.x, dy = ty - p.y, d = Math.hypot(dx, dy);
  if (d < 4) return it;
  const k = Math.min(1, d / 28);
  it.dx = (dx / d) * k; it.dy = (dy / d) * k;
  it.sprint = d > sprintFrom && p.stamina > 0.35;
  return it;
}

function spaceFromMates(world, p, it) {
  for (const q of world.players) {
    if (q === p || q.team !== p.team || q.keeper) continue;
    const d = dist(p, q);
    if (d < 40 && d > 0.1) { it.dx += ((p.x - q.x) / d) * 0.6; it.dy += ((p.y - q.y) / d) * 0.6; }
  }
}

function carrierIntent(world, p, plan, skill) {
  const it = blank(), dir = plan.dir, gx = dir > 0 ? W : 0;
  const goalDist = Math.hypot(gx - p.x, H / 2 - p.y);
  const near = nearestOpponent(world, p);
  const keeper = world.players.find((q) => q.team !== p.team && q.keeper);
  const range = (p.role === 'FWD' ? 300 : 255) * (0.9 + 0.1 * skill);
  if (p.hold > 0.15 && goalDist < range) {
    const side = keeper.y > H / 2 ? -1 : 1;
    const ty = H / 2 + side * (GOAL.mouth / 2 - 16) + (world.rng() - 0.5) * 34 * (1.5 - skill);
    it.act = 'shoot'; it.aim = Math.atan2(ty - p.y, gx - p.x); it.power = 0.72 + world.rng() * 0.28;
    return it;
  }
  const aimGoal = Math.atan2(H / 2 - p.y, gx - p.x);
  if ((near.d < 58 && p.hold > 0.35) || p.hold > 1.8) {
    const pick = choosePassTarget(world, p, aimGoal, true);
    if (pick && pick.score > (p.hold > 1.8 ? -2 : 0.3)) {
      it.act = 'pass'; it.target = pick.target; it.aim = Math.atan2(pick.target.y - p.y, pick.target.x - p.x);
      return it;
    }
  }
  let vx = gx - p.x, vy = (H / 2 - p.y) * 0.6;
  const n = Math.hypot(vx, vy) || 1; vx /= n; vy /= n;
  for (const o of world.players) {
    if (o.team === p.team) continue;
    const d = dist(o, p);
    if (d < 80 && d > 0.1) { const w = (80 - d) / 80 * 1.7; vx += ((p.x - o.x) / d) * w; vy += ((p.y - o.y) / d) * w; }
  }
  it.dx = vx; it.dy = vy;
  it.sprint = p.stamina > 0.45 && near.d > 40;
  return it;
}

function chaseIntent(world, p, plan, skill, dt) {
  const it = blank(), carrier = plan.owner;
  if (plan.theirs) {
    const tx = carrier.x + carrier.vx * 0.18, ty = carrier.y + carrier.vy * 0.18;
    seek(it, p, tx, ty, 60);
    it.sprint = p.stamina > 0.2;
    if (dist(p, carrier) < 34 && p.lungeCd <= 0 && p.stun <= 0 && world.rng() < 1.1 * dt * skill) {
      it.act = 'lunge'; it.aim = Math.atan2(carrier.y - p.y, carrier.x - p.x);
    }
  } else {
    seek(it, p, plan.px, plan.py, 40);
    it.sprint = p.stamina > 0.15;
  }
  return it;
}

function supportIntent(world, p, plan) {
  const it = blank(), b = world.ball, home = formationSpot(p.team, p.slot);
  const bax = toAttackX(p.team, b.x);
  let ax = toAttackX(p.team, home.x), y = home.y;
  if (p.role === 'FWD') ax = clamp(Math.max(ax, bax + 90), 0, W - 70);
  else if (p.role === 'WING') ax = clamp(bax + 45, 140, W - 90);
  else ax = clamp(bax - 120, 100, W * 0.6);
  if (p.role === 'WING') y = home.y < H / 2 ? H * 0.2 : H * 0.8;
  if (p.role === 'FWD') y = clamp(b.y > H / 2 ? H * 0.38 : H * 0.62, 60, H - 60);
  const c = plan.owner;
  if (Math.hypot(toAttackX(p.team, c.x) - ax, c.y - y) < 80) y += (y < c.y ? -1 : 1) * 60;
  seek(it, p, toAttackX(p.team, ax), clamp(y, 30, H - 30), 120);
  spaceFromMates(world, p, it);
  return it;
}

function defendIntent(world, p, plan) {
  const it = blank(), b = world.ball, home = formationSpot(p.team, p.slot);
  const bax = toAttackX(p.team, b.x);
  let ax;
  if (p.role === 'DEF') ax = clamp(bax - 90, 90, 380);
  else if (p.role === 'WING') ax = clamp(bax - 60, 150, 520);
  else ax = clamp(bax - 30, 250, 620);
  let y = home.y + (b.y - home.y) * 0.5;
  if (plan.order[1] === p && plan.theirs) {
    const c = plan.owner, gx = plan.dir > 0 ? 0 : W;
    const vx = gx - c.x, vy = H / 2 - c.y, n = Math.hypot(vx, vy) || 1;
    seek(it, p, c.x + (vx / n) * 75, c.y + (vy / n) * 75, 100);
    return it;
  }
  seek(it, p, toAttackX(p.team, ax), clamp(y, 30, H - 30), 120);
  spaceFromMates(world, p, it);
  return it;
}

function keeperIntent(world, p, plan) {
  const it = blank(), b = world.ball, dir = plan.dir, gx = dir > 0 ? 0 : W;
  if (p.carrying) {
    if (p.hold > 1.0) {
      const aim = dir > 0 ? 0 : Math.PI;
      const pick = choosePassTarget(world, p, aim, true);
      if (pick) { it.act = 'pass'; it.target = pick.target; it.aim = Math.atan2(pick.target.y - p.y, pick.target.x - p.x); }
      else { it.act = 'shoot'; it.aim = aim + (world.rng() - 0.5) * 0.6; it.power = 0.7; }
    }
    return it;
  }
  const sp = Math.hypot(b.vx, b.vy), dGoal = Math.abs(b.x - gx);
  const incoming = !b.owner && sp > 170 && b.vx * dir < 0;
  const boxHalf = GOAL.mouth / 2 + 8;
  if (incoming && b.z < 70) {
    const t = Math.max(0, (gx - b.x) / b.vx);
    const yPred = clamp(b.y + b.vy * t, H / 2 - boxHalf, H / 2 + boxHalf);
    seek(it, p, gx + dir * 14, yPred, 0); it.sprint = false;
    return it;
  }
  const loose = !b.owner && sp < 190 && dGoal < 150 && Math.abs(b.y - H / 2) < 175;
  if (loose && dist(p, b) < 125) {
    let closer = false;
    for (const o of world.players) if (o.team !== p.team && dist(o, b) + 8 < dist(p, b)) closer = true;
    if (!closer) { seek(it, p, b.x, b.y, 0); return it; }
  }
  const out = clamp((Math.hypot(b.x - gx, b.y - H / 2) - 200) / 28, 0, 28);
  const hot = plan.theirs && dGoal < 260 ? 18 : 0;
  const ty = clamp(H / 2 + (b.y - H / 2) * clamp(110 / Math.max(70, dGoal), 0.14, 0.55), H / 2 - boxHalf + 6, H / 2 + boxHalf - 6);
  seek(it, p, gx + dir * (20 + out + hot), ty, 0);
  return it;
}

export function aiIntent(world, p, plan, skill, dt) {
  if (p.keeper) return keeperIntent(world, p, plan);
  if (p.carrying) return carrierIntent(world, p, plan, skill);
  if (plan.mine) return supportIntent(world, p, plan);
  const chasing = plan.order[0] === p || world.passTarget === p ||
    (plan.order[1] === p && plan.theirs && dist(p, plan.owner) < 70);
  if (chasing) return chaseIntent(world, p, plan, skill, dt);
  return defendIntent(world, p, plan);
}
