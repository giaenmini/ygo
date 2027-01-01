import { Howl, Howler } from 'howler';

export type ResultMusicKind = 'WIN' | 'LOSE';

const BGM_KEY = 'yugi_h5_bgm_v1';
const LOBBY_SRC = `${import.meta.env.BASE_URL}sounds/ygo.m4a`;
const DUEL_SRC = `${import.meta.env.BASE_URL}sounds/bgm_duel.mp3`;
const WIN_SRC = `${import.meta.env.BASE_URL}sounds/duelwin.mp3`;
const LOSE_SRC = `${import.meta.env.BASE_URL}sounds/duellose.mp3`;
const DECK_SRC = `${import.meta.env.BASE_URL}sounds/deck.mp3`;
const LOBBY_VOLUME = 0.28;
const LOBBY_REST_MS = 12000;
const LOBBY_FIRST_FADE_MS = 2500;
const LOBBY_REPLAY_FADE_MS = 2000;
const LOBBY_EXIT_FADE_MS = 600;
const DECK_VOLUME = 0.24;
const DECK_FADE_IN_MS = 900;
const DECK_FADE_OUT_MS = 500;
const DUEL_VOLUME = 0.22;
const DUEL_START_DELAY_MS = 500;
const DUEL_FADE_IN_MS = 1200;
const DUEL_FADE_OUT_MS = 600;
const DUEL_RESULT_FADE_OUT_MS = 200;
const RESULT_VOLUME = 0.45;

interface ActiveResult {
  howl: Howl;
  id: number;
  kind: ResultMusicKind;
  token: number;
}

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

function resumeHowler(): void {
  const audioCtx = Howler.ctx;
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => undefined);
  }
}

let enabledState = readEnabled();
let inMatchActive = false;
let listenersBound = false;

let lobby: Howl | null = null;
let lobbyId: number | null = null;
let lobbyRest = 0;
let lobbyStopTimer = 0;
let lobbyToken = 0;
let lobbyMounted = false;
let lobbyHeld = false;
let lobbyUnlocked = false;

let deck: Howl | null = null;
let deckId: number | null = null;
let deckFadingId: number | null = null;
let deckStopTimer = 0;
let deckToken = 0;
let deckMounted = false;

let duel: Howl | null = null;
let duelId: number | null = null;
let duelFadingId: number | null = null;
let duelDelayTimer = 0;
let duelStopTimer = 0;
let duelToken = 0;

const resultHowls: Partial<Record<ResultMusicKind, Howl>> = {};
let activeResult: ActiveResult | null = null;
let resultToken = 0;

function clearLobbyRest(): void {
  window.clearTimeout(lobbyRest);
  lobbyRest = 0;
}

function clearLobbyStop(): void {
  window.clearTimeout(lobbyStopTimer);
  lobbyStopTimer = 0;
}

function ensureLobby(): Howl {
  lobby ??= new Howl({
    src: [LOBBY_SRC],
    volume: 0,
    mute: !enabledState,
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
  if (!lobbyMounted || lobbyHeld || deckMounted || !lobbyUnlocked || !enabledState || document.hidden) return;
  if (lobbyId !== null) return;
  clearLobbyRest();
  clearLobbyStop();
  const howl = ensureLobby();
  const token = ++lobbyToken;
  howl.off('play');
  howl.stop();
  howl.mute(false);
  howl.volume(0);
  let faded = false;
  const applyFade = (playId: number) => {
    if (faded || token !== lobbyToken || !lobbyMounted || lobbyHeld || deckMounted || !enabledState || document.hidden) return;
    faded = true;
    howl.fade(0, LOBBY_VOLUME, fadeMs, playId);
  };
  howl.once('play', (playId) => applyFade(playId));
  const id = howl.play();
  lobbyId = id;
  if (howl.playing(id)) applyFade(id);
}

function silenceLobby(fadeMs: number): void {
  lobbyToken += 1;
  clearLobbyRest();
  clearLobbyStop();
  const howl = lobby;
  const id = lobbyId;
  lobbyId = null;
  if (!howl || id === null) return;
  howl.off('play');
  if (fadeMs <= 0 || !howl.playing(id)) {
    howl.stop(id);
    return;
  }
  const currentVol = Number(howl.volume(id));
  howl.fade(Number.isFinite(currentVol) ? currentVol : LOBBY_VOLUME, 0, fadeMs, id);
  lobbyStopTimer = window.setTimeout(() => {
    lobbyStopTimer = 0;
    howl.stop(id);
  }, fadeMs + 40);
}

function clearDeckStop(): void {
  window.clearTimeout(deckStopTimer);
  deckStopTimer = 0;
}

function ensureDeck(): Howl {
  deck ??= new Howl({
    src: [DECK_SRC],
    loop: true,
    preload: true,
    volume: 0,
    mute: !enabledState,
    onloaderror: (_id, error) => console.error('Không tải được nhạc soạn bài', error),
    onplayerror: () => {
      deck?.once('unlock', () => {
        if (deckMounted && !inMatchActive && enabledState && !document.hidden) {
          deckId = null;
          playDeck(DECK_FADE_IN_MS);
        }
      });
    },
  });
  return deck;
}

function playDeck(fadeMs: number): void {
  if (!deckMounted || inMatchActive || !enabledState || document.hidden) return;
  if (deckId !== null) return;
  clearDeckStop();
  deckFadingId = null;
  stopResultMusic();
  silenceLobby(DECK_FADE_OUT_MS);
  resumeHowler();
  const howl = ensureDeck();
  const token = ++deckToken;
  howl.off('play');
  howl.stop();
  howl.mute(false);
  howl.volume(0);
  let faded = false;
  const applyFade = (playId: number) => {
    if (faded || token !== deckToken || !deckMounted || inMatchActive || !enabledState || document.hidden) return;
    faded = true;
    howl.fade(0, DECK_VOLUME, fadeMs, playId);
  };
  howl.once('play', (playId) => applyFade(playId));
  const id = howl.play();
  deckId = id;
  if (howl.playing(id)) applyFade(id);
}

function stopDeck(fadeMs: number): void {
  deckToken += 1;
  clearDeckStop();
  const howl = deck;
  const targetId = deckId ?? deckFadingId;
  deckId = null;
  deckFadingId = null;
  if (!howl || targetId === null) return;
  howl.off('play');
  if (fadeMs <= 0 || !howl.playing(targetId)) {
    howl.stop(targetId);
    return;
  }
  const currentVol = Number(howl.volume(targetId));
  howl.fade(Number.isFinite(currentVol) ? currentVol : DECK_VOLUME, 0, fadeMs, targetId);
  deckFadingId = targetId;
  deckStopTimer = window.setTimeout(() => {
    deckStopTimer = 0;
    if (deckFadingId === targetId) deckFadingId = null;
    howl.stop(targetId);
  }, fadeMs + 40);
}

function clearDuelDelay(): void {
  window.clearTimeout(duelDelayTimer);
  duelDelayTimer = 0;
}

function clearDuelStop(): void {
  window.clearTimeout(duelStopTimer);
  duelStopTimer = 0;
}

function ensureDuel(): Howl {
  duel ??= new Howl({
    src: [DUEL_SRC],
    loop: true,
    preload: true,
    volume: 0,
    mute: !enabledState,
    onloaderror: (_id, error) => console.error('Không tải được nhạc trận đấu', error),
    onplayerror: () => {
      duel?.once('unlock', () => {
        if (inMatchActive && enabledState && !document.hidden) {
          duelId = null;
          playDuel();
        }
      });
    },
  });
  return duel;
}

function playDuel(): void {
  if (!inMatchActive || !enabledState || document.hidden) return;
  if (duelId !== null) return;
  clearDuelDelay();
  clearDuelStop();
  duelFadingId = null;
  stopResultMusic();
  resumeHowler();
  const howl = ensureDuel();
  const token = ++duelToken;
  howl.off('play');
  howl.stop();
  howl.mute(false);
  howl.volume(0);
  let faded = false;
  const applyFade = (playId: number) => {
    if (faded || token !== duelToken || !inMatchActive || !enabledState || document.hidden) return;
    faded = true;
    howl.fade(0, DUEL_VOLUME, DUEL_FADE_IN_MS, playId);
  };
  howl.once('play', (playId) => applyFade(playId));
  const id = howl.play();
  duelId = id;
  if (howl.playing(id)) applyFade(id);
}

function scheduleDuelStart(): void {
  if (!inMatchActive || !enabledState || document.hidden) return;
  if (duelId !== null || duelDelayTimer !== 0) return;
  ensureDuel();
  duelDelayTimer = window.setTimeout(() => {
    duelDelayTimer = 0;
    playDuel();
  }, DUEL_START_DELAY_MS);
}

function stopDuel(fadeMs: number): void {
  duelToken += 1;
  clearDuelDelay();
  clearDuelStop();
  const howl = duel;
  const targetId = duelId ?? duelFadingId;
  duelId = null;
  duelFadingId = null;
  if (!howl || targetId === null) return;
  howl.off('play');
  if (fadeMs <= 0 || !howl.playing(targetId)) {
    howl.stop(targetId);
    return;
  }
  const currentVol = Number(howl.volume(targetId));
  howl.fade(Number.isFinite(currentVol) ? currentVol : DUEL_VOLUME, 0, fadeMs, targetId);
  duelFadingId = targetId;
  duelStopTimer = window.setTimeout(() => {
    duelStopTimer = 0;
    if (duelFadingId === targetId) duelFadingId = null;
    howl.stop(targetId);
  }, fadeMs + 40);
}

function ensureResult(kind: ResultMusicKind): Howl {
  const existing = resultHowls[kind];
  if (existing) return existing;
  const howl = new Howl({
    src: [kind === 'WIN' ? WIN_SRC : LOSE_SRC],
    loop: false,
    preload: true,
    volume: RESULT_VOLUME,
    mute: !enabledState,
    onend: (endedId) => {
      if (activeResult && activeResult.howl === howl && activeResult.id === endedId) {
        activeResult = null;
      }
    },
    onloaderror: (_id, error) =>
      console.error(
        `Không tải được nhạc kết thúc (${kind === 'WIN' ? 'duelwin.mp3' : 'duellose.mp3'})`,
        error
      ),
    onplayerror: () => {
      const current = activeResult;
      if (!current || current.howl !== howl) return;
      const failToken = current.token;
      howl.once('unlock', () => {
        if (failToken === resultToken && enabledState) {
          playResultMusic(kind);
        }
      });
    },
  });
  resultHowls[kind] = howl;
  return howl;
}

export function preloadResultMusic(): void {
  ensureResult('WIN');
  ensureResult('LOSE');
}

export function stopResultMusic(): void {
  resultToken += 1;
  const current = activeResult;
  activeResult = null;
  if (!current) return;
  current.howl.off('unlock');
  current.howl.off('play');
  current.howl.stop(current.id);
}

export function playResultMusic(kind: ResultMusicKind): void {
  inMatchActive = false;
  stopDuel(DUEL_RESULT_FADE_OUT_MS);
  stopResultMusic();
  if (!enabledState) return;
  resumeHowler();
  const howl = ensureResult(kind);
  const token = ++resultToken;
  howl.off('play');
  howl.stop();
  howl.mute(false);
  howl.volume(RESULT_VOLUME);
  const id = howl.play();
  howl.volume(RESULT_VOLUME, id);
  activeResult = { howl, id, kind, token };
}

export function enterLobbyMusic(): () => void {
  stopResultMusic();
  lobbyMounted = true;
  lobbyHeld = false;
  const wake = () => {
    lobbyUnlocked = true;
    resumeHowler();
    if (lobbyRest === 0) playLobby(LOBBY_FIRST_FADE_MS);
  };
  const onVisibility = () => {
    if (deckMounted) return;
    if (lobbyId !== null) {
      if (document.hidden) lobby?.pause(lobbyId);
      else if (enabledState && !lobbyHeld) lobby?.play(lobbyId);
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

export function enterDeckMusic(): () => void {
  stopResultMusic();
  deckMounted = true;
  silenceLobby(DECK_FADE_OUT_MS);
  const wake = () => {
    lobbyUnlocked = true;
    resumeHowler();
    if (deckId === null) playDeck(DECK_FADE_IN_MS);
  };
  const onVisibility = () => {
    if (deckId !== null) {
      if (document.hidden) deck?.pause(deckId);
      else if (enabledState && !inMatchActive) deck?.play(deckId);
    } else if (!document.hidden) {
      playDeck(DECK_FADE_IN_MS);
    }
  };
  window.addEventListener('pointerup', wake, true);
  window.addEventListener('keydown', wake, true);
  document.addEventListener('visibilitychange', onVisibility);
  playDeck(DECK_FADE_IN_MS);
  return () => {
    window.removeEventListener('pointerup', wake, true);
    window.removeEventListener('keydown', wake, true);
    document.removeEventListener('visibilitychange', onVisibility);
    deckMounted = false;
    stopDeck(DECK_FADE_OUT_MS);
    if (lobbyMounted && !lobbyHeld && !inMatchActive && enabledState && !document.hidden && lobbyRest === 0) {
      playLobby(LOBBY_REPLAY_FADE_MS);
    }
  };
}

export function isBgmEnabled(): boolean {
  return enabledState;
}

export function setBgmEnabled(enabled: boolean): void {
  enabledState = enabled;
  saveEnabled(enabled);
  if (lobby) lobby.mute(!enabled);
  if (deck) deck.mute(!enabled);
  if (duel) duel.mute(!enabled);
  (['WIN', 'LOSE'] as const).forEach((kind) => {
    const howl = resultHowls[kind];
    if (howl) howl.mute(!enabled);
  });
  if (enabled) {
    resumeHowler();
    if (inMatchActive) scheduleDuelStart();
    else if (deckMounted) playDeck(DECK_FADE_IN_MS);
    else playLobby(LOBBY_REPLAY_FADE_MS);
  } else {
    stopDuel(0);
    stopResultMusic();
    stopDeck(0);
    silenceLobby(0);
  }
}

export function syncBgmPlayback(inMatch: boolean): void {
  inMatchActive = inMatch;
  if (inMatch) {
    stopResultMusic();
    stopDeck(DUEL_FADE_OUT_MS);
    if (enabledState) {
      ensureDuel();
      scheduleDuelStart();
    }
  } else {
    stopDuel(DUEL_FADE_OUT_MS);
  }
}

export function unlockBgmOnGesture(): void {
  if (listenersBound || typeof window === 'undefined') return;
  listenersBound = true;
  const wake = () => {
    resumeHowler();
    if (enabledState && inMatchActive) scheduleDuelStart();
  };
  window.addEventListener('pointerdown', wake, { capture: true, passive: true });
  window.addEventListener('keydown', wake, { capture: true, passive: true });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      if (duelId !== null) duel?.pause(duelId);
      else clearDuelDelay();
    } else if (enabledState && inMatchActive) {
      if (duelId !== null && duel) duel.play(duelId);
      else scheduleDuelStart();
    }
  });
}
