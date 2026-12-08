// The static look of the stadium (concourse, stands, boards, grass, markings, goals), painted once into an offscreen canvas.
import { PITCH, VIEW, GOAL, BOX } from './config.js';
import { makeRng } from './rng.js';

const W = PITCH.w, H = PITCH.h;

export function buildFieldLayer() {
  const c = document.createElement('canvas');
  c.width = VIEW.w; c.height = VIEW.h;
  const g = c.getContext('2d');
  paintStandsFloor(g);
  g.save(); g.translate(VIEW.offX, VIEW.offY);
  paintBoards(g); paintGrass(g); paintMarkings(g); paintGoalFloors(g);
  g.restore();
  return c;
}

function paintStandsFloor(g) {
  const grad = g.createLinearGradient(0, 0, 0, VIEW.h);
  grad.addColorStop(0, '#1b2433'); grad.addColorStop(1, '#141a26');
  g.fillStyle = grad; g.fillRect(0, 0, VIEW.w, VIEW.h);
  g.fillStyle = '#222c3f';
  for (let y = 4; y < VIEW.h; y += 8.4) { g.fillRect(0, y + 7, 80, 1.4); g.fillRect(1200, y + 7, 80, 1.4); }
  for (let y = 4; y < 80; y += 8.4) g.fillRect(0, y + 7, VIEW.w, 1.4);
}

function paintBoards(g) {
  g.fillStyle = '#0a0e15'; g.fillRect(-62, -16, W + 124, H + 34);
  const ads = [['KITEWORKS', '#e6483d'], ['NOVA FUEL', '#2f7de1'], ['PIXEL BREAD', '#f0b429'], ['TERRA TEA', '#2fa66a'], ['ORBIT BANK', '#8b5cf6'], ['HALO PAINT', '#12a8b8']];
  g.font = 'bold 8px system-ui, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  const seg = (W + 124) / 8;
  for (const [y, h] of [[-15, 11], [H + 4, 11]]) {
    for (let i = 0; i < 8; i++) {
      const [name, col] = ads[i % ads.length];
      g.fillStyle = col; g.fillRect(-62 + i * seg + 1, y, seg - 2, h);
      g.fillStyle = '#fff'; g.fillText(name, -62 + i * seg + seg / 2, y + h / 2 + 0.5);
    }
  }
  g.fillStyle = '#3a4559';
  g.fillRect(-62, -16, 10, H + 34); g.fillRect(W + 52, -16, 10, H + 34);
}

function paintGrass(g) {
  const x0 = -52, y0 = -4, w = W + 104, h = H + 8, bands = 21, bw = w / bands;
  for (let i = 0; i < bands; i++) { g.fillStyle = i % 2 ? '#2d8a3e' : '#349646'; g.fillRect(x0 + i * bw, y0, bw + 1, h); }
  const rng = makeRng(99);
  g.fillStyle = 'rgba(255,255,255,0.05)';
  for (let i = 0; i < 1800; i++) g.fillRect(x0 + rng() * w, y0 + rng() * h, 2, 1);
  g.fillStyle = 'rgba(0,0,0,0.06)';
  for (let i = 0; i < 1400; i++) g.fillRect(x0 + rng() * w, y0 + rng() * h, 1, 2);
  const v = g.createRadialGradient(W / 2, H / 2, 200, W / 2, H / 2, 700);
  v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,20,0,0.35)');
  g.fillStyle = v; g.fillRect(x0, y0, w, h);
}

function paintMarkings(g) {
  g.strokeStyle = 'rgba(255,255,255,0.92)'; g.lineWidth = 3; g.fillStyle = 'rgba(255,255,255,0.92)';
  g.strokeRect(0, 0, W, H);
  g.beginPath(); g.moveTo(W / 2, 0); g.lineTo(W / 2, H); g.stroke();
  g.beginPath(); g.arc(W / 2, H / 2, BOX.circleR, 0, Math.PI * 2); g.stroke();
  g.beginPath(); g.arc(W / 2, H / 2, 4, 0, Math.PI * 2); g.fill();
  for (const side of [0, 1]) {
    const sx = side ? -1 : 1, ox = side ? W : 0;
    const py = (H - BOX.penaltyH) / 2, sy = (H - BOX.sixH) / 2;
    g.strokeRect(side ? W - BOX.penaltyW : 0, py, BOX.penaltyW, BOX.penaltyH);
    g.strokeRect(side ? W - BOX.sixW : 0, sy, BOX.sixW, BOX.sixH);
    g.beginPath(); g.arc(ox + sx * BOX.spotX, H / 2, 4, 0, Math.PI * 2); g.fill();
    const a = Math.acos((BOX.penaltyW - BOX.spotX) / BOX.circleR);
    g.beginPath();
    if (side) g.arc(W - BOX.spotX, H / 2, BOX.circleR, Math.PI - a, Math.PI + a); else g.arc(BOX.spotX, H / 2, BOX.circleR, -a, a);
    g.stroke();
  }
  for (const [cx, cy, a0] of [[0, 0, 0], [W, 0, Math.PI / 2], [W, H, Math.PI], [0, H, Math.PI * 1.5]]) {
    g.beginPath(); g.arc(cx, cy, 14, a0, a0 + Math.PI / 2); g.stroke();
  }
}

function paintGoalFloors(g) {
  const y = (H - GOAL.mouth) / 2;
  for (const side of [0, 1]) {
    const x = side ? W : -GOAL.depth;
    g.fillStyle = 'rgba(8,14,10,0.55)'; g.fillRect(x, y, GOAL.depth, GOAL.mouth);
  }
}

/** Net hatching and frame, drawn over the ball so a goal visibly ripples behind the line. */
export function drawGoalFronts(ctx) {
  const y = (H - GOAL.mouth) / 2;
  ctx.save(); ctx.translate(VIEW.offX, VIEW.offY);
  for (const side of [0, 1]) {
    const x = side ? W : -GOAL.depth;
    ctx.strokeStyle = 'rgba(255,255,255,0.32)'; ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 6; i < GOAL.depth; i += 7) { ctx.moveTo(x + i, y); ctx.lineTo(x + i, y + GOAL.mouth); }
    for (let j = 6; j < GOAL.mouth; j += 7) { ctx.moveTo(x, y + j); ctx.lineTo(x + GOAL.depth, y + j); }
    ctx.stroke();
    ctx.strokeStyle = '#f4f4f4'; ctx.lineWidth = 3;
    ctx.beginPath();
    if (side) { ctx.moveTo(W, y); ctx.lineTo(W + GOAL.depth, y); ctx.lineTo(W + GOAL.depth, y + GOAL.mouth); ctx.lineTo(W, y + GOAL.mouth); }
    else { ctx.moveTo(0, y); ctx.lineTo(-GOAL.depth, y); ctx.lineTo(-GOAL.depth, y + GOAL.mouth); ctx.lineTo(0, y + GOAL.mouth); }
    ctx.stroke();
    for (const py of [y, y + GOAL.mouth]) {
      ctx.fillStyle = '#fff'; ctx.strokeStyle = '#222'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.arc(side ? W : 0, py, GOAL.postR + 1.4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
  }
  ctx.restore();
}
