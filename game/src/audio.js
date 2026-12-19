// audio.js — procedural WebAudio: propeller engine, wind, ring chimes, crashes.
// Nothing loads from disk; the engine only starts after the pilot interacts.
'use strict';
const SkyAudio = (() => {
  let ctx = null, master = null, engineOsc = null, engineGain = null;
  let windSource = null, windGain = null, muted = false;

  function ensureAudio() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = muted ? 0 : 0.55;
    master.connect(ctx.destination);
    // Engine: two detuned saws through a lowpass, pitch follows throttle.
    engineOsc = ctx.createOscillator(); engineOsc.type = 'sawtooth';
    const sub = ctx.createOscillator(); sub.type = 'triangle';
    const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 420;
    engineGain = ctx.createGain(); engineGain.gain.value = 0;
    engineOsc.connect(filter); sub.connect(filter);
    filter.connect(engineGain); engineGain.connect(master);
    engineOsc.start(); sub.start();
    engineOsc._sub = sub; engineOsc._filter = filter;
    // Wind: looping filtered noise, louder with airspeed.
    const len = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) { const white = Math.random() * 2 - 1; last = (last + 0.03 * white) / 1.03; data[i] = last * 3.2; }
    windSource = ctx.createBufferSource(); windSource.buffer = buffer; windSource.loop = true;
    const windFilter = ctx.createBiquadFilter(); windFilter.type = 'bandpass'; windFilter.frequency.value = 700;
    windGain = ctx.createGain(); windGain.gain.value = 0;
    windSource.connect(windFilter); windFilter.connect(windGain); windGain.connect(master);
    windSource.start();
    return true;
  }

  function updateEngine(throttle, speed, flying) {
    if (!ctx || !engineOsc) return;
    const t = ctx.currentTime;
    const rpm = 52 + throttle * 96 + speed * 0.22;
    engineOsc.frequency.setTargetAtTime(rpm, t, 0.08);
    engineOsc._sub.frequency.setTargetAtTime(rpm * 0.5, t, 0.08);
    engineOsc._filter.frequency.setTargetAtTime(300 + throttle * 900, t, 0.1);
    engineGain.gain.setTargetAtTime(flying ? 0.05 + throttle * 0.075 : 0, t, 0.12);
    windGain.gain.setTargetAtTime(flying ? Math.min(0.16, speed / 700) : 0, t, 0.2);
  }

  function tone(freq, startIn, duration, type, volume, slideTo) {
    if (!ctx) return;
    const t0 = ctx.currentTime + startIn;
    const osc = ctx.createOscillator(); osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + duration);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(volume || 0.22, t0 + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    osc.connect(gain); gain.connect(master);
    osc.start(t0); osc.stop(t0 + duration + 0.05);
  }

  function ringChime(centred) {
    tone(880, 0, 0.34, 'sine', 0.24);
    tone(1318, 0.09, 0.4, 'sine', 0.22);
    if (centred) { tone(1760, 0.18, 0.55, 'triangle', 0.24); tone(2349, 0.27, 0.6, 'sine', 0.16); }
  }
  function stallWarning() { tone(620, 0, 0.16, 'square', 0.07); tone(620, 0.2, 0.16, 'square', 0.07); }
  function touchdownThump() { tone(92, 0, 0.32, 'sine', 0.4, 46); tone(1400, 0, 0.08, 'triangle', 0.08, 700); }
  function crashNoise() {
    if (!ctx) return;
    tone(160, 0, 0.7, 'sawtooth', 0.3, 38);
    const len = ctx.sampleRate * 0.6;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource(); src.buffer = buffer;
    const gain = ctx.createGain(); gain.gain.value = 0.5;
    const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 900;
    src.connect(filter); filter.connect(gain); gain.connect(master); src.start();
  }
  function fanfare() {
    [523, 659, 784, 1046].forEach((f, i) => tone(f, i * 0.14, 0.5, 'triangle', 0.24));
    tone(1318, 0.58, 0.9, 'sine', 0.2);
  }
  function uiClick() { tone(1180, 0, 0.09, 'triangle', 0.14); tone(1560, 0.05, 0.12, 'sine', 0.1); }
  function toggleMute() {
    muted = !muted;
    if (master) master.gain.value = muted ? 0 : 0.55;
    return muted;
  }
  return { ensureAudio, updateEngine, ringChime, stallWarning, touchdownThump, crashNoise, fanfare, uiClick, toggleMute, isMuted: () => muted };
})();
