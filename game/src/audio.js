// All sound is synthesized with WebAudio at run time: no audio files.
export function createAudio() {
  let ctx = null, master = null, crowdGain = null, noiseBuf = null, muted = false;

  function ensure() {
    if (ctx) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = muted ? 0 : 0.7; master.connect(ctx.destination);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    startCrowd();
    return ctx;
  }

  function startCrowd() {
    const src = ctx.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
    const band = ctx.createBiquadFilter(); band.type = 'bandpass'; band.frequency.value = 650; band.Q.value = 0.5;
    const low = ctx.createBiquadFilter(); low.type = 'lowpass'; low.frequency.value = 1800;
    crowdGain = ctx.createGain(); crowdGain.gain.value = 0.03;
    const lfo = ctx.createOscillator(), lfoAmt = ctx.createGain();
    lfo.frequency.value = 0.35; lfoAmt.gain.value = 120; lfo.connect(lfoAmt); lfoAmt.connect(band.frequency); lfo.start();
    src.connect(band); band.connect(low); low.connect(crowdGain); crowdGain.connect(master); src.start();
  }

  function tone(type, f0, f1, dur, gain, delay = 0) {
    const t = ctx.currentTime + delay, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.02);
  }

  function noise(kind, f0, f1, dur, gain, delay = 0, q = 1) {
    const t = ctx.currentTime + delay, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noiseBuf; s.loop = true; f.type = kind; f.Q.value = q;
    f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + Math.min(0.03, dur / 3)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(master); s.start(t); s.stop(t + dur + 0.02);
  }

  function whistle(len, delay = 0) {
    const t = ctx.currentTime + delay;
    for (const f of [2850, 3120]) {
      const o = ctx.createOscillator(), g = ctx.createGain(), trem = ctx.createOscillator(), tg = ctx.createGain();
      o.type = 'sine'; o.frequency.value = f; trem.frequency.value = 26; tg.gain.value = 0.35 * 0.12; trem.connect(tg);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.12, t + 0.03); g.gain.setValueAtTime(0.12, t + len - 0.05); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
      tg.connect(g.gain); o.connect(g); g.connect(master); o.start(t); trem.start(t); o.stop(t + len + 0.02); trem.stop(t + len + 0.02);
    }
  }

  const sounds = {
    kick(e) { const p = e.power ?? 0.5; if (e.kind === 'pass') { noise('lowpass', 900, 300, 0.09, 0.28); tone('sine', 160, 70, 0.1, 0.35); } else { noise('lowpass', 1800, 300, 0.14, 0.5 * (0.5 + p)); tone('sine', 120, 45, 0.16, 0.6 * (0.5 + p)); } },
    bounce(e) { tone('sine', 190, 80, 0.09, Math.min(0.35, e.v / 900)); },
    board(e) { noise('bandpass', 1400, 600, 0.07, Math.min(0.3, (e.v ?? 200) / 1500), 0, 2); },
    post() { tone('triangle', 1250, 1150, 0.5, 0.35); tone('sine', 2480, 2400, 0.35, 0.15); noise('highpass', 3000, 3000, 0.05, 0.25); },
    tackle() { noise('lowpass', 500, 120, 0.18, 0.5); tone('sine', 90, 50, 0.16, 0.45); },
    save() { noise('lowpass', 1200, 200, 0.14, 0.45); tone('square', 220, 110, 0.07, 0.12); },
    block() { noise('lowpass', 700, 150, 0.1, 0.35); },
    whistle() { whistle(0.42); },
    fulltime() { whistle(0.3); whistle(0.3, 0.4); whistle(0.8, 0.8); },
    goal() {
      noise('bandpass', 350, 1300, 1.9, 0.55, 0, 0.6); noise('bandpass', 900, 500, 2.6, 0.35, 0.5, 0.5);
      [[220, 277, 330], [247, 311, 370]].forEach((ch, k) => ch.forEach((f) => tone('sawtooth', f, f * 0.995, 0.55, 0.07, k * 0.6)));
      [523, 659, 784, 1047].forEach((f, i) => tone('square', f, f, 0.14, 0.09, 0.1 + i * 0.11));
      for (let i = 0; i < 6; i++) tone('sine', 90, 50, 0.12, 0.35, 0.2 + i * 0.32);
    },
    crowdRise() { noise('bandpass', 300, 900, 0.8, 0.12, 0, 0.7); },
  };

  return {
    unlock() { const c = ensure(); if (c && c.state === 'suspended') c.resume(); },
    play(e) {
      if (!ctx || muted) return;
      const fn = sounds[e.type];
      if (fn) fn(e);
    },
    crowd(level) { if (crowdGain) crowdGain.gain.setTargetAtTime(0.025 + 0.2 * level, ctx.currentTime, 0.2); },
    toggleMute() { muted = !muted; if (master) master.gain.value = muted ? 0 : 0.7; return muted; },
    get muted() { return muted; },
  };
}
