// Glimmer Reef — tiny WebAudio synth bleeps. One job: every sound the game
// makes, from oscillators only. No audio files, no network, no assets.
// The context is created on the first user gesture, never before.

export function createAudio() {
  let ctx = null;
  let muted = false;

  function ensure() {
    if (!ctx) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        ctx = new AC();
      } catch {
        ctx = null;
      }
    }
    if (ctx && ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function tone(freq, dur, type, vol, slideTo, when) {
    if (muted) return;
    const c = ensure();
    if (!c) return;
    const t = c.currentTime + (when || 0);
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t + dur);
    g.gain.setValueAtTime(vol || 0.1, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g);
    g.connect(c.destination);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  return {
    ensure,
    setMuted(m) {
      muted = m;
    },
    isMuted() {
      return muted;
    },
    gather() {
      tone(660, 0.09, 'triangle', 0.1);
      tone(880, 0.12, 'triangle', 0.08, null, 0.06);
    },
    craft() {
      tone(392, 0.12, 'triangle', 0.12);
      tone(523, 0.16, 'triangle', 0.1, null, 0.1);
    },
    swing() {
      tone(300, 0.08, 'sine', 0.05, 180);
    },
    hit() {
      tone(140, 0.18, 'sawtooth', 0.14, 70);
    },
    wispDie() {
      tone(520, 0.25, 'sine', 0.1, 90);
    },
    eat() {
      tone(500, 0.08, 'triangle', 0.1, 760);
    },
    error() {
      tone(180, 0.12, 'square', 0.07, 120);
    },
    win() {
      [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.22, 'triangle', 0.11, null, i * 0.13));
    },
    lose() {
      [392, 330, 262].forEach((f, i) => tone(f, 0.3, 'sine', 0.1, null, i * 0.18));
    },
  };
}
