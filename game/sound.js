// Lullock sound — one soft pad chord, made by the browser itself.
// No audio files, no network: three slow sine voices through a single gain.
// The pad quiets as the stars gather, and a bell rings when the last one settles.

export function createSound() {
  let ctx = null;
  let master = null;
  let voices = [];
  let muted = false;
  let started = false;

  // A low, warm chord: F3, C4, F4 — nothing bright, nothing in a hurry.
  const CHORD = [174.61, 261.63, 349.23];

  function start() {
    if (started) return;
    started = true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0;
      master.connect(ctx.destination);
      voices = CHORD.map((freq, i) => {
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.value = freq;
        const g = ctx.createGain();
        g.gain.value = i === 1 ? 0.5 : 0.33;
        // A slow swell in and out, each voice on its own unhurried clock.
        const lfo = ctx.createOscillator();
        lfo.type = 'sine';
        lfo.frequency.value = 0.05 + i * 0.023;
        const lfoGain = ctx.createGain();
        lfoGain.gain.value = 0.16;
        lfo.connect(lfoGain);
        lfoGain.connect(g.gain);
        osc.connect(g);
        g.connect(master);
        osc.start();
        lfo.start();
        return { osc, lfo };
      });
      // Fade the pad in gently over four seconds.
      master.gain.linearRampToValueAtTime(0.05, ctx.currentTime + 4);
    } catch (_e) {
      ctx = null;
    }
  }

  // As the puzzle gathers, the room quiets: gain falls to 40% at completion.
  function setCalm(p) {
    if (!ctx || !master) return;
    const level = 0.05 * (1 - 0.6 * Math.min(1, Math.max(0, p)));
    master.gain.linearRampToValueAtTime(muted ? 0 : level, ctx.currentTime + 1.5);
  }

  // One soft bell for the last star settling.
  function chime() {
    if (!ctx || muted) return;
    try {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = 880;
      const g = ctx.createGain();
      const t = ctx.currentTime;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.12, t + 0.05);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 3.5);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 3.6);
    } catch (_e) {
      // A missed chime is nothing to wake anyone over.
    }
  }

  function toggleMute() {
    muted = !muted;
    if (ctx && master) {
      master.gain.linearRampToValueAtTime(muted ? 0 : 0.05, ctx.currentTime + 0.8);
    }
    return muted;
  }

  return { start, setCalm, chime, toggleMute, get muted() { return muted; } };
}
