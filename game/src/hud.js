// Everything drawn flat on the screen: scoreboard, clock, stamina/power panel, banners, title and full-time screens.
import { VIEW, TEAMS, MATCH } from './config.js';
import { clockText } from './match.js';

const FONT = 'system-ui, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}

function label(ctx, str, x, y, size, color, align = 'center', weight = 'bold', outline = null) {
  ctx.font = `${weight} ${size}px ${FONT}`; ctx.textAlign = align; ctx.textBaseline = 'middle';
  if (outline) { ctx.lineJoin = 'round'; ctx.lineWidth = outline.w; ctx.strokeStyle = outline.c; ctx.strokeText(str, x, y); }
  ctx.fillStyle = color; ctx.fillText(str, x, y);
}

function panel(ctx, x, y, w, h, r = 12, fill = 'rgba(8,12,20,0.86)') {
  roundRect(ctx, x, y, w, h, r); ctx.fillStyle = fill; ctx.fill();
  ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(120,150,200,0.45)'; ctx.stroke();
}

function chip(ctx, x, y, team, r = 13) {
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fillStyle = team.shirt; ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = team.trim; ctx.stroke();
  ctx.fillStyle = team.trim; ctx.fillRect(x - 2, y - r + 2, 4, r * 2 - 4);
}

function scoreboard(ctx, m) {
  const x = 410, y = 8, w = 460, h = 62;
  panel(ctx, x, y, w, h, 14);
  const [a, b] = TEAMS;
  chip(ctx, x + 28, y + 31, a); chip(ctx, x + w - 28, y + 31, b);
  label(ctx, a.short, x + 52, y + 31, 22, '#fff', 'left');
  label(ctx, b.short, x + w - 52, y + 31, 22, '#fff', 'right');
  label(ctx, String(m.score[0]), x + 160, y + 33, 42, '#ffffff', 'center', '800');
  label(ctx, String(m.score[1]), x + w - 160, y + 33, 42, '#ffffff', 'center', '800');
  label(ctx, '-', x + w / 2, y + 31, 34, '#8aa0c0');
  const pr = Math.min(1, m.clock / MATCH.seconds);
  ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fillRect(x + 16, y + h - 7, w - 32, 3);
  ctx.fillStyle = '#ffd23f'; ctx.fillRect(x + 16, y + h - 7, (w - 32) * pr, 3);
  ctx.fillStyle = '#fff'; ctx.fillRect(x + 16 + (w - 32) * (MATCH.halfAt / MATCH.seconds) - 1, y + h - 9, 2, 7);
  panel(ctx, x + w / 2 - 100, y + h - 4, 200, 30, 9, 'rgba(8,12,20,0.95)');
  label(ctx, clockText(m), x + w / 2 - 28, y + h + 11, 22, '#ffe14a', 'center', 'bold');
  const phase = m.state === 'fulltime' ? 'FULL TIME' : m.state === 'title' ? 'READY' : m.half === 1 ? '1ST HALF' : '2ND HALF';
  label(ctx, phase, x + w / 2 + 20, y + h + 11, 11, '#9fb2d0', 'left');
}

function playerPanel(ctx, m) {
  const p = m.controlled;
  panel(ctx, 16, 12, 262, 66, 12);
  label(ctx, p ? `YOU  #${p.number}  ${p.role}` : 'YOU', 30, 28, 13, '#ffe14a', 'left');
  label(ctx, 'STAMINA', 30, 47, 10, '#9fb2d0', 'left');
  label(ctx, 'POWER', 30, 64, 10, '#9fb2d0', 'left');
  const st = p ? p.stamina : 1;
  ctx.fillStyle = 'rgba(255,255,255,0.14)'; ctx.fillRect(92, 41, 170, 11); ctx.fillRect(92, 58, 170, 11);
  ctx.fillStyle = p && p.spent ? '#ff4d4d' : st > 0.5 ? '#5be37d' : st > 0.22 ? '#ffc24a' : '#ff6b4a';
  ctx.fillRect(92, 41, 170 * st, 11);
  ctx.fillStyle = m.charge < 0.5 ? '#7fe0ff' : m.charge < 0.85 ? '#ffd23f' : '#ff6b3d';
  ctx.fillRect(92, 58, 170 * m.charge, 11);
}

function controlsStrip(ctx) {
  panel(ctx, 1002, 12, 262, 50, 10, 'rgba(8,12,20,0.7)');
  label(ctx, 'WASD / ARROWS move   SPACE / J shoot', 1133, 28, 11, '#cfd9ea', 'center', '600');
  label(ctx, 'K pass   SHIFT sprint   P pause   M mute', 1133, 47, 11, '#cfd9ea', 'center', '600');
}

function banner(ctx, m) {
  const bn = m.banner;
  if (!bn) return;
  const k = Math.min(1, bn.age / 0.25), pop = 1 + (1 - k) * 0.9, fade = Math.min(1, (bn.dur - bn.age) / 0.4);
  const big = bn.text === 'GOAL!';
  ctx.save(); ctx.globalAlpha = Math.max(0, fade);
  const band = ctx.createLinearGradient(0, 120, 0, 290);
  band.addColorStop(0, 'rgba(0,0,0,0)'); band.addColorStop(0.5, 'rgba(0,0,0,0.55)'); band.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = band; ctx.fillRect(0, 120, VIEW.w, 170);
  ctx.translate(VIEW.w / 2, 190); ctx.scale(pop, pop);
  const col = big ? TEAMS[bn.team].trim : '#ffffff';
  label(ctx, bn.text, 0, 0, big ? 104 : 56, col, 'center', '900', { w: big ? 12 : 8, c: big ? TEAMS[bn.team].shirt : '#10203a' });
  if (bn.sub) label(ctx, bn.sub, 0, big ? 66 : 46, 24, '#ffffff', 'center', '700', { w: 5, c: 'rgba(0,0,0,0.7)' });
  ctx.restore();
}

function keycap(ctx, text, x, y, w = 34) {
  roundRect(ctx, x, y, w, 30, 6); ctx.fillStyle = '#e9eef7'; ctx.fill();
  ctx.fillStyle = '#9aa8c0'; ctx.fillRect(x + 3, y + 27, w - 6, 3);
  label(ctx, text, x + w / 2, y + 14, 13, '#17203a');
}

function titleScreen(ctx, m) {
  const dim = ctx.createLinearGradient(0, 0, 0, VIEW.h);
  dim.addColorStop(0, 'rgba(5,9,16,0.72)'); dim.addColorStop(0.3, 'rgba(5,9,16,0.5)');
  dim.addColorStop(0.42, 'rgba(5,9,16,0.04)'); dim.addColorStop(0.66, 'rgba(5,9,16,0.04)');
  dim.addColorStop(0.72, 'rgba(5,9,16,0.6)'); dim.addColorStop(1, 'rgba(5,9,16,0.8)');
  ctx.fillStyle = dim; ctx.fillRect(0, 80, VIEW.w, VIEW.h - 80);
  const g = ctx.createLinearGradient(0, 120, 0, 215);
  g.addColorStop(0, '#fff3a8'); g.addColorStop(1, '#ff9f1c');
  ctx.save(); ctx.transform(1, 0, -0.12, 1, 0, 0);
  ctx.font = `900 92px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round'; ctx.lineWidth = 16; ctx.strokeStyle = '#1a0d00'; ctx.strokeText('TURF THUNDER', 650, 150);
  ctx.fillStyle = g; ctx.fillText('TURF THUNDER', 650, 150);
  ctx.restore();
  label(ctx, '5-A-SIDE ARCADE SOCCER  -  90 SECONDS  -  ONE MATCH', 640, 208, 20, '#d8e8ff', 'center', '700', { w: 4, c: 'rgba(0,0,0,0.6)' });
  chip(ctx, 330, 262, TEAMS[0], 18); chip(ctx, 950, 262, TEAMS[1], 18);
  label(ctx, TEAMS[0].name.toUpperCase(), 362, 262, 26, '#fff', 'left', '800', { w: 5, c: 'rgba(0,0,0,0.6)' });
  label(ctx, TEAMS[1].name.toUpperCase(), 918, 262, 26, '#fff', 'right', '800', { w: 5, c: 'rgba(0,0,0,0.6)' });
  label(ctx, 'VS', 640, 262, 24, '#ffd23f', 'center', '900', { w: 5, c: 'rgba(0,0,0,0.6)' });
  panel(ctx, 150, 498, 980, 134, 16, 'rgba(8,12,20,0.9)');
  label(ctx, 'CONTROLS', 640, 514, 13, '#ffd23f', 'center', '800');
  const cols = [
    { x: 172, rows: [[['W', 'A', 'S', 'D'], 'Move (arrows too)'], [['SPACE', 'J'], 'Shoot: hold to charge, release']] },
    { x: 650, rows: [[['K'], 'Pass (tap)  -  hold to sprint'], [['SHIFT'], 'Sprint (watch stamina)']] },
  ];
  for (const col of cols) {
    col.rows.forEach(([keys, text], i) => {
      const y = 528 + i * 40;
      let x = col.x;
      for (const k of keys) { const w = k.length > 2 ? 62 : 32; keycap(ctx, k, x, y, w); x += w + 5; }
      label(ctx, text, col.x + 178, y + 15, 15, '#e6edf8', 'left', '600');
    });
  }
  label(ctx, 'Off the ball, Space/J = slide tackle.  Mouse: aim with the cursor, left click shoot, right click pass.  P pause  M mute', 640, 618, 12, '#9fb2d0', 'center', '600');
  ctx.globalAlpha = 0.7 + 0.3 * Math.sin(m.fxTime * 4.5);
  panel(ctx, 400, 644, 480, 44, 22, 'rgba(255,210,63,0.96)');
  label(ctx, 'PRESS ENTER OR CLICK TO KICK OFF', 640, 666, 20, '#1d1400', 'center', '900');
  ctx.globalAlpha = 1;
}

function statRow(ctx, y, name, a, b, fmt = (v) => String(v)) {
  const total = (a + b) || 1, x0 = 400, w = 480;
  label(ctx, name, 640, y, 14, '#cfd9ea', 'center', '700');
  label(ctx, fmt(a), x0 - 14, y, 22, '#fff', 'right', '800');
  label(ctx, fmt(b), x0 + w + 14, y, 22, '#fff', 'left', '800');
  ctx.fillStyle = 'rgba(255,255,255,0.1)'; ctx.fillRect(x0, y + 12, w, 8);
  ctx.fillStyle = TEAMS[0].shirt; ctx.fillRect(x0, y + 12, w * a / total, 8);
  ctx.fillStyle = TEAMS[1].shirt; ctx.fillRect(x0 + w * a / total, y + 12, w * b / total, 8);
}

function fullTime(ctx, m) {
  ctx.fillStyle = 'rgba(5,9,16,0.62)'; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  panel(ctx, 340, 120, 600, 520, 20, 'rgba(8,12,20,0.93)');
  label(ctx, 'FULL TIME', 640, 168, 58, '#ffffff', 'center', '900', { w: 8, c: '#10203a' });
  const [a, b] = m.score;
  chip(ctx, 410, 245, TEAMS[0], 20); chip(ctx, 870, 245, TEAMS[1], 20);
  label(ctx, TEAMS[0].name, 440, 245, 22, '#fff', 'left', '800');
  label(ctx, TEAMS[1].name, 840, 245, 22, '#fff', 'right', '800');
  label(ctx, `${a} - ${b}`, 640, 300, 78, '#ffe14a', 'center', '900');
  const verdict = a === b ? 'DRAW - NOBODY BLINKED' : m.human ? (a > b ? 'YOU WIN!' : 'DEFEAT - TRY AGAIN') : (a > b ? 'COBALT FOXES WIN' : 'EMBER OWLS WIN');
  label(ctx, verdict, 640, 358, 26, a === b ? '#cfd9ea' : a > b ? '#7dff9f' : '#ff9d7a', 'center', '900');
  const s = m.stats, tot = (s.possession[0] + s.possession[1]) || 1;
  statRow(ctx, 410, 'SHOTS', s.shots[0], s.shots[1]);
  statRow(ctx, 458, 'PASSES COMPLETED', s.passesDone[0], s.passesDone[1]);
  statRow(ctx, 506, 'POSSESSION', Math.round(100 * s.possession[0] / tot), 100 - Math.round(100 * s.possession[0] / tot), (v) => v + '%');
  statRow(ctx, 554, 'TACKLES', s.tackles[0], s.tackles[1]);
  if (m.timer < 0) {
    ctx.globalAlpha = 0.65 + 0.35 * Math.sin(m.fxTime * 4.5);
    label(ctx, 'PRESS ENTER OR CLICK TO PLAY AGAIN', 640, 612, 18, '#ffd23f', 'center', '900');
    ctx.globalAlpha = 1;
  }
}

export function drawHud(ctx, m, ui) {
  if (m.state === 'title') titleScreen(ctx, m);
  if (m.state === 'fulltime') fullTime(ctx, m);
  scoreboard(ctx, m);
  if (m.human && m.state !== 'fulltime') playerPanel(ctx, m);
  controlsStrip(ctx);
  banner(ctx, m);
  if (ui.paused) {
    ctx.fillStyle = 'rgba(5,9,16,0.6)'; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
    label(ctx, 'PAUSED', 640, 340, 80, '#fff', 'center', '900', { w: 10, c: '#10203a' });
    label(ctx, 'press P to resume', 640, 402, 22, '#cfd9ea');
  }
  if (ui.muted) label(ctx, 'MUTED', 1240, 700, 12, '#ffb4a8', 'right');
}
