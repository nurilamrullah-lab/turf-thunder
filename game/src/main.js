// Page entry: wires input, simulation, audio and rendering into the animation loop.
import { MATCH } from './config.js';
import { createInput, NO_INPUT } from './input.js';
import { createMatch, stepMatch, startMatch } from './match.js';
import { createRenderer } from './render.js';
import { createAudio } from './audio.js';
import { applyShotPreset } from './shots.js';

const canvas = document.getElementById('stage');
const params = new URLSearchParams(location.search);
const seed = parseInt(params.get('seed') ?? '', 10) || Math.floor(Math.random() * 1e6) + 1;
const speed = Math.max(0.25, Math.min(20, parseFloat(params.get('speed') ?? '1') || 1));

const input = createInput(canvas);
const audio = createAudio();
const renderer = createRenderer(canvas);
const match = createMatch(seed);
const ui = { paused: false, muted: false };
const shotMode = applyShotPreset(match, params);
if (params.get('auto') === '1' && !shotMode) startMatch(match, false); // computer plays both sides

addEventListener('pointerdown', () => audio.unlock());
addEventListener('keydown', () => audio.unlock());

// Read-only status for automated checks.
window.soccerStatus = () => ({
  state: match.state, score: [...match.score], clock: match.clock, half: match.half, seed,
  stats: JSON.parse(JSON.stringify(match.stats)),
});

const status = document.getElementById('status');
let lastState = '', lastScore = '';
function announce() {
  const s = `${match.state} ${match.score.join('-')}`;
  if (match.state !== lastState || s !== lastScore) { status.textContent = `${match.state}. Score ${match.score[0]} to ${match.score[1]}.`; lastState = match.state; lastScore = s; }
}

let last = performance.now(), acc = 0;
function frame(now) {
  const dtReal = Math.min(0.1, (now - last) / 1000); last = now;
  if (input.take('mute')) ui.muted = audio.toggleMute();
  if (input.take('pause') && match.state !== 'title' && match.state !== 'fulltime') ui.paused = !ui.paused;
  const live = !ui.paused && !match.frozen;
  if (live) {
    acc += dtReal * speed;
    const src = match.human ? input : NO_INPUT;
    let steps = 0;
    while (acc >= MATCH.step && steps < 40) {
      input.update(MATCH.step);
      // title/fulltime need real key presses even though no human drives the match yet
      stepMatch(match, match.human || match.state === 'title' || match.state === 'fulltime' ? input : src, MATCH.step);
      acc -= MATCH.step; steps++;
    }
    if (steps === 40) acc = 0;
  } else {
    acc = 0;
    if (match.state === 'title' || match.state === 'fulltime') input.clearEdges();
  }
  for (const e of match.outbox) audio.play(e);
  match.outbox.length = 0;
  audio.crowd(match.crowd.exc);
  renderer.draw(match, ui);
  announce();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
