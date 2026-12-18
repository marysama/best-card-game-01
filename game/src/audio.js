// Gilded Current — synthesised WebAudio: layered one-shots, pitch jitter,
// a low river-pad underneath, and an adaptive pentatonic pluck score whose
// layers open with your FLOW streak (lookahead scheduler technique after
// Tone.js, MIT — written from scratch, no library bundled).
// No audio files, starts on first gesture; M mutes everything.

let ctx = null, master = null, padNodes = null;
export let muted = false;

export function setMuted(value) {
  muted = value;
  if (master) master.gain.value = muted ? 0 : 0.9;
}
function ensure() {
  if (typeof window === "undefined") return null;
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = muted ? 0 : 0.9;
    master.connect(ctx.destination);
  }
  if (ctx.state === "suspended") ctx.resume();
  return ctx;
}
function tone(freq, dur, type, vol, slideTo, delay = 0) {
  const ac = ensure(); if (!ac) return;
  const t0 = ac.currentTime + delay, jitter = 0.96 + Math.random() * 0.08;
  const osc = ac.createOscillator(), gain = ac.createGain();
  osc.type = type; osc.frequency.setValueAtTime(freq * jitter, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(36, slideTo * jitter), t0 + dur);
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  osc.connect(gain).connect(master); osc.start(t0); osc.stop(t0 + dur + 0.03);
}
function noise(dur, vol, filterFreq, delay = 0) {
  const ac = ensure(); if (!ac) return;
  const t0 = ac.currentTime + delay;
  const len = Math.max(1, (dur * ac.sampleRate) | 0);
  const buf = ac.createBuffer(1, len, ac.sampleRate), data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource(); src.buffer = buf;
  const filter = ac.createBiquadFilter(); filter.type = "bandpass"; filter.frequency.value = filterFreq; filter.Q.value = 0.8;
  const gain = ac.createGain(); gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  src.connect(filter).connect(gain).connect(master); src.start(t0);
}

// One call per game action; big events layer body + transient + sparkle.
export function sfx(kind, level = 1) {
  if (muted) return;
  switch (kind) {
    case "hover": tone(1180, 0.04, "sine", 0.05); break;
    case "deal": noise(0.09, 0.16, 2600); tone(660, 0.06, "triangle", 0.07, 440); break;
    case "play": noise(0.12, 0.22, 1800); tone(330, 0.14, "triangle", 0.20, 196); tone(990, 0.07, "sine", 0.10); break;
    case "flow": { const lift = Math.pow(1.122, Math.min(5, Math.max(1, level)) - 1);
      [523, 659, 784, 1047].slice(0, 2 + Math.min(2, level)).forEach((f, i) => tone(f * lift, 0.18, "sine", 0.16, f * lift * 1.01, i * 0.055));
      noise(0.2, 0.10, 3400, 0.02); break; }
    case "confluence": [392, 523, 659, 784, 1047].forEach((f, i) => tone(f, 0.3, "triangle", 0.17, f, i * 0.07));
      noise(0.45, 0.09, 4800, 0.05); break;
    case "break": tone(220, 0.22, "sawtooth", 0.13, 110); noise(0.16, 0.2, 900); tone(1320, 0.09, "square", 0.05, 880, 0.03); break;
    case "hit": tone(140, 0.18, "sine", 0.34, 62); noise(0.13, 0.26, 700); break;
    case "bigHit": tone(98, 0.34, "sine", 0.45, 44); noise(0.3, 0.34, 520); tone(1568, 0.2, "triangle", 0.12, 784, 0.04); break;
    case "shield": tone(880, 0.16, "triangle", 0.14, 1175); noise(0.1, 0.08, 4200); break;
    case "heal": [659, 880, 1109].forEach((f, i) => tone(f, 0.2, "sine", 0.11, f, i * 0.07)); break;
    case "draw": noise(0.08, 0.14, 3000); tone(784, 0.07, "triangle", 0.08, 1047); break;
    case "error": tone(185, 0.14, "square", 0.08, 147); break;
    case "turn": tone(440, 0.1, "triangle", 0.12, 587); break;
    case "win": [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.34, "triangle", 0.18, f, i * 0.11)); noise(0.5, 0.08, 5200, 0.1); break;
    case "lose": [392, 330, 262, 196].forEach((f, i) => tone(f, 0.4, "sine", 0.18, f * 0.94, i * 0.16)); break;
    case "draft": tone(1047, 0.14, "sine", 0.14, 1568); noise(0.14, 0.1, 4600); break;
  }
}

// Gentle two-oscillator river pad with slow filter breathing.
export function startPad() {
  const ac = ensure(); if (!ac) return;
  startMusic();
  if (padNodes) return;
  const gain = ac.createGain(); gain.gain.value = 0.028;
  const filter = ac.createBiquadFilter(); filter.type = "lowpass"; filter.frequency.value = 420;
  const lfo = ac.createOscillator(), lfoGain = ac.createGain();
  lfo.frequency.value = 0.07; lfoGain.gain.value = 190;
  lfo.connect(lfoGain).connect(filter.frequency); lfo.start();
  const oscs = [110, 164.8, 220].map((f) => {
    const o = ac.createOscillator(); o.type = "sine"; o.frequency.value = f;
    o.connect(filter); o.start(); return o;
  });
  // Slow chord drift (Am – F – C – G roots) so the river never sits still.
  const chords = [[110, 164.8, 220], [87.3, 130.8, 174.6], [130.8, 196, 261.6], [98, 146.8, 196]];
  let step = 0;
  setInterval(() => {
    if (!padNodes) return;
    step = (step + 1) % chords.length;
    oscs.forEach((o, i) => o.frequency.exponentialRampToValueAtTime(chords[step][i], ac.currentTime + 3.5));
  }, 8000);
  filter.connect(gain).connect(master);
  padNodes = { gain, oscs, lfo };
}

/* ---------- adaptive score: FLOW opens the layers ---------- */
let flowLevel = 0, musicTimer = null, nextNoteAt = 0, musicStep = 0;
const SCALE = [220, 261.63, 293.66, 329.63, 392, 440, 523.25, 587.33, 659.25, 783.99];
const ARP = [0, 2, 4, 5, 4, 2, 3, 4, 0, 2, 4, 7, 5, 4, 3, 2];
export function setFlowLevel(level) { flowLevel = Math.max(0, Math.min(5, level | 0)); }
function pluck(freq, at, vol, dur = 0.42) {
  const ac = ctx; if (!ac) return;
  const osc = ac.createOscillator(), harm = ac.createOscillator(), gain = ac.createGain(), filt = ac.createBiquadFilter();
  osc.type = "triangle"; osc.frequency.value = freq;
  harm.type = "sine"; harm.frequency.value = freq * 2;
  const harmGain = ac.createGain(); harmGain.gain.value = 0.32;
  filt.type = "lowpass"; filt.frequency.value = 2400;
  gain.gain.setValueAtTime(0, at);
  gain.gain.linearRampToValueAtTime(vol, at + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0008, at + dur);
  osc.connect(filt); harm.connect(harmGain).connect(filt);
  filt.connect(gain).connect(master);
  osc.start(at); harm.start(at); osc.stop(at + dur + 0.03); harm.stop(at + dur + 0.03);
}
function scheduleStep(step, at) {
  // Layer 0 always: a quiet river-root pluck on the bar.
  if (step % 8 === 0) pluck(SCALE[0] / 2, at, 0.055, 0.9);
  if (step % 8 === 4) pluck(SCALE[3] / 2, at, 0.04, 0.8);
  // FLOW x2+: pentatonic arpeggio, quantised to eighth notes.
  if (flowLevel >= 2) pluck(SCALE[ARP[step % 16]], at, 0.045 + flowLevel * 0.006);
  // FLOW x3+: sparkle octave answers on off-beats.
  if (flowLevel >= 3 && step % 2 === 1) pluck(SCALE[ARP[(step + 5) % 16]] * 2, at, 0.026, 0.3);
  // FLOW x4-5: a fifth shimmer rides the top of the bar.
  if (flowLevel >= 4 && step % 4 === 2) pluck(SCALE[4] * 2, at, 0.032, 0.55);
}
function startMusic() {
  const ac = ensure(); if (!ac || musicTimer) return;
  const eighth = 60 / 92 / 2; // 92 BPM, eighth-note grid
  nextNoteAt = ac.currentTime + 0.06; musicStep = 0;
  musicTimer = setInterval(() => {
    if (!ctx) return;
    while (nextNoteAt < ctx.currentTime + 0.14) { // lookahead window
      if (!muted) scheduleStep(musicStep, nextNoteAt);
      nextNoteAt += eighth; musicStep = (musicStep + 1) % 64;
    }
  }, 27);
}
