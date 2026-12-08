// Draws one frame of the live scene: stands, pitch, players, ball, markers, confetti, then the HUD on top.
import { VIEW, TEAMS, SKINS } from './config.js';
import { buildFieldLayer, drawGoalFronts } from './field.js';
import { drawCrowd, drawConfetti } from './crowd.js';
import { drawHud } from './hud.js';
import { canKick } from './play.js';

const BALL_DRAW_R = 7;

function drawShadow(ctx, x, y, rx, ry, a) {
  ctx.fillStyle = `rgba(0,0,0,${a})`;
  ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
}

function drawPlayer(ctx, p, m) {
  const team = TEAMS[p.team], t = m.fxTime;
  const speed = Math.hypot(p.vx, p.vy);
  const jump = p.joy > 0 ? Math.abs(Math.sin(t * 8 + p.slot * 1.3)) * 9 : 0;
  const skin = SKINS[(p.slot + p.team * 2) % SKINS.length];
  const shirt = p.keeper ? team.keeper : team.shirt;
  drawShadow(ctx, p.x, p.y + 4, 11 - jump * 0.3, 6, 0.3 - jump * 0.012);
  ctx.save();
  ctx.translate(p.x, p.y - jump);
  ctx.scale(1.18, 1.18);
  const f = p.face, cos = Math.cos(f), sin = Math.sin(f);
  const swing = speed > 20 ? Math.sin(p.run) * 5.5 : 0;
  ctx.fillStyle = '#16181d';
  for (const s of [-1, 1]) {
    ctx.beginPath(); ctx.ellipse(cos * swing * s - sin * 4.6 * s, sin * swing * s + cos * 4.6 * s, 4.2, 2.8, f, 0, Math.PI * 2); ctx.fill();
  }
  ctx.save();
  ctx.rotate(f);
  if (p.lunge > 0) ctx.scale(1.3, 0.9);
  ctx.beginPath(); ctx.ellipse(0, 0, 7.6, 10.8, 0, 0, Math.PI * 2);
  ctx.fillStyle = shirt; ctx.fill();
  ctx.save(); ctx.clip();
  ctx.fillStyle = p.keeper ? team.glove : team.trim; ctx.fillRect(-1.8, -12, 3.6, 24);
  ctx.restore();
  ctx.lineWidth = 1.6; ctx.strokeStyle = team.dark; ctx.stroke();
  for (const s of [-1, 1]) {
    ctx.beginPath(); ctx.arc(swing * 0.4 * s, 10.8 * s, 3.3, 0, Math.PI * 2);
    ctx.fillStyle = shirt; ctx.fill(); ctx.stroke();
    if (p.keeper) { ctx.beginPath(); ctx.arc(3.2, 11.6 * s, 2.7, 0, Math.PI * 2); ctx.fillStyle = team.glove; ctx.fill(); ctx.strokeStyle = '#222'; ctx.lineWidth = 1; ctx.stroke(); }
  }
  ctx.beginPath(); ctx.arc(1.4, 0, 5.8, 0, Math.PI * 2); ctx.fillStyle = skin; ctx.fill();
  ctx.beginPath(); ctx.arc(1.4, 0, 5.8, Math.PI / 2, Math.PI * 1.5); ctx.fillStyle = team.hair; ctx.fill();
  ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.beginPath(); ctx.arc(1.4, 0, 5.8, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
  if (p.joy > 0) {
    ctx.fillStyle = skin;
    for (const s of [-1, 1]) { ctx.fillRect(s * 11 - 1.6, -16, 3.2, 12); }
  }
  ctx.restore();
}

function drawBall(ctx, b) {
  b.trail.forEach((tp, i) => {
    ctx.fillStyle = `rgba(255,255,255,${(i / b.trail.length) * 0.32})`;
    ctx.beginPath(); ctx.arc(tp.x, tp.y - tp.z, BALL_DRAW_R * (0.5 + 0.5 * i / b.trail.length), 0, Math.PI * 2); ctx.fill();
  });
  drawShadow(ctx, b.x + b.z * 0.25, b.y + 3, BALL_DRAW_R * (1 + b.z * 0.012), BALL_DRAW_R * 0.55 * (1 + b.z * 0.012), Math.max(0.1, 0.38 - b.z * 0.004));
  const by = b.y - b.z * 0.95, r = BALL_DRAW_R * (1 + b.z * 0.004);
  ctx.beginPath(); ctx.arc(b.x, by, r, 0, Math.PI * 2);
  ctx.fillStyle = '#fbfbfb'; ctx.fill();
  ctx.fillStyle = '#23262e';
  for (let k = 0; k < 3; k++) {
    const a = b.roll * 1.2 + k * 2.094;
    ctx.beginPath(); ctx.arc(b.x + Math.cos(a) * r * 0.5, by + Math.sin(a) * r * 0.5, r * 0.3, 0, Math.PI * 2); ctx.fill();
  }
  ctx.lineWidth = 1.4; ctx.strokeStyle = '#1b1d24'; ctx.beginPath(); ctx.arc(b.x, by, r, 0, Math.PI * 2); ctx.stroke();
}

function drawControlMarkers(ctx, m) {
  const p = m.controlled, t = m.fxTime;
  if (!p) return;
  ctx.strokeStyle = `rgba(255,225,74,${0.7 + 0.3 * Math.sin(t * 6)})`; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.ellipse(p.x, p.y + 4, 17, 11, 0, 0, Math.PI * 2); ctx.stroke();
  const by = p.y - 30 + Math.sin(t * 7) * 2;
  ctx.fillStyle = '#ffe14a'; ctx.strokeStyle = '#3a2e00'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(p.x - 7, by - 7); ctx.lineTo(p.x + 7, by - 7); ctx.lineTo(p.x, by + 3); ctx.closePath(); ctx.fill(); ctx.stroke();
  const w = 30, x = p.x - w / 2, y = p.y + 20;
  ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(x - 1, y - 1, w + 2, 6);
  ctx.fillStyle = p.spent ? '#ff4d4d' : p.stamina > 0.5 ? '#5be37d' : p.stamina > 0.22 ? '#ffc24a' : '#ff6b4a';
  ctx.fillRect(x, y, w * p.stamina, 4);
  if (canKick(m.world, p)) {
    const a = m.aim, d = 30 + 26 * m.charge;
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.save(); ctx.translate(p.x + Math.cos(a) * d, p.y + Math.sin(a) * d); ctx.rotate(a);
    ctx.beginPath(); ctx.moveTo(7, 0); ctx.lineTo(-4, -6); ctx.lineTo(-4, 6); ctx.closePath(); ctx.fill(); ctx.restore();
  }
  if (m.charging) {
    ctx.lineWidth = 4; ctx.strokeStyle = m.charge < 0.5 ? '#7fe0ff' : m.charge < 0.85 ? '#ffd23f' : '#ff6b3d';
    ctx.beginPath(); ctx.arc(p.x, p.y, 20, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * m.charge); ctx.stroke();
  }
}

function drawPassTarget(ctx, m) {
  const q = m.world.passTarget;
  if (!q || m.world.ball.owner) return;
  ctx.setLineDash([4, 4]); ctx.lineWidth = 2; ctx.strokeStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(q.x, q.y, 18 + Math.sin(m.fxTime * 10) * 1.5, 0, Math.PI * 2); ctx.stroke();
  ctx.setLineDash([]);
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const field = buildFieldLayer();
  return {
    draw(m, ui) {
      ctx.save();
      if (m.shake > 0) ctx.translate(Math.sin(m.fxTime * 70) * 5 * m.shake, Math.cos(m.fxTime * 63) * 4 * m.shake);
      ctx.drawImage(field, 0, 0);
      drawCrowd(ctx, m.crowd, m.fxTime);
      ctx.save();
      ctx.translate(VIEW.offX, VIEW.offY);
      drawPassTarget(ctx, m);
      const list = [...m.world.players].sort((a, b) => a.y - b.y);
      const b = m.world.ball;
      let ballDrawn = false;
      for (const p of list) {
        if (!ballDrawn && b.y < p.y - 4 && !b.owner) { drawBall(ctx, b); ballDrawn = true; }
        drawPlayer(ctx, p, m);
        if (b.owner === p) { drawBall(ctx, b); ballDrawn = true; }
      }
      if (!ballDrawn) drawBall(ctx, b);
      if (m.human && (m.state === 'play' || m.state === 'kickoff')) drawControlMarkers(ctx, m);
      ctx.restore();
      drawGoalFronts(ctx);
      drawConfetti(ctx, m.crowd);
      ctx.restore();
      drawHud(ctx, m, ui);
    },
  };
}
