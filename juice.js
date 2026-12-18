// juice.js — generic game-feel helpers, written for Rifky's bounty sprints.
// Principles adapted from gamedev-skills/awesome-gamedev-agent-skills
// `game-feel` (Apache-2.0): trauma^2 shake, tiered feedback, return-to-rest.
// No third-party code copied. Works in browser; pure parts testable in Node.

export const ease = {
  outCubic: (t) => 1 - Math.pow(1 - t, 3),
  outExpo: (t) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t)),
  inOutQuad: (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2),
  outBack: (t, s = 1.70158) => 1 + (s + 1) * Math.pow(t - 1, 3) + s * Math.pow(t - 1, 2),
};

// Trauma-based screen shake: add trauma on events, read offset each frame.
export class Shake {
  constructor({ maxOffset = 14, decay = 1.6, strength = 0.8 } = {}) {
    this.trauma = 0; this.maxOffset = maxOffset;
    this.decay = decay; this.strength = strength; this.t = 0;
  }
  add(amount) { this.trauma = Math.min(1, this.trauma + Math.max(0, amount)); }
  // dt in seconds (real time, not scaled). Returns {x, y, rot} offsets.
  update(dt) {
    this.t += dt;
    this.trauma = Math.max(0, this.trauma - this.decay * dt);
    const s = this.trauma * this.trauma * this.strength;
    return {
      x: this.maxOffset * s * Math.sin(this.t * 47.3),
      y: this.maxOffset * s * Math.sin(this.t * 39.1 + 1.7),
      rot: 0.02 * s * Math.sin(this.t * 31.7),
    };
  }
}

// Tiny pooled particle burst (confetti/sparks). Canvas-agnostic state.
export class Particles {
  constructor(max = 300) { this.pool = []; this.max = max; }
  burst(x, y, { count = 16, colors = ["#ffd166", "#ef476f", "#06d6a0", "#118ab2"],
                 speed = 260, gravity = 520, life = 0.9 } = {}) {
    for (let i = 0; i < count && this.pool.length < this.max; i++) {
      const a = Math.random() * Math.PI * 2, v = speed * (0.35 + Math.random() * 0.85);
      this.pool.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - speed * 0.45,
        g: gravity, age: 0, life: life * (0.6 + Math.random() * 0.7),
        size: 3 + Math.random() * 5, rot: Math.random() * Math.PI,
        vr: (Math.random() - 0.5) * 12,
        color: colors[(Math.random() * colors.length) | 0] });
    }
  }
  update(dt) {
    this.pool = this.pool.filter((p) => (p.age += dt) < p.life);
    for (const p of this.pool) {
      p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
    }
    return this.pool;
  }
  draw(ctx) {
    for (const p of this.pool) {
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
      ctx.globalAlpha = Math.max(0, 1 - p.age / p.life);
      ctx.fillStyle = p.color; ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.62);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }
}

// Synth SFX: one call per action, pitch jitter so repeats don't grate.
// kind: 'tick' | 'play' | 'win' | 'lose' | 'flip'. Browser only.
let actx = null;
export function sfx(kind, { volume = 0.25 } = {}) {
  if (typeof window === "undefined") return false;
  actx = actx || new (window.AudioContext || window.webkitAudioContext)();
  if (actx.state === "suspended") actx.resume();
  const presets = {
    tick: [880, 0.05, "sine"], flip: [520, 0.07, "triangle"],
    play: [330, 0.12, "triangle"], win: [660, 0.35, "sine"],
    lose: [196, 0.4, "sawtooth"],
  };
  const [freq, dur, type] = presets[kind] || presets.tick;
  const t0 = actx.currentTime, jitter = 0.95 + Math.random() * 0.1;
  const osc = actx.createOscillator(), gain = actx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq * jitter, t0);
  osc.frequency.exponentialRampToValueAtTime(
    Math.max(40, freq * jitter * (kind === "win" ? 1.5 : 0.6)), t0 + dur);
  gain.gain.setValueAtTime(volume, t0);
  gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  osc.connect(gain).connect(actx.destination);
  osc.start(t0); osc.stop(t0 + dur + 0.02);
  return true;
}

// Stagger helper: delay (ms) for the i-th dealt/animated element.
export const stagger = (i, stepMs = 55) => i * stepMs;
