// The match state machine: title -> kickoff -> play -> goal -> (halftime) -> ... -> fulltime. Owns score, clock and stats.
import { PITCH, MATCH, TEAMS, AI_SKILL, GOAL } from './config.js';
import { makeRng } from './rng.js';
import { createWorld, formationSpot, toAttackX, attackDir, movePlayer, separatePlayers, stepBall, startLunge } from './world.js';
import { shoot, pass, resolveContacts } from './play.js';
import { planTeam, aiIntent } from './ai.js';
import { humanIntent } from './controls.js';
import { createCrowd, updateCrowd, excite, cheerGoal } from './crowd.js';

const W = PITCH.w, H = PITCH.h;
const freshStats = () => ({ shots: [0, 0], passes: [0, 0], passesDone: [0, 0], tackles: [0, 0], possession: [0, 0] });

export function createMatch(seed) {
  const rng = makeRng(seed);
  const m = {
    seed, rng, world: createWorld(rng), crowd: createCrowd(seed + 7), fx: makeRng(seed + 13),
    state: 'title', timer: 0, clock: 0, half: 1, score: [0, 0], stats: freshStats(),
    human: false, controlled: null, switchCd: 0, charging: false, charge: 0, aim: 0,
    banner: null, shake: 0, fxTime: 0, outbox: [], kickoffTeam: 0, scorer: null, targets: new Map(),
  };
  placeForKickoff(m, 0, true);
  return m;
}

export function clockText(m) {
  const t = Math.min(m.clock, MATCH.seconds);
  const mm = Math.floor(t), ss = Math.floor((t - mm) * 60);
  return `${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
}

function kickoffSpot(team, slot, kicking) {
  const dir = attackDir(team), s = formationSpot(team, slot);
  if (slot === 4) return kicking ? { x: W / 2 - dir * 12, y: H / 2 } : { x: W / 2 - dir * 112, y: H / 2 };
  const ax = Math.min(toAttackX(team, s.x), W / 2 - 28);
  return { x: toAttackX(team, ax), y: s.y };
}

function placeForKickoff(m, team, snap) {
  const w = m.world;
  m.kickoffTeam = team; w.netSide = 0; w.passTarget = null; w.lastPass = null;
  for (const p of w.players) {
    const t = kickoffSpot(p.team, p.slot, p.team === team);
    m.targets.set(p, t);
    if (snap) { p.x = t.x; p.y = t.y; p.vx = p.vy = 0; p.face = p.team === 0 ? 0 : Math.PI; }
    p.joy = 0; p.sad = 0; p.lunge = 0; p.stun = 0; p.kickCd = 0;
  }
  const kicker = w.players.find((p) => p.team === team && p.slot === 4);
  const b = w.ball;
  b.x = W / 2; b.y = H / 2; b.z = 0; b.vx = b.vy = b.vz = 0; b.trail.length = 0;
  b.owner = kicker; kicker.carrying = true; kicker.hold = 0;
  if (m.human) m.controlled = team === 0 ? kicker : w.players.find((p) => p.team === 0 && p.slot === 4);
}

export function startMatch(m, human) {
  m.world = createWorld(m.rng);
  m.score = [0, 0]; m.clock = 0; m.half = 1; m.stats = freshStats(); m.human = human;
  m.crowd.confetti.length = 0; m.crowd.cheerLevel = 0; m.crowd.cheerTeam = -1;
  m.controlled = null; m.charging = false; m.charge = 0;
  placeForKickoff(m, 0, true);
  beginKickoff(m);
}

function beginKickoff(m) {
  m.state = 'kickoff'; m.timer = MATCH.kickoffWait;
  m.banner = { text: 'KICK OFF', sub: m.clock === 0 ? TEAMS[0].name + ' vs ' + TEAMS[1].name : '', age: 0, dur: MATCH.kickoffWait };
  m.outbox.push({ type: 'crowdRise' });
}

function pickControlled(m) {
  const w = m.world, b = w.ball, cur = m.controlled;
  if (b.owner && b.owner.team === 0 && !b.owner.keeper) return b.owner;
  if (w.passTarget && w.passTarget.team === 0 && !w.passTarget.keeper) return w.passTarget;
  const px = b.x + b.vx * 0.2, py = b.y + b.vy * 0.2;
  let best = null, bd = 1e9;
  for (const p of w.players) {
    if (p.team !== 0 || p.keeper) continue;
    const d = Math.hypot(p.x - px, p.y - py);
    if (d < bd) { bd = d; best = p; }
  }
  if (cur && !cur.keeper && (best === cur || m.switchCd > 0 || Math.hypot(cur.x - px, cur.y - py) < bd + 28)) return cur;
  m.switchCd = 0.3;
  return best;
}

function applyIntent(w, p, it) {
  if (it.act === 'lunge') startLunge(p, Math.cos(it.aim), Math.sin(it.aim));
  else if (it.act === 'shoot') shoot(w, p, it.aim, it.power);
  else if (it.act === 'pass') pass(w, p, it.aim, it.target);
}

function simulate(m, input, dt) {
  const w = m.world;
  if (m.human) {
    m.switchCd = Math.max(0, m.switchCd - dt);
    m.controlled = pickControlled(m);
  }
  const plans = [planTeam(w, 0, m.human ? m.controlled : null), planTeam(w, 1, null)];
  for (const p of w.players) {
    const it = m.human && p === m.controlled ? humanIntent(m, input, dt) : aiIntent(w, p, plans[p.team], AI_SKILL[p.team], dt);
    applyIntent(w, p, it);
    movePlayer(p, it.dx, it.dy, it.sprint, dt);
  }
  separatePlayers(w);
  stepBall(w, dt);
  resolveContacts(w, dt);
  if (w.ball.owner) m.stats.possession[w.ball.owner.team] += dt;
}

function handleEvents(m) {
  const w = m.world, c = m.crowd;
  for (const e of w.events) {
    switch (e.type) {
      case 'kick':
        if (e.kind === 'shot' && !e.keeper) { m.stats.shots[e.team]++; if (e.power > 0.55) excite(c, 0.55); }
        if (e.kind === 'pass' && !e.keeper) m.stats.passes[e.team]++;
        m.outbox.push(e); break;
      case 'passDone': m.stats.passesDone[e.team]++; break;
      case 'tackle': m.stats.tackles[e.team]++; m.outbox.push(e); break;
      case 'save': excite(c, 0.62); m.outbox.push(e); break;
      case 'post': excite(c, 0.85); m.outbox.push(e); break;
      case 'touch': if (e.keeper && e.speed > 230) { excite(c, 0.6); m.outbox.push({ type: 'save', team: e.team }); } break;
      case 'goal': if (m.state === 'play') onGoal(m, e.team); break;
      default: m.outbox.push(e);
    }
  }
  w.events.length = 0;
}

function onGoal(m, team) {
  const w = m.world;
  let scorer = w.lastKicker && w.lastKicker.team === team && !w.lastKicker.keeper ? w.lastKicker : null;
  if (!scorer) scorer = w.players.find((p) => p.team === team && p.slot === 4);
  m.score[team]++; m.scorer = scorer; m.state = 'goal'; m.timer = MATCH.goalWait; m.shake = 1;
  m.banner = { text: 'GOAL!', sub: `${TEAMS[team].name}  #${scorer.number}  ${clockText(m)}`, age: 0, dur: MATCH.goalWait, team };
  for (const p of w.players) { p.joy = p.team === team ? 1 : 0; p.sad = p.team === team ? 0 : 1; }
  w.ball.owner = null; m.charging = false;
  cheerGoal(m.crowd, team);
  m.outbox.push({ type: 'goal', team });
}

function celebrate(m, dt) {
  const w = m.world, team = m.scorer.team, dir = attackDir(team);
  const cx = dir > 0 ? W - 44 : 44, cy = m.scorer.y < H / 2 ? 46 : H - 46;
  for (const p of w.players) {
    let tx = p.x, ty = p.y;
    if (p.team === team) {
      if (p === m.scorer) { tx = cx; ty = cy; } else {
        const a = p.slot * 1.7 + 0.5; tx = m.scorer.x + Math.cos(a) * 34; ty = m.scorer.y + Math.sin(a) * 34;
      }
    }
    const dx = tx - p.x, dy = ty - p.y, d = Math.hypot(dx, dy);
    movePlayer(p, d > 14 ? dx / d : 0, d > 14 ? dy / d : 0, d > 160, dt);
  }
  separatePlayers(w);
  stepBall(w, dt);
}

function glideToKickoff(m, dt) {
  const w = m.world;
  for (const p of w.players) {
    const t = m.targets.get(p), dx = t.x - p.x, dy = t.y - p.y, d = Math.hypot(dx, dy);
    if (d > 1) { const s = Math.min(d, 360 * dt); p.x += (dx / d) * s; p.y += (dy / d) * s; p.face = Math.atan2(dy, dx); }
    p.vx = p.vy = 0; p.run += d > 1 ? 0.3 : 0;
    if (d <= 1) p.face = p.team === 0 ? 0 : Math.PI;
  }
  const k = w.ball.owner; w.ball.x = k.x + Math.cos(k.face) * 15; w.ball.y = k.y;
}

function pressureNearGoal(m) {
  const b = m.world.ball, d = Math.min(b.x, W - b.x);
  return Math.max(0, 1 - d / 260) * (Math.abs(b.y - H / 2) < GOAL.mouth ? 1 : 0.5);
}

/** One fixed simulation step. `input` supplies key state (use NO_INPUT for scripted play). */
export function stepMatch(m, input, dt) {
  m.fxTime += dt;
  const start = input.take('start');
  if (m.banner) { m.banner.age += dt; if (m.banner.age > m.banner.dur) m.banner = null; }
  m.shake = Math.max(0, m.shake - dt * 1.6);
  switch (m.state) {
    case 'title':
      if (start) { startMatch(m, true); input.clearEdges(); }
      break;
    case 'kickoff':
      glideToKickoff(m, dt);
      m.timer -= dt;
      if (m.timer <= 0) {
        for (const p of m.world.players) { const t = m.targets.get(p); p.x = t.x; p.y = t.y; }
        m.state = 'play'; m.banner = null; m.outbox.push({ type: 'whistle' }); input.clearEdges();
      }
      break;
    case 'play':
      simulate(m, input, dt);
      m.clock += dt;
      handleEvents(m);
      if (m.state === 'play' && m.half === 1 && m.clock >= MATCH.halfAt) {
        m.state = 'halftime'; m.timer = MATCH.halftimeWait; m.charging = false;
        m.banner = { text: 'HALF TIME', sub: `${m.score[0]} - ${m.score[1]}`, age: 0, dur: MATCH.halftimeWait };
        m.outbox.push({ type: 'whistle' });
      } else if (m.state === 'play' && m.clock >= MATCH.seconds) endMatch(m);
      break;
    case 'goal':
      celebrate(m, dt);
      handleEvents(m);
      m.timer -= dt;
      if (m.timer <= 0) {
        if (m.clock >= MATCH.seconds) endMatch(m);
        else { placeForKickoff(m, 1 - m.scorer.team, false); beginKickoff(m); }
      }
      break;
    case 'halftime':
      m.timer -= dt;
      if (m.timer <= 0) { m.half = 2; placeForKickoff(m, 1, false); beginKickoff(m); }
      break;
    case 'fulltime':
      m.timer -= dt;
      if (start && m.timer < 0) { startMatch(m, true); input.clearEdges(); }
      break;
  }
  updateCrowd(m.crowd, m.state === 'play' ? pressureNearGoal(m) : 0.12, dt);
}

function endMatch(m) {
  m.clock = MATCH.seconds; m.state = 'fulltime'; m.timer = 1.4; m.charging = false;
  m.banner = null; m.world.ball.owner = null;
  for (const p of m.world.players) { p.vx = p.vy = 0; }
  excite(m.crowd, 0.9);
  m.outbox.push({ type: 'fulltime' });
}

/** Runs the simulation without a player (used by the ?shot= presets and automatic mode). */
export function fastForward(m, input, seconds, dt = MATCH.step) {
  for (let t = 0; t < seconds; t += dt) stepMatch(m, input, dt);
  m.outbox.length = 0;
}
