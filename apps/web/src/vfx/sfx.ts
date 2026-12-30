export type SfxName =
  | 'uiClick'
  | 'draw'
  | 'setCard'
  | 'summon'
  | 'summonBoss'
  | 'bossFusion'
  | 'bossXyz'
  | 'bossSynchro'
  | 'spell'
  | 'trap'
  | 'attack'
  | 'hit'
  | 'hitHeavy'
  | 'destroy'
  | 'heal'
  | 'turnMine'
  | 'turnOpp'
  | 'victory'
  | 'defeat';

const SFX_KEY = 'yugi_h5_sfx_v1';

let audioCtx: AudioContext | null = null;
let masterGain: GainNode | null = null;
let noiseBuf: AudioBuffer | null = null;
let unlockBound = false;
let enabled = readInitialEnabled();

function readInitialEnabled(): boolean {
  try {
    const saved = localStorage.getItem(SFX_KEY);
    if (saved === '0') return false;
    return true;
  } catch {
    return true;
  }
}

export function isSfxEnabled(): boolean {
  return enabled;
}

export function setSfxEnabled(next: boolean): void {
  enabled = next;
  try {
    localStorage.setItem(SFX_KEY, next ? '1' : '0');
  } catch {
    return;
  }
}

function getContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const Ctor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    try {
      audioCtx = new Ctor();
      const comp = audioCtx.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.knee.value = 18;
      comp.ratio.value = 6;
      comp.attack.value = 0.004;
      comp.release.value = 0.14;
      masterGain = audioCtx.createGain();
      masterGain.gain.value = 0.42;
      masterGain.connect(comp);
      comp.connect(audioCtx.destination);
    } catch {
      return null;
    }
  }
  return audioCtx;
}

function getNoiseBuffer(ctx: AudioContext): AudioBuffer {
  if (noiseBuf && noiseBuf.sampleRate === ctx.sampleRate) return noiseBuf;
  const len = Math.floor(ctx.sampleRate * 1.4);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i += 1) {
    data[i] = Math.random() * 2 - 1;
  }
  noiseBuf = buf;
  return buf;
}

export function unlockSfx(): void {
  const ctx = getContext();
  if (!ctx) return;
  if (ctx.state === 'suspended') {
    ctx.resume().catch(() => undefined);
  }
}

export function bindSfxUnlock(): void {
  if (unlockBound || typeof window === 'undefined') return;
  unlockBound = true;
  const onGesture = () => {
    unlockSfx();
  };
  window.addEventListener('pointerdown', onGesture, { passive: true });
  window.addEventListener('keydown', onGesture, { passive: true });
}

function playTone(
  ctx: AudioContext,
  out: AudioNode,
  opts: {
    freq: number;
    toFreq?: number;
    type?: OscillatorType;
    gain: number;
    delay?: number;
    dur: number;
  }
): void {
  const t0 = ctx.currentTime + (opts.delay ?? 0);
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = opts.type ?? 'triangle';
  osc.frequency.setValueAtTime(Math.max(20, opts.freq), t0);
  if (opts.toFreq !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, opts.toFreq), t0 + opts.dur);
  }
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.linearRampToValueAtTime(opts.gain, t0 + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + opts.dur);
  osc.connect(g);
  g.connect(out);
  osc.start(t0);
  osc.stop(t0 + opts.dur + 0.02);
}

function playNoise(
  ctx: AudioContext,
  out: AudioNode,
  opts: {
    freq: number;
    toFreq?: number;
    q?: number;
    filterType?: BiquadFilterType;
    gain: number;
    delay?: number;
    dur: number;
  }
): void {
  const t0 = ctx.currentTime + (opts.delay ?? 0);
  const src = ctx.createBufferSource();
  src.buffer = getNoiseBuffer(ctx);
  const filter = ctx.createBiquadFilter();
  filter.type = opts.filterType ?? 'bandpass';
  filter.frequency.setValueAtTime(Math.max(60, opts.freq), t0);
  if (opts.toFreq !== undefined) {
    filter.frequency.exponentialRampToValueAtTime(Math.max(60, opts.toFreq), t0 + opts.dur);
  }
  filter.Q.value = opts.q ?? 1.4;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.linearRampToValueAtTime(opts.gain, t0 + 0.006);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + opts.dur);
  src.connect(filter);
  filter.connect(g);
  g.connect(out);
  src.start(t0);
  src.stop(t0 + opts.dur + 0.03);
}

export function playSfx(name: SfxName): void {
  if (!enabled) return;
  const ctx = getContext();
  if (!ctx || !masterGain) return;
  if (ctx.state === 'suspended') {
    ctx.resume().catch(() => undefined);
  }
  const out = masterGain;

  switch (name) {
    case 'uiClick':
      playTone(ctx, out, { freq: 520, toFreq: 260, type: 'triangle', gain: 0.14, dur: 0.05 });
      return;
    case 'draw':
      playNoise(ctx, out, { freq: 1800, toFreq: 3600, q: 1.2, filterType: 'bandpass', gain: 0.16, dur: 0.09 });
      return;
    case 'setCard':
      playTone(ctx, out, { freq: 150, toFreq: 68, type: 'triangle', gain: 0.24, dur: 0.08 });
      playNoise(ctx, out, { freq: 900, toFreq: 420, q: 1.6, filterType: 'lowpass', gain: 0.14, dur: 0.06 });
      return;
    case 'summon':
      playTone(ctx, out, { freq: 145, toFreq: 52, type: 'sine', gain: 0.42, dur: 0.19 });
      playTone(ctx, out, { freq: 290, toFreq: 196, type: 'triangle', gain: 0.12, dur: 0.18 });
      playNoise(ctx, out, { freq: 720, toFreq: 260, filterType: 'lowpass', gain: 0.22, dur: 0.11 });
      return;
    case 'summonBoss':
      playTone(ctx, out, { freq: 110, toFreq: 38, type: 'sine', gain: 0.56, dur: 0.42 });
      playTone(ctx, out, { freq: 146.8, type: 'sawtooth', gain: 0.14, dur: 0.48, delay: 0.03 });
      playTone(ctx, out, { freq: 220, type: 'triangle', gain: 0.16, dur: 0.52, delay: 0.05 });
      playTone(ctx, out, { freq: 293.7, type: 'triangle', gain: 0.14, dur: 0.56, delay: 0.09 });
      playNoise(ctx, out, { freq: 520, toFreq: 180, filterType: 'lowpass', gain: 0.28, dur: 0.24 });
      return;
    case 'bossFusion':
      playNoise(ctx, out, { freq: 260, toFreq: 2400, q: 2.2, filterType: 'bandpass', gain: 0.26, dur: 0.34 });
      playTone(ctx, out, { freq: 146.8, toFreq: 73.4, type: 'sine', gain: 0.52, dur: 0.55, delay: 0.16 });
      playTone(ctx, out, { freq: 293.7, type: 'sawtooth', gain: 0.11, dur: 0.62, delay: 0.18 });
      playTone(ctx, out, { freq: 349.2, type: 'triangle', gain: 0.14, dur: 0.62, delay: 0.22 });
      playTone(ctx, out, { freq: 440, type: 'triangle', gain: 0.14, dur: 0.68, delay: 0.26 });
      return;
    case 'bossXyz':
      playTone(ctx, out, { freq: 220, toFreq: 42, type: 'sine', gain: 0.58, dur: 0.48 });
      playTone(ctx, out, { freq: 920, toFreq: 540, type: 'square', gain: 0.07, dur: 0.12, delay: 0.08 });
      playTone(ctx, out, { freq: 660, toFreq: 330, type: 'triangle', gain: 0.16, dur: 0.5, delay: 0.14 });
      playTone(ctx, out, { freq: 1320, type: 'sine', gain: 0.09, dur: 0.55, delay: 0.2 });
      playNoise(ctx, out, { freq: 1400, toFreq: 300, q: 3, filterType: 'bandpass', gain: 0.24, dur: 0.32 });
      return;
    case 'bossSynchro':
      [587.3, 740, 880, 1174.7].forEach((f, idx) => {
        playTone(ctx, out, { freq: f, type: 'sine', gain: 0.12, dur: 0.42, delay: idx * 0.055 });
      });
      playTone(ctx, out, { freq: 110, toFreq: 48, type: 'sine', gain: 0.48, dur: 0.38, delay: 0.2 });
      playNoise(ctx, out, { freq: 3600, toFreq: 1200, q: 2, filterType: 'highpass', gain: 0.16, delay: 0.2, dur: 0.22 });
      return;
    case 'spell':
      [440, 554.4, 659.3, 880].forEach((f, idx) => {
        playTone(ctx, out, { freq: f, type: 'sine', gain: 0.09, dur: 0.34, delay: idx * 0.045 });
      });
      playNoise(ctx, out, { freq: 2400, toFreq: 4800, q: 2.4, filterType: 'bandpass', gain: 0.1, dur: 0.26 });
      return;
    case 'trap':
      playTone(ctx, out, { freq: 880, toFreq: 220, type: 'sawtooth', gain: 0.16, dur: 0.16 });
      playTone(ctx, out, { freq: 185, toFreq: 98, type: 'triangle', gain: 0.28, dur: 0.26, delay: 0.04 });
      playNoise(ctx, out, { freq: 2100, toFreq: 680, q: 2.2, filterType: 'bandpass', gain: 0.2, dur: 0.14 });
      return;
    case 'attack':
      playNoise(ctx, out, { freq: 580, toFreq: 2800, q: 1.5, filterType: 'bandpass', gain: 0.24, dur: 0.14 });
      playTone(ctx, out, { freq: 420, toFreq: 150, type: 'triangle', gain: 0.16, dur: 0.14 });
      return;
    case 'hit':
      playTone(ctx, out, { freq: 150, toFreq: 44, type: 'sine', gain: 0.46, dur: 0.2 });
      playNoise(ctx, out, { freq: 1100, toFreq: 240, filterType: 'lowpass', gain: 0.28, dur: 0.15 });
      return;
    case 'hitHeavy':
      playTone(ctx, out, { freq: 120, toFreq: 34, type: 'sine', gain: 0.62, dur: 0.38 });
      playTone(ctx, out, { freq: 86, toFreq: 40, type: 'sawtooth', gain: 0.14, dur: 0.26 });
      playNoise(ctx, out, { freq: 1600, toFreq: 180, filterType: 'lowpass', gain: 0.36, dur: 0.32 });
      return;
    case 'destroy':
      [0, 0.04, 0.085, 0.13].forEach((d, idx) => {
        playNoise(ctx, out, {
          freq: 2800 - idx * 380,
          toFreq: 720,
          q: 3.1,
          filterType: 'bandpass',
          gain: 0.18 - idx * 0.025,
          delay: d,
          dur: 0.12,
        });
      });
      playTone(ctx, out, { freq: 180, toFreq: 60, type: 'triangle', gain: 0.24, dur: 0.22 });
      return;
    case 'heal':
      [392, 493.9, 587.3, 784].forEach((f, idx) => {
        playTone(ctx, out, { freq: f, type: 'sine', gain: 0.1, dur: 0.36, delay: idx * 0.06 });
      });
      return;
    case 'turnMine':
      playTone(ctx, out, { freq: 196, toFreq: 193, type: 'sine', gain: 0.22, dur: 0.65 });
      playTone(ctx, out, { freq: 392, toFreq: 386, type: 'triangle', gain: 0.09, dur: 0.48 });
      return;
    case 'turnOpp':
      playTone(ctx, out, { freq: 164, toFreq: 120, type: 'triangle', gain: 0.12, dur: 0.22 });
      return;
    case 'victory':
      [261.6, 329.6, 392, 523.3].forEach((f, idx) => {
        playTone(ctx, out, { freq: f, type: 'triangle', gain: 0.16, dur: 0.9, delay: idx * 0.09 });
      });
      playTone(ctx, out, { freq: 130.8, type: 'sine', gain: 0.3, dur: 1.1 });
      return;
    case 'defeat':
      [220, 196, 164.8, 130.8].forEach((f, idx) => {
        playTone(ctx, out, { freq: f, type: 'triangle', gain: 0.16, dur: 0.72, delay: idx * 0.14 });
      });
      return;
  }
}
