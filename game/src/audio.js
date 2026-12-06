// STARFALL SURVEY — synthesized sound.
// No audio files: every effect is an oscillator or a noise burst shaped by
// hand, so the game stays a handful of static files and still sounds alive.
// The engine is a low sawtooth whose gain follows the throttle; the rest are
// one-shot blips fired by game events.

export function createAudio() {
  let ctx = null;
  let engineOsc = null;
  let engineGain = null;
  let muted = false;

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return true;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    engineOsc = ctx.createOscillator();
    engineGain = ctx.createGain();
    engineOsc.type = 'sawtooth';
    engineOsc.frequency.value = 52;
    engineGain.gain.value = 0;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 320;
    engineOsc.connect(filter).connect(engineGain).connect(ctx.destination);
    engineOsc.start();
    return true;
  }

  function tone(freq, dur, type = 'sine', vol = 0.16, slideTo = null, delay = 0) {
    if (!ctx || muted) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(vol, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  function noise(dur, vol = 0.2, delay = 0) {
    if (!ctx || muted) return;
    const t0 = ctx.currentTime + delay;
    const length = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const gain = ctx.createGain();
    gain.gain.value = vol;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 700;
    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start(t0);
  }

  return {
    unlock() {
      ensure();
    },
    setEngine(throttle) {
      if (!ctx || !engineGain) return;
      const target = muted ? 0 : throttle * 0.05;
      engineGain.gain.setTargetAtTime(target, ctx.currentTime, 0.08);
      if (engineOsc) engineOsc.frequency.setTargetAtTime(52 + throttle * 46, ctx.currentTime, 0.1);
    },
    scanPing(step) {
      tone(660 + step * 90, 0.14, 'sine', 0.1);
    },
    surveyed() {
      tone(523, 0.16, 'triangle', 0.16);
      tone(659, 0.16, 'triangle', 0.16, null, 0.1);
      tone(784, 0.3, 'triangle', 0.18, null, 0.2);
    },
    pickup() {
      tone(880, 0.1, 'square', 0.07, 1320);
    },
    hit() {
      noise(0.22, 0.3);
      tone(90, 0.25, 'sawtooth', 0.14, 40);
    },
    alarm() {
      tone(1174, 0.12, 'square', 0.05);
      tone(1174, 0.12, 'square', 0.05, null, 0.18);
    },
    win() {
      [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.34, 'triangle', 0.16, null, i * 0.13));
    },
    lose() {
      tone(392, 0.4, 'sawtooth', 0.12, 196);
      tone(196, 0.7, 'sawtooth', 0.12, 65, 0.3);
    },
    toggleMute() {
      muted = !muted;
      if (engineGain && ctx) engineGain.gain.setTargetAtTime(0, ctx.currentTime, 0.03);
      return muted;
    },
    get muted() {
      return muted;
    },
  };
}
