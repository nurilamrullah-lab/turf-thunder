// ?shot=title|action|goal|fulltime presets: deterministic scenes for screenshots. ?seed=N picks the match.
import { MATCH } from './config.js';
import { NO_INPUT } from './input.js';
import { startMatch, stepMatch, fastForward } from './match.js';

const clampNum = (v, d) => (Number.isFinite(v) ? v : d);

function runUntil(m, test, limit) {
  for (let t = 0; t < limit && !test(m); t += MATCH.step) stepMatch(m, NO_INPUT, MATCH.step);
  m.outbox.length = 0;
}

/** Puts the match into the requested scene and freezes it. Returns true when a preset was applied. */
export function applyShotPreset(m, params) {
  const name = params.get('shot');
  if (!name) return false;
  const extra = clampNum(parseFloat(params.get('t')), NaN);
  if (name === 'title') { m.state = 'title'; m.frozen = true; return true; }
  startMatch(m, false);
  if (name === 'action') {
    fastForward(m, NO_INPUT, clampNum(extra, 24.5));
    m.human = true; // hand the nearest home player to the (idle) human so the control markers show
    stepMatch(m, NO_INPUT, MATCH.step);
  } else if (name === 'goal') {
    runUntil(m, (x) => x.state === 'goal', 3000);
    fastForward(m, NO_INPUT, clampNum(extra, 1.1));
  } else if (name === 'fulltime') {
    runUntil(m, (x) => x.state === 'fulltime', 5000);
    m.timer = -1;
  }
  m.frozen = true;
  return true;
}
