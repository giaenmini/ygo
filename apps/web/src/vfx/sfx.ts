import { Howl, Howler } from 'howler';

export type SfxName =
  | 'uiClick'
  | 'shuffle'
  | 'draw'
  | 'setCard'
  | 'summon'
  | 'summonBoss'
  | 'specialSummon'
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
  | 'defeat'
  | 'phaseChange'
  | 'directAttack'
  | 'cardPick'
  | 'cardDrop'
  | 'playerEnter';

type SfxFileKey =
  | 'shuffle'
  | 'draw'
  | 'summon'
  | 'activate'
  | 'attack'
  | 'destroyed'
  | 'damage'
  | 'button'
  | 'set'
  | 'nextturn'
  | 'phase'
  | 'directattack'
  | 'cardpick'
  | 'carddrop'
  | 'playerenter';

const SFX_FILES: Record<SfxFileKey, string> = {
  shuffle: 'shuffle.wav',
  draw: 'draw.wav',
  summon: 'summon.wav',
  activate: 'activate.wav',
  attack: 'attack.wav',
  destroyed: 'destroyed.wav',
  damage: 'damage.wav',
  button: 'button.wav',
  set: 'set.wav',
  nextturn: 'nextturn.wav',
  phase: 'phase.wav',
  directattack: 'directattack.wav',
  cardpick: 'cardpick.wav',
  carddrop: 'carddrop.wav',
  playerenter: 'playerenter.wav',
};

const SFX_KEY = 'yugi_h5_sfx_v1';
const HAS_SPECIAL_SUMMON_WAV: boolean = true;
const SPECIAL_SUMMON_FILE = 'specialsummon.wav';
const SHUFFLE_LEAD_MS = 460;
const OPENING_DRAW_GAP_MS = 120;
const SYNTH_GAIN = 0.52;

const howlCache = new Map<SfxFileKey, Howl>();
let specialSummonHowl: Howl | null = null;
const scheduledTimers = new Set<ReturnType<typeof setTimeout>>();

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

export function clearSfxTimers(): void {
  scheduledTimers.forEach((id) => clearTimeout(id));
  scheduledTimers.clear();
}

export function setSfxEnabled(next: boolean): void {
  enabled = next;
  if (masterGain && audioCtx) {
    masterGain.gain.setValueAtTime(next ? SYNTH_GAIN : 0, audioCtx.currentTime);
  }
  if (!next) {
    clearSfxTimers();
    howlCache.forEach((howl) => {
      howl.mute(true);
      howl.stop();
    });
    if (specialSummonHowl) {
      specialSummonHowl.mute(true);
      specialSummonHowl.stop();
    }
  } else {
    howlCache.forEach((howl) => {
      howl.mute(false);
    });
    if (specialSummonHowl) {
      specialSummonHowl.mute(false);
    }
  }
  try {
    localStorage.setItem(SFX_KEY, next ? '1' : '0');
  } catch {
    return;
  }
}

function getHowl(key: SfxFileKey): Howl | null {
  if (typeof window === 'undefined') return null;
  const cached = howlCache.get(key);
  if (cached) return cached;
  const howl = new Howl({
    src: [`${import.meta.env.BASE_URL}sounds/${SFX_FILES[key]}`],
    preload: true,
    volume: 0.6,
    mute: !enabled,
    onloaderror: (_id, error) => console.error(`Không tải được SFX ${SFX_FILES[key]}`, error),
  });
  howlCache.set(key, howl);
  return howl;
}

function getSpecialSummonHowl(): Howl | null {
  if (!HAS_SPECIAL_SUMMON_WAV || typeof window === 'undefined') return null;
  if (specialSummonHowl) return specialSummonHowl;
  specialSummonHowl = new Howl({
    src: [`${import.meta.env.BASE_URL}sounds/${SPECIAL_SUMMON_FILE}`],
    preload: true,
    volume: 0.65,
    mute: !enabled,
    onloaderror: (_id, error) => console.error(`Không tải được SFX ${SPECIAL_SUMMON_FILE}`, error),
  });
  return specialSummonHowl;
}

export function hasSpecialSummonWav(): boolean {
  return HAS_SPECIAL_SUMMON_WAV;
}

export function preloadSfx(): void {
  (Object.keys(SFX_FILES) as SfxFileKey[]).forEach((key) => {
    getHowl(key);
  });
  if (HAS_SPECIAL_SUMMON_WAV) getSpecialSummonHowl();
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
      masterGain.gain.value = enabled ? SYNTH_GAIN : 0;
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
  if (ctx && ctx.state === 'suspended') {
    ctx.resume().catch(() => undefined);
  }
  const hCtx = Howler.ctx;
  if (hCtx && hCtx.state === 'suspended') {
    hCtx.resume().catch(() => undefined);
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

function playSample(key: SfxFileKey, volume: number, rate = 1): void {
  if (!enabled) return;
  const howl = getHowl(key);
  if (!howl) return;
  howl.mute(false);
  const id = howl.play();
  howl.volume(volume, id);
  if (rate !== 1) howl.rate(rate, id);
}

function withSynth(fn: (ctx: AudioContext, out: GainNode) => void): void {
  if (!enabled) return;
  const ctx = getContext();
  if (!ctx || !masterGain) return;
  if (ctx.state === 'suspended') {
    ctx.resume().catch(() => undefined);
  }
  fn(ctx, masterGain);
}

export function scheduleSfx(name: SfxName, delayMs: number): void {
  if (!enabled) return;
  const id = setTimeout(() => {
    scheduledTimers.delete(id);
    playSfx(name);
  }, delayMs);
  scheduledTimers.add(id);
}

export function playOpeningDrawSequence(count: number): void {
  if (!enabled) return;
  playSfx('shuffle');
  const draws = Math.max(0, Math.min(count, 5));
  for (let i = 0; i < draws; i += 1) {
    scheduleSfx('draw', SHUFFLE_LEAD_MS + i * OPENING_DRAW_GAP_MS);
  }
}

export function playSfx(name: SfxName): void {
  if (!enabled) return;

  switch (name) {
    case 'uiClick':
      playSample('button', 0.55);
      return;
    case 'shuffle':
      playSample('shuffle', 0.6);
      return;
    case 'draw':
      playSample('draw', 0.58);
      return;
    case 'setCard':
      playSample('set', 0.62);
      return;
    case 'summon':
      playSample('summon', 0.62);
      return;
    case 'specialSummon': {
      const howl = getSpecialSummonHowl();
      if (howl) {
        howl.mute(false);
        const id = howl.play();
        howl.volume(0.65, id);
        return;
      }
      playSample('summon', 0.65, 0.86);
      withSynth((ctx, out) => {
        playTone(ctx, out, { freq: 110, toFreq: 42, type: 'sine', gain: 0.32, dur: 0.38 });
        playTone(ctx, out, { freq: 220, type: 'triangle', gain: 0.14, dur: 0.44, delay: 0.04 });
      });
      return;
    }
    case 'summonBoss':
      playSample('summon', 0.65, 0.86);
      withSynth((ctx, out) => {
        playTone(ctx, out, { freq: 110, toFreq: 42, type: 'sine', gain: 0.32, dur: 0.38 });
        playTone(ctx, out, { freq: 220, type: 'triangle', gain: 0.14, dur: 0.44, delay: 0.04 });
      });
      return;
    case 'bossFusion':
      playSample('summon', 0.65, 0.88);
      withSynth((ctx, out) => {
        playNoise(ctx, out, { freq: 300, toFreq: 2200, q: 2.2, filterType: 'bandpass', gain: 0.18, dur: 0.28 });
        playTone(ctx, out, { freq: 293.7, type: 'triangle', gain: 0.14, dur: 0.52, delay: 0.06 });
        playTone(ctx, out, { freq: 440, type: 'triangle', gain: 0.14, dur: 0.56, delay: 0.12 });
      });
      return;
    case 'bossXyz':
      playSample('summon', 0.65, 0.82);
      withSynth((ctx, out) => {
        playTone(ctx, out, { freq: 660, toFreq: 330, type: 'triangle', gain: 0.16, dur: 0.46, delay: 0.06 });
        playTone(ctx, out, { freq: 1320, type: 'sine', gain: 0.1, dur: 0.48, delay: 0.12 });
      });
      return;
    case 'bossSynchro':
      playSample('summon', 0.65, 0.94);
      withSynth((ctx, out) => {
        [587.3, 740, 880, 1174.7].forEach((f, idx) => {
          playTone(ctx, out, { freq: f, type: 'sine', gain: 0.12, dur: 0.38, delay: idx * 0.05 });
        });
      });
      return;
    case 'spell':
    case 'trap':
      playSample('activate', 0.6);
      return;
    case 'attack':
      playSample('attack', 0.62);
      return;
    case 'destroy':
      playSample('destroyed', 0.62);
      return;
    case 'hit':
      playSample('damage', 0.6);
      return;
    case 'hitHeavy':
      playSample('damage', 0.65, 0.96);
      return;
    case 'heal':
      withSynth((ctx, out) => {
        [392, 493.9, 587.3, 784].forEach((f, idx) => {
          playTone(ctx, out, { freq: f, type: 'sine', gain: 0.12, dur: 0.36, delay: idx * 0.06 });
        });
      });
      return;
    case 'turnMine':
      playSample('nextturn', 0.62);
      return;
    case 'turnOpp':
      playSample('nextturn', 0.44, 0.94);
      return;
    case 'phaseChange':
      playSample('phase', 0.56);
      return;
    case 'directAttack':
      playSample('directattack', 0.66);
      return;
    case 'cardPick':
      playSample('cardpick', 0.55);
      return;
    case 'cardDrop':
      playSample('carddrop', 0.55);
      return;
    case 'playerEnter':
      playSample('playerenter', 0.62);
      return;
    case 'victory':
      withSynth((ctx, out) => {
        [261.6, 329.6, 392, 523.3].forEach((f, idx) => {
          playTone(ctx, out, { freq: f, type: 'triangle', gain: 0.18, dur: 0.9, delay: idx * 0.09 });
        });
        playTone(ctx, out, { freq: 130.8, type: 'sine', gain: 0.3, dur: 1.1 });
      });
      return;
    case 'defeat':
      withSynth((ctx, out) => {
        [220, 196, 164.8, 130.8].forEach((f, idx) => {
          playTone(ctx, out, { freq: f, type: 'triangle', gain: 0.18, dur: 0.72, delay: idx * 0.14 });
        });
      });
      return;
  }
}
