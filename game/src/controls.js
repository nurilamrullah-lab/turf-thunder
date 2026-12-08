// Turns keyboard/mouse input into an intent for the player the human is steering.
import { VIEW, KICK } from './config.js';
import { canKick } from './play.js';

export function humanIntent(match, input, dt) {
  const w = match.world, p = match.controlled;
  const it = { dx: 0, dy: 0, sprint: false, act: null, aim: p.face, power: 0, target: null };
  let dx = (input.held('right') ? 1 : 0) - (input.held('left') ? 1 : 0);
  let dy = (input.held('down') ? 1 : 0) - (input.held('up') ? 1 : 0);
  const len = Math.hypot(dx, dy);
  if (len > 1) { dx /= len; dy /= len; }
  it.dx = dx; it.dy = dy; it.sprint = input.held('sprint');

  let aim = len > 0 ? Math.atan2(dy, dx) : p.face;
  if (input.mouseActive()) {
    const mx = input.mouse.x - VIEW.offX, my = input.mouse.y - VIEW.offY;
    if (Math.hypot(mx - p.x, my - p.y) > 24) aim = Math.atan2(my - p.y, mx - p.x);
  }
  it.aim = aim; match.aim = aim;

  const kickable = canKick(w, p);
  if (input.take('shootPress')) {
    if (kickable) { match.charging = true; match.charge = 0; } else {
      const foe = w.ball.owner && w.ball.owner.team !== p.team ? w.ball.owner : null;
      const near = foe && Math.hypot(foe.x - p.x, foe.y - p.y) < 90;
      it.act = 'lunge';
      it.aim = near ? Math.atan2(foe.y - p.y, foe.x - p.x) : (len > 0 ? Math.atan2(dy, dx) : p.face);
    }
  }
  if (match.charging) {
    if (!kickable) match.charging = false;
    else if (input.held('shoot')) match.charge = Math.min(1, match.charge + KICK.chargeRate * dt);
  }
  if (input.take('shootRelease') && match.charging) {
    it.act = 'shoot'; it.power = Math.max(0.3, match.charge); match.charging = false; match.charge = 0;
  }
  if (input.take('pass') && kickable) { it.act = 'pass'; match.charging = false; match.charge = 0; }
  return it;
}
