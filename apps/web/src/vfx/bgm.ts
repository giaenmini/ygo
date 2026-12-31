import { Howl } from 'howler';

const BGM_KEY = 'yugi_h5_bgm_v1';
const LOBBY_SRC = '/sounds/ygo.m4a';
const LOBBY_VOLUME = 0.28;
const LOBBY_REST_MS = 12000;
const LOBBY_FIRST_FADE_MS = 2500;
const LOBBY_REPLAY_FADE_MS = 2000;
const LOBBY_EXIT_FADE_MS = 600;
const TARGET_GAIN = 0.22;
const STEP_SEC = 0.34;
const LOOKAHEAD_SEC = 0.2;

let ctx: AudioContext | null = null;
let masterGain: GainNode | null = null;
let noiseBuffer: AudioBuffer | null = null;
let droneNodes: { oscs: OscillatorNode[]; gain: GainNode } | null = null;
let schedulerId: ReturnType<typeof setInterval> | null = null;
let nextStepTime = 0;
let stepIndex = 0;
let inMatchActive = false;
let listenersBound = false;

function readEnabled(): boolean {
  try {
    const saved = localStorage.getItem(BGM_KEY);
    if (saved === '0') return false;
    return true;
  } catch {
    return true;
  }
}

function saveEnabled(enabled: boolean): void {
  try {
    localStorage.setItem(BGM_KEY, enabled ? '1' : '0');
  } catch {
    return;
  }
}

let enabledState = readEnabled();

function ensureContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (ctx) return ctx;
  const AudioCtor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtor) return null;
  ctx = new AudioCtor();
  masterGain = ctx.createGain();
  masterGain.gain.setValueAtTime(0.0001, ctx.currentTime);
  masterGain.connect(ctx.destination);
  const length = Math.floor(ctx.sampleRate * 0.25);
  noiseBuffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = noiseBuffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) {
    data[i] = Math.random() * 2 - 1;
  }
  return ctx;
}

function startDrone(audio: AudioContext, dest: GainNode): void {
  if (droneNodes) return;
  const droneGain = audio.createGain();
  const filter = audio.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(220, audio.currentTime);
  droneGain.gain.setValueAtTime(0.032, audio.currentTime);
  filter.connect(droneGain);
  droneGain.connect(dest);

  const osc1 = audio.createOscillator();
  osc1.type = 'sine';
  osc1.frequency.setValueAtTime(73.42, audio.currentTime);
  osc1.connect(filter);

  const osc2 = audio.createOscillator();
  osc2.type = 'triangle';
  osc2.frequency.setValueAtTime(110, audio.currentTime);
  const overtoneGain = audio.createGain();
  overtoneGain.gain.setValueAtTime(0.28, audio.currentTime);
  osc2.connect(overtoneGain);
  overtoneGain.connect(filter);

  osc1.start();
  osc2.start();
  droneNodes = { oscs: [osc1, osc2], gain: droneGain };
}

function stopDrone(): void {
  if (!droneNodes) return;
  const current = droneNodes;
  droneNodes = null;
  for (const osc of current.oscs) {
    try {
      osc.stop();
      osc.disconnect();
    } catch {
      continue;
    }
  }
  current.gain.disconnect();
}

function playDeepDrum(audio: AudioContext, dest: GainNode, time: number, vel: number): void {
  const osc = audio.createOscillator();
  const filter = audio.createBiquadFilter();
  const gain = audio.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(92, time);
  osc.frequency.exponentialRampToValueAtTime(40, time + 0.24);
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(240, time);
  gain.gain.setValueAtTime(0.0001, time);
  gain.gain.linearRampToValueAtTime(0.75 * vel, time + 0.006);
  gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.36);
  osc.connect(filter);
  filter.connect(gain);
  gain.connect(dest);
  osc.start(time);
  osc.stop(time + 0.38);
}

function playGhostTom(audio: AudioContext, dest: GainNode, time: number, vel: number): void {
  const osc = audio.createOscillator();
  const filter = audio.createBiquadFilter();
  const gain = audio.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(152, time);
  osc.frequency.exponentialRampToValueAtTime(78, time + 0.11);
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(420, time);
  gain.gain.setValueAtTime(0.0001, time);
  gain.gain.linearRampToValueAtTime(0.24 * vel, time + 0.004);
  gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.14);
  osc.connect(filter);
  filter.connect(gain);
  gain.connect(dest);
  osc.start(time);
  osc.stop(time + 0.16);
}

function playMutedBrush(audio: AudioContext, dest: GainNode, time: number, vel: number): void {
  if (!noiseBuffer) return;
  const src = audio.createBufferSource();
  const filter = audio.createBiquadFilter();
  const gain = audio.createGain();
  src.buffer = noiseBuffer;
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(900, time);
  filter.Q.setValueAtTime(1.6, time);
  gain.gain.setValueAtTime(0.0001, time);
  gain.gain.linearRampToValueAtTime(0.11 * vel, time + 0.003);
  gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.06);
  src.connect(filter);
  filter.connect(gain);
  gain.connect(dest);
  src.start(time);
  src.stop(time + 0.08);
}

function scheduleBeat(audio: AudioContext, dest: GainNode, step: number, time: number): void {
  const pos = step % 8;
  const bar = Math.floor(step / 8) % 4;
  if (pos === 0) playDeepDrum(audio, dest, time, bar === 0 ? 1 : 0.85);
  if (pos === 2) playGhostTom(audio, dest, time, bar === 2 ? 0.55 : 0.36);
  if (pos === 3) playDeepDrum(audio, dest, time, 0.48);
  if (pos === 4) playDeepDrum(audio, dest, time, bar === 3 ? 0.72 : 0.6);
  if (pos === 6) playMutedBrush(audio, dest, time, 0.45);
  if (pos === 7) playGhostTom(audio, dest, time, 0.28);
}

function stopLoop(): void {
  if (schedulerId !== null) {
    clearInterval(schedulerId);
    schedulerId = null;
  }
  if (ctx && masterGain) {
    const now = ctx.currentTime;
    masterGain.gain.cancelScheduledValues(now);
    masterGain.gain.setValueAtTime(Math.max(0.0001, masterGain.gain.value), now);
    masterGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
  }
  stopDrone();
}

function startLoop(allowResume: boolean): void {
  if (!enabledState || !inMatchActive || document.hidden) {
    stopLoop();
    return;
  }
  const audio = ensureContext();
  if (!audio || !masterGain) return;
  if (audio.state === 'suspended') {
    if (!allowResume) return;
    audio.resume().then(() => {
      if (enabledState && inMatchActive && !document.hidden) startLoop(false);
    }).catch(() => undefined);
    return;
  }
  startDrone(audio, masterGain);
  const now = audio.currentTime;
  masterGain.gain.cancelScheduledValues(now);
  masterGain.gain.setValueAtTime(Math.max(0.0001, masterGain.gain.value), now);
  masterGain.gain.linearRampToValueAtTime(TARGET_GAIN, now + 0.28);
  if (schedulerId !== null) return;
  nextStepTime = audio.currentTime + 0.05;
  schedulerId = setInterval(() => {
    if (!ctx || !masterGain || !enabledState || !inMatchActive || document.hidden) {
      stopLoop();
      return;
    }
    while (nextStepTime < ctx.currentTime + LOOKAHEAD_SEC) {
      scheduleBeat(ctx, masterGain, stepIndex, nextStepTime);
      stepIndex += 1;
      nextStepTime += STEP_SEC;
    }
  }, 80);
}

let lobby: Howl | null = null;
let lobbyId: number | null = null;
let lobbyRest = 0;
let lobbyMounted = false;
let lobbyHeld = false;
let lobbyUnlocked = false;

function clearLobbyRest(): void {
  window.clearTimeout(lobbyRest);
  lobbyRest = 0;
}

function ensureLobby(): Howl {
  lobby ??= new Howl({
    src: [LOBBY_SRC],
    volume: 0,
    onend: () => {
      lobbyId = null;
      clearLobbyRest();
      lobbyRest = window.setTimeout(() => {
        lobbyRest = 0;
        playLobby(LOBBY_REPLAY_FADE_MS);
      }, LOBBY_REST_MS);
    },
    onloaderror: (_id, error) => console.error('Không tải được nhạc sảnh', error),
  });
  return lobby;
}

function playLobby(fadeMs: number): void {
  if (!lobbyMounted || lobbyHeld || !lobbyUnlocked || !enabledState || document.hidden) return;
  if (lobbyId !== null) return;
  clearLobbyRest();
  const howl = ensureLobby();
  howl.off('play');
  howl.stop();
  howl.volume(0);
  const id = howl.play();
  lobbyId = id;
  howl.once('play', () => howl.fade(0, LOBBY_VOLUME, fadeMs, id), id);
}

function silenceLobby(fadeMs: number): void {
  clearLobbyRest();
  const howl = lobby;
  const id = lobbyId;
  lobbyId = null;
  if (!howl || id === null) return;
  howl.off('play');
  if (fadeMs <= 0 || !howl.playing(id)) {
    howl.stop(id);
    return;
  }
  howl.fade(Number(howl.volume(id)), 0, fadeMs, id);
  window.setTimeout(() => howl.stop(id), fadeMs + 40);
}

export function enterLobbyMusic(): () => void {
  lobbyMounted = true;
  lobbyHeld = false;
  const wake = () => {
    lobbyUnlocked = true;
    if (lobbyRest === 0) playLobby(LOBBY_FIRST_FADE_MS);
  };
  const onVisibility = () => {
    if (lobbyId !== null) {
      if (document.hidden) lobby?.pause(lobbyId);
      else lobby?.play(lobbyId);
    } else if (!document.hidden && lobbyRest === 0) {
      playLobby(LOBBY_REPLAY_FADE_MS);
    }
  };
  window.addEventListener('pointerup', wake, true);
  window.addEventListener('keydown', wake, true);
  document.addEventListener('visibilitychange', onVisibility);
  playLobby(LOBBY_FIRST_FADE_MS);
  return () => {
    window.removeEventListener('pointerup', wake, true);
    window.removeEventListener('keydown', wake, true);
    document.removeEventListener('visibilitychange', onVisibility);
    lobbyMounted = false;
    silenceLobby(LOBBY_EXIT_FADE_MS);
  };
}

export function holdLobbyMusic(): void {
  lobbyHeld = true;
  silenceLobby(LOBBY_EXIT_FADE_MS);
}

export function releaseLobbyMusic(): void {
  if (!lobbyHeld) return;
  lobbyHeld = false;
  playLobby(LOBBY_REPLAY_FADE_MS);
}

export function isBgmEnabled(): boolean {
  return enabledState;
}

export function setBgmEnabled(enabled: boolean): void {
  enabledState = enabled;
  saveEnabled(enabled);
  if (enabled) {
    startLoop(true);
    playLobby(LOBBY_REPLAY_FADE_MS);
  } else {
    stopLoop();
    silenceLobby(0);
  }
}

export function syncBgmPlayback(inMatch: boolean): void {
  inMatchActive = inMatch;
  if (inMatch) startLoop(false);
  else stopLoop();
}

export function unlockBgmOnGesture(): void {
  if (listenersBound || typeof window === 'undefined') return;
  listenersBound = true;
  const wake = () => {
    if (enabledState && inMatchActive) startLoop(true);
  };
  window.addEventListener('pointerdown', wake, { capture: true, passive: true });
  window.addEventListener('keydown', wake, { capture: true, passive: true });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stopLoop();
    else if (enabledState && inMatchActive) startLoop(false);
  });
}