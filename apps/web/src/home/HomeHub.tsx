import { Suspense, lazy } from 'react';
import { useEffect, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import { STARTER_CARDS } from '@card-game/game-core';
import { useGameStore } from '../store';
import { IconCircleButton, GameToast } from '../components/ui';
import { isSfxEnabled, playSfx, setSfxEnabled, unlockSfx } from '../vfx/sfx';
import {
  enterLobbyMusic,
  holdLobbyMusic,
  isBgmEnabled,
  releaseLobbyMusic,
  setBgmEnabled,
} from '../vfx/bgm';
import { AceHeroBackdrop } from './AceShowcase';
import {
  CUSTOM_DECKS_STORAGE_KEY,
  MAX_CUSTOM_DECKS,
  createCustomDeck,
  resolveCustomAceId,
} from './customDecks';
import './deck-builder-v2.css';
import type { BuilderSeed } from './DeckBuilderView';
import { HexHub, LobbyActions } from './HexHub';
import type { HexActionId } from './HexHub';
import { getCardArtSrc, getDeckInfo } from './homeData';
import {
  BotModal,
  HistoryModal,
  PrivateRoomModal,
  QueuedOverlay,
  RulesModal,
  SettingsModal,
  WaitingRoomOverlay,
} from './HomeModals';
import { CollectionView, DecksView, EventsView } from './SubViews';
import { CurrencyBar } from './CurrencyBar';
import { useEconomy } from './economyStore';
import { DailyCheckInModal, useCheckInReady, useClaimableEventsCount } from './DailyEventsSection';
import './profile.css';
import './shop.css';
import { HeroSelectModal, HeroSwitchButton } from './HeroSelectModal';
import { FriendsIcon, FriendsModal } from './FriendsModal';
import { getFrameConfig } from './profileRegistry';
import { useProfile } from './profileStore';
import './home.css';
import './deck-builder.css';
import { installModalOriginTracker } from './modalOrigin';
import './game-hub.css';
import './modal-motion.css';

const DeckBuilderView = lazy(() => import('./DeckBuilderView').then((m) => ({ default: m.DeckBuilderView })));
const ProfileView = lazy(() => import('./ProfileView').then((m) => ({ default: m.ProfileView })));
const ShopView = lazy(() => import('./ShopView').then((m) => ({ default: m.ShopView })));

function PageLoading() {
  return (
    <div role="status" style={{ position: 'fixed', inset: 0, display: 'grid', placeItems: 'center', background: '#0b101b', color: '#e8d6a4' }}>
      Đang tải…
    </div>
  );
}


type HubPage = 'HOME' | 'DECKS' | 'BUILDER' | 'COLLECTION' | 'EVENTS' | 'PROFILE' | 'SHOP';
type HubModal = 'NONE' | 'PRIVATE' | 'BOT' | 'RULES' | 'SETTINGS' | 'HISTORY' | 'FRIENDS' | 'HERO' | 'CHECKIN';

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).slice(0, 2);
  return parts.map((p) => p[0]?.toUpperCase() ?? '').join('') || 'D';
}

function CheckInIcon({ ready }: { ready: boolean }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="5" width="18" height="16" rx="2" />
      <path d="M16 3v4M8 3v4M3 10h18" />
      <path d="m9 15 2 2 4-4" />
      {ready && <circle cx="19.5" cy="4.5" r="3.4" fill="#e27c3a" stroke="#0d1524" strokeWidth="1.5" />}
    </svg>
  );
}

function BookIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H12v17H6.5A2.5 2.5 0 0 0 4 22z" />
      <path d="M20 5.5A2.5 2.5 0 0 0 17.5 3H12v17h5.5A2.5 2.5 0 0 1 20 22z" />
    </svg>
  );
}

function HistoryIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
      <path d="M3 3v5h5" />
      <path d="M12 7v5l3 2" />
    </svg>
  );
}

function SoundIcon({ muted }: { muted: boolean }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
      <path d="M11 5L6 9H3v6h3l5 4z" />
      {muted ? (
        <path d="M16 9l5 6M21 9l-5 6" />
      ) : (
        <path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13" />
      )}
    </svg>
  );
}

function FullscreenIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />
    </svg>
  );
}

function SettingsIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.01a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51h.01a1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.01a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
    </svg>
  );
}

export function HomeHub() {
  const {
    connection,
    phase,
    playerName,
    deckId,
    customDecks,
    activeCustomDeckId,
    roomCode,
    errorMessage,
    setPlayerName,
    setDeckId,
    setActiveCustomDeck,
    saveCustomDeck,
    deleteCustomDeck,
    reloadCustomDecks,
    joinQueue,
    leaveQueue,
    startBot,
    createRoom,
    joinRoom,
    resetToLobby,
  } = useGameStore();

  const [page, setPageRaw] = useState<HubPage>('HOME');
  const [pageAnim, setPageAnim] = useState<'' | 'enter-fwd' | 'enter-back' | 'exit-fwd' | 'exit-back'>('');
  const [showSeam, setShowSeam] = useState(false);
  const pageTimerRef = useRef<number | null>(null);
  const seamTimerRef = useRef<number | null>(null);

  const pageDepth = (p: HubPage) => (p === 'HOME' ? 0 : p === 'BUILDER' ? 2 : 1);

  const setPage = (next: HubPage) => {
    if (next === page) return;
    if (pageTimerRef.current !== null) {
      window.clearTimeout(pageTimerRef.current);
      pageTimerRef.current = null;
    }
    if (seamTimerRef.current !== null) {
      window.clearTimeout(seamTimerRef.current);
      seamTimerRef.current = null;
    }
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setPageAnim('');
      setShowSeam(false);
      setPageRaw(next);
      return;
    }
    const goingBack = pageDepth(next) < pageDepth(page);
    setPageRaw(next);
    setPageAnim(goingBack ? 'enter-back' : 'enter-fwd');
    setShowSeam(true);
    seamTimerRef.current = window.setTimeout(() => {
      seamTimerRef.current = null;
      setShowSeam(false);
      setPageAnim('');
    }, 260);
  };

  useEffect(() => () => {
    if (pageTimerRef.current !== null) window.clearTimeout(pageTimerRef.current);
    if (seamTimerRef.current !== null) window.clearTimeout(seamTimerRef.current);
  }, []);
  const [modal, setModal] = useState<HubModal>('NONE');
  const [builderSeed, setBuilderSeed] = useState<BuilderSeed | null>(null);
  const [sfxOn, setSfxOn] = useState(() => isSfxEnabled());
  const [bgmOn, setBgmOn] = useState(() => isBgmEnabled());
  const soundOn = sfxOn || bgmOn;
  const hubRef = useRef<HTMLDivElement | null>(null);

  const connected = connection === 'CONNECTED';
  const presetDeck = getDeckInfo(deckId);
  const activeCustomDeck = activeCustomDeckId
    ? customDecks.find((d) => d.id === activeCustomDeckId) ?? null
    : null;
  const activeDeckName = activeCustomDeck ? activeCustomDeck.name : presetDeck.name;
  const economy = useEconomy();
  const deckCap = MAX_CUSTOM_DECKS + economy.bonusDeckSlots;
  const claimableEvents = useClaimableEventsCount();
  const checkInReady = useCheckInReady();
  const profile = useProfile();
  const profileFrame = getFrameConfig(profile.frameId);
  const sealStroke = profile.frameId === 'brass' ? 'url(#gh-seal-gold)' : profileFrame.border;
  const [savedName, setSavedName] = useState('');
  const activeMainCount = activeCustomDeck ? activeCustomDeck.mainIds.length : presetDeck.mainIds.length;
  const activeExtraCount = activeCustomDeck ? activeCustomDeck.extraIds.length : presetDeck.extraIds.length;
  const activeDeckCount = `${activeMainCount} + ${activeExtraCount} Extra`;
  const activeAceId = activeCustomDeck ? resolveCustomAceId(activeCustomDeck) : presetDeck.aceId;
  const sealAvatarId = profile.avatarCardId || activeAceId;
  const totalCards = Object.keys(STARTER_CARDS).length;

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === CUSTOM_DECKS_STORAGE_KEY || e.key === null) {
        reloadCustomDecks();
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [reloadCustomDecks]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (modal !== 'NONE') setModal('NONE');
      else if (page === 'BUILDER') setPage('DECKS');
      else if (page !== 'HOME') setPage('HOME');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [modal, page]);

  useEffect(() => {
    if (phase === 'QUEUED' || phase === 'WAITING_ROOM') {
      setModal('NONE');
    }
  }, [phase]);

  useEffect(() => enterLobbyMusic(), []);

  useEffect(() => {
    installModalOriginTracker();
  }, []);

  useEffect(() => {
    if (phase === 'QUEUED') holdLobbyMusic();
    else releaseLobbyMusic();
  }, [phase]);

  useEffect(() => {
    if (errorMessage && phase === 'LOBBY') releaseLobbyMusic();
  }, [errorMessage]);

  const enterArena = () => {
    holdLobbyMusic();
    unlockSfx();
    playSfx('bossFusion');
    joinQueue();
  };

  const toggleFullscreen = () => {
    if (document.fullscreenElement) {
      void document.exitFullscreen().catch(() => {});
    } else {
      void document.documentElement.requestFullscreen?.().catch(() => {});
    }
  };

  const toggleSound = () => {
    unlockSfx();
    const next = !soundOn;
    setSfxEnabled(next);
    setBgmEnabled(next);
    setSfxOn(next);
    setBgmOn(next);
    if (next) playSfx('uiClick');
  };

  const openNewBuilder = () => {
    if (customDecks.length < deckCap) {
      setBuilderSeed({
        name: 'Bộ bài mới',
        aceId: '',
        mainIds: [],
        extraIds: [],
      });
      setPage('BUILDER');
    } else {
      setPage('DECKS');
    }
  };

  const handleHexAction = (id: HexActionId) => {
    switch (id) {
      case 'ARENA':
        enterArena();
        return;
      case 'DECKS':
        setPage('DECKS');
        return;
      case 'BOT':
        setModal('BOT');
        return;
      case 'PRIVATE':
        setModal('PRIVATE');
        return;
      case 'COLLECTION':
        setPage('COLLECTION');
        return;
      case 'EVENTS':
        setPage('EVENTS');
        return;
      case 'SHOP':
        setPage('SHOP');
        return;
    }
  };

  const handleParallax = (e: ReactPointerEvent<HTMLDivElement>) => {
    const el = hubRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const px = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
    const py = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    el.style.setProperty('--px', px.toFixed(3));
    el.style.setProperty('--py', py.toFixed(3));
  };

  const resetParallax = () => {
    const el = hubRef.current;
    if (!el) return;
    el.style.setProperty('--px', '0');
    el.style.setProperty('--py', '0');
  };

  const statusText =
    connection === 'CONNECTED'
      ? 'ONLINE'
      : connection === 'CONNECTING'
      ? 'ĐANG NỐI...'
      : 'OFFLINE';

  const modals = (
    <>
      <HeroSelectModal open={phase === 'LOBBY' && modal === 'HERO'} onClose={() => setModal('NONE')} />
      <FriendsModal open={phase === 'LOBBY' && modal === 'FRIENDS'} onClose={() => setModal('NONE')} />
      <DailyCheckInModal open={phase === 'LOBBY' && modal === 'CHECKIN'} onClose={() => setModal('NONE')} />
      {phase === 'LOBBY' && modal === 'PRIVATE' && (
        <PrivateRoomModal
          connected={connected}
          activeDeckName={activeDeckName}
          activeDeckCount={activeDeckCount}
          onCreate={createRoom}
          onJoin={joinRoom}
          onClose={() => setModal('NONE')}
        />
      )}

      {phase === 'LOBBY' && modal === 'BOT' && (
        <BotModal
          connected={connected}
          deckId={deckId}
          activeCustomDeckName={activeCustomDeck?.name ?? null}
          onSelectDeck={setDeckId}
          onStartBot={startBot}
          onClose={() => setModal('NONE')}
        />
      )}

      {modal === 'RULES' && <RulesModal onClose={() => setModal('NONE')} />}

      {modal === 'SETTINGS' && (
        <SettingsModal
          playerName={playerName}
          onChangeName={(name) => setPlayerName(name)}
          onToggleFullscreen={toggleFullscreen}
          onClose={() => {
            setSfxOn(isSfxEnabled());
            setBgmOn(isBgmEnabled());
            setModal('NONE');
          }}
        />
      )}

      {modal === 'HISTORY' && <HistoryModal onClose={() => setModal('NONE')} />}

      {phase === 'QUEUED' && (
        <QueuedOverlay
          deckName={activeDeckName}
          onStartBotNow={() => startBot('RANDOM')}
          onCancel={leaveQueue}
        />
      )}

      {phase === 'WAITING_ROOM' && roomCode && (
        <WaitingRoomOverlay
          roomCode={roomCode}
          deckName={activeDeckName}
          onLeave={resetToLobby}
        />
      )}
    </>
  );

  if (page === 'HOME') {
    return (
      <div
        ref={hubRef}
        className={`gh-root${pageAnim ? ` pm-${pageAnim}` : ''}`}
        onPointerMove={handleParallax}
        onPointerLeave={resetParallax}
      >
        {showSeam && <span className="pm-curtain" aria-hidden="true" />}
        <div className="gh-bg-arena" aria-hidden="true" />
        <svg className="gh-bg-skyline" viewBox="0 0 1440 360" preserveAspectRatio="none" aria-hidden="true">
          <defs>
            <linearGradient id="gh-tower-far" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#1c3456" stopOpacity="0.65" />
              <stop offset="100%" stopColor="#0a1220" stopOpacity="0.95" />
            </linearGradient>
            <linearGradient id="gh-tower-near" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#13233c" stopOpacity="0.92" />
              <stop offset="100%" stopColor="#070c16" stopOpacity="1" />
            </linearGradient>
            <pattern id="gh-win-grid" width="14" height="16" patternUnits="userSpaceOnUse">
              <rect x="3" y="3" width="4" height="6" fill="#8cb6e8" fillOpacity="0.24" />
              <rect x="9" y="3" width="3" height="6" fill="#e8c878" fillOpacity="0.16" />
            </pattern>
          </defs>
          <path
            fill="url(#gh-tower-far)"
            d="M0,360V215h52v-65h44v65h36v-112h54v112h28v-54h40v54h48v-148h38v-28h28v176h46v-86h42v86h56v-132h48v132h32v-64h48v64h52v-166h34v-36h38v202h42v-98h54v98h44v-146h52v146h48v-72h42v72h44v-178h48v178h38v-88h56v88h50v-118h46v118h44v-56h42v56H1440v145H0Z"
          />
          <g fill="url(#gh-tower-near)">
            <rect x="74" y="138" width="64" height="222" />
            <polygon points="106,96 138,138 74,138" />
            <rect x="276" y="112" width="76" height="248" />
            <rect x="308" y="76" width="12" height="36" />
            <rect x="528" y="92" width="84" height="268" />
            <polygon points="570,54 612,92 528,92" />
            <rect x="816" y="124" width="72" height="236" />
            <rect x="1064" y="86" width="88" height="274" />
            <polygon points="1108,48 1152,86 1064,86" />
            <rect x="1292" y="142" width="68" height="218" />
          </g>
          <g fill="url(#gh-win-grid)">
            <rect x="82" y="150" width="48" height="170" />
            <rect x="286" y="124" width="56" height="196" />
            <rect x="540" y="106" width="60" height="214" />
            <rect x="826" y="136" width="52" height="184" />
            <rect x="1076" y="102" width="64" height="218" />
            <rect x="1300" y="154" width="52" height="166" />
          </g>
          <path d="M0,296 Q720,256 1440,296 L1440,312 Q720,272 0,312 Z" fill="#1e3556" opacity="0.7" />
        </svg>
        <div className="gh-bg-floor" aria-hidden="true" />
        <div className="gh-bg-photo" aria-hidden="true" />
        <div className="gh-bg-scrim" aria-hidden="true" />

        <AceHeroBackdrop deckId={deckId} activeCustomDeck={activeCustomDeck} />

        <header className="gh-topbar">
          <div className="gh-hud-left">
            <button type="button" className="gh-seal" onClick={() => setPage('PROFILE')} title="Mở hồ sơ Duelist">
              <svg className="gh-seal-crest" viewBox="0 0 100 114" aria-hidden="true">
                <defs>
                  <clipPath id="gh-seal-clip">
                    <polygon points="50,12 88,34 88,80 50,102 12,80 12,34" />
                  </clipPath>
                  <linearGradient id="gh-seal-gold" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0" stopColor="#fbe7ae" />
                    <stop offset="0.5" stopColor="#b98f3c" />
                    <stop offset="1" stopColor="#f2d388" />
                  </linearGradient>
                </defs>
                <polygon points="50,3 96,30 96,84 50,111 4,84 4,30" fill="#0e1628" stroke={sealStroke} strokeWidth="4" />
                <image href={getCardArtSrc(sealAvatarId)} x="10" y="10" width="80" height="94" preserveAspectRatio="xMidYMid slice" clipPath="url(#gh-seal-clip)" />
                <polygon points="50,12 88,34 88,80 50,102 12,80 12,34" fill="none" stroke={sealStroke} strokeWidth="2" />
                <path d="M4 30l8 4M96 30l-8 4M4 84l8-4M96 84l-8-4M50 3v9" stroke="url(#gh-seal-gold)" strokeWidth="2" />
                <polygon className={connected ? 'gh-seal-gem is-on' : 'gh-seal-gem'} points="50,89 62,101 50,113 38,101" />
                <path className={connected ? 'gh-seal-star is-on' : 'gh-seal-star'} d="M50 94l1.9 4.4 4.8.4-3.6 3.2 1.1 4.7-4.2-2.5-4.2 2.5 1.1-4.7-3.6-3.2 4.8-.4z" />
              </svg>
              <span className="gh-seal-plate">
                <span className="gh-seal-body">
                  <span className="gh-seal-name">{playerName || 'Duelist'}</span>
                  <span className="gh-seal-deck">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true">
                      <path d="M7.5 6.5L3 8l4 12 3-1" />
                      <rect x="9" y="3" width="11" height="16" rx="1.5" />
                      <path d="M14.5 8l2.2 3-2.2 3-2.2-3z" fill="currentColor" />
                    </svg>
                    <span>{activeDeckName}</span>
                  </span>
                  <span className="gh-seal-meta">Main {activeMainCount} · Extra {activeExtraCount}</span>
                </span>
              </span>
            </button>
          </div>

          <div className="gh-hud-right">
            <div className="gh-hud-status-row">
              <CurrencyBar variant="lobby" onOpenShop={() => setPage('SHOP')} />
              <div className="gh-stat-pills">
                <span className={`gh-pill gh-pill-status ${connected ? 'is-on' : 'is-off'}`}>
                  <span className={`gh-dot ${connected ? 'is-on' : ''}`} />
                  {statusText}
                </span>
              </div>
            </div>

            <div className="gh-icon-row">
              <IconCircleButton
                className={[checkInReady ? 'dci-is-ready' : '', modal === 'CHECKIN' ? 'is-modal-open' : ''].filter(Boolean).join(' ')}
                onClick={() => setModal('CHECKIN')}
                icon={<CheckInIcon ready={checkInReady} />}
                label="Điểm danh"
              />

              <IconCircleButton
                className={modal === 'RULES' ? 'is-modal-open' : ''}
                onClick={() => setModal('RULES')}
                icon={<BookIcon />}
                label="Luật"
              />

              <IconCircleButton
                className={modal === 'HISTORY' ? 'is-modal-open' : ''}
                onClick={() => setModal('HISTORY')}
                icon={<HistoryIcon />}
                label="Lịch sử"
              />

              <IconCircleButton
                className={modal === 'FRIENDS' ? 'is-modal-open' : ''}
                onClick={() => setModal('FRIENDS')}
                icon={<FriendsIcon />}
                label="Bạn bè"
              />

              <IconCircleButton
                className={`${soundOn ? '' : 'is-muted'}`}
                onClick={toggleSound}
                aria-pressed={!soundOn}
                icon={<SoundIcon muted={!soundOn} />}
                label={soundOn ? 'Âm Bật' : 'Âm Tắt'}
              />

              <IconCircleButton
                onClick={toggleFullscreen}
                icon={<FullscreenIcon />}
                label="Toàn màn hình"
              />

              <IconCircleButton
                className={modal === 'SETTINGS' ? 'is-modal-open' : ''}
                onClick={() => setModal('SETTINGS')}
                icon={<SettingsIcon />}
                label="Cài đặt"
              />
            </div>
          </div>
        </header>

        {errorMessage && <div className="gh-error-toast">{errorMessage}</div>}

        <HexHub
          connected={connected}
          activeDeckCount={activeMainCount + activeExtraCount}
          mainCount={activeMainCount}
          totalCards={totalCards}
          onAction={handleHexAction}
        />

        <LobbyActions connected={connected} totalCards={totalCards} onAction={handleHexAction} />
        <HeroSwitchButton onClick={() => setModal('HERO')} />
        {savedName && <GameToast title="Đã lưu bộ bài" text={savedName} />}
      {modals}
      </div>
    );
  }

  return (
    <div className={`ah-root${pageAnim ? ` pm-${pageAnim}` : ''}`}>
      {showSeam && <span className="pm-curtain" aria-hidden="true" />}
      <div className="ah-bg-photo" aria-hidden="true" />
      <div className="ah-bg-scrim" aria-hidden="true" />
      <div className="ah-bg-grain" aria-hidden="true" />

      <header className="ah-topbar">
        <div className="ah-brand">
          <button
            type="button"
            className={`ah-profile-btn ${page === 'PROFILE' ? 'is-active' : ''}`}
            onClick={() => setPage('PROFILE')}
            title="Mở hồ sơ Duelist"
          >
            <span
              className="ah-avatar pf-mini-avatar"
              style={{ '--pf-mini-border': profileFrame.border } as React.CSSProperties}
            >
              {sealAvatarId ? (
                <img src={getCardArtSrc(sealAvatarId)} alt="" />
              ) : (
                <span>{initialsOf(playerName)}</span>
              )}
            </span>
            <span className="ah-profile-meta">
              <strong>{playerName || 'Duelist'}</strong>
              <span>{activeDeckName}</span>
            </span>
          </button>
        </div>

        <nav className="ah-topnav" aria-label="Điều hướng sảnh">
          <button
            type="button"
            className="ah-nav-link"
            onClick={() => setPage('HOME')}
          >
            Sảnh
          </button>
          <button
            type="button"
            className={`ah-nav-link ${page === 'DECKS' || page === 'BUILDER' ? 'is-active' : ''}`}
            onClick={() => setPage('DECKS')}
          >
            Bộ bài
          </button>
          <button
            type="button"
            className={`ah-nav-link ${page === 'COLLECTION' ? 'is-active' : ''}`}
            onClick={() => setPage('COLLECTION')}
          >
            Thư viện
          </button>
          <button
            type="button"
            className={`ah-nav-link ${page === 'EVENTS' ? 'is-active' : ''}`}
            onClick={() => setPage('EVENTS')}
          >
            Sự kiện
            {claimableEvents > 0 && <span className="ev-nav-badge">{claimableEvents}</span>}
          </button>
          <button
            type="button"
            className={`ah-nav-link ${page === 'SHOP' ? 'is-active' : ''}`}
            onClick={() => setPage('SHOP')}
          >
            Cửa hàng
          </button>
          <button
            type="button"
            className="ah-nav-link"
            onClick={() => setModal('RULES')}
          >
            Luật
          </button>
        </nav>
        <CurrencyBar variant="compact" onOpenShop={() => setPage('SHOP')} />

        <div className="ah-top-right">
          <span className={`ah-status ${connected ? 'is-on' : 'is-off'}`}>
            <span className="ah-status-dot" />
            {statusText}
          </span>
          <button
            type="button"
            className="ah-top-action"
            onClick={() => setModal('SETTINGS')}
          >
            Cài đặt
          </button>
        </div>
      </header>

      {errorMessage && <div className="ah-error-toast">{errorMessage}</div>}

      <main className="ah-stage">
        {page === 'DECKS' && (
          <DecksView
            deckId={deckId}
            customDecks={customDecks}
            activeCustomDeckId={activeCustomDeckId}
            onSelectPreset={setDeckId}
            onSelectCustom={(id) => setActiveCustomDeck(id)}
            onCreateNew={openNewBuilder}
            onCloneDeck={(baseName, mainIds, extraIds, aceId) => {
              setBuilderSeed({
                name: `${baseName} (Bản sao)`.slice(0, 32),
                aceId,
                mainIds: [...mainIds],
                extraIds: [...extraIds],
              });
              setPage('BUILDER');
            }}
            onEditCustom={(target) => {
              setBuilderSeed({
                existingId: target.id,
                name: target.name,
                aceId: target.aceId,
                mainIds: [...target.mainIds],
                extraIds: [...target.extraIds],
              });
              setPage('BUILDER');
            }}
            onDeleteCustom={deleteCustomDeck}
            onBack={() => setPage('HOME')}
          />
        )}

        {page === 'BUILDER' && builderSeed && (
          <Suspense fallback={<PageLoading />}>
          <DeckBuilderView
            seed={builderSeed}
            onSave={(data, equip) => {
              const saved = createCustomDeck(
                data.name,
                data.mainIds,
                data.extraIds,
                data.aceId,
                data.existingId
              );
              if (saveCustomDeck(saved, equip)) {
                setSavedName(data.name || 'Bộ bài');
                window.setTimeout(() => setSavedName(''), 2200);
                setBuilderSeed(null);
                setPage('DECKS');
              }
            }}
            onCancel={() => {
              setBuilderSeed(null);
              setPage('DECKS');
            }}
          />
          </Suspense>
        )}

        {page === 'PROFILE' && (
          <Suspense fallback={<PageLoading />}>
          <ProfileView
            playerName={playerName}
            activeDeckId={deckId}
            activeCustomDeckId={activeCustomDeckId}
            customDecks={customDecks}
            onBack={() => setPage('HOME')}
            onOpenDecks={() => setPage('DECKS')}
            onOpenSettings={() => setModal('SETTINGS')}
            onStartBot={() => {
              setPage('HOME');
              setModal('BOT');
            }}
          />
          </Suspense>
        )}

        {page === 'SHOP' && (
          <Suspense fallback={<PageLoading />}>
          <ShopView
            customDeckCount={customDecks.length}
            onBack={() => setPage('HOME')}
            onOpenProfile={() => setPage('PROFILE')}
            onOpenDecks={() => setPage('DECKS')}
          />
          </Suspense>
        )}

        {page === 'COLLECTION' && (
          <CollectionView onBack={() => setPage('HOME')} />
        )}

        {page === 'EVENTS' && (
          <EventsView
            onOpenDecks={() => setPage('DECKS')}
            onStartMatch={() => {
              setPage('HOME');
              if (connected) enterArena();
            }}
            onBack={() => setPage('HOME')}
          />
        )}
      </main>

      <footer className="ah-footer">
        <div className="ah-footer-note">
          <span className="ah-footer-diamond" />
          <span>
            V0.4 · {totalCards} lá bài · Deck Builder · Fusion / Xyz / Synchro · 8000 LP
          </span>
        </div>
        <div className="ah-footer-actions">
          <button type="button" className="ah-foot-btn" onClick={() => setModal('HISTORY')}>
            Lịch sử
          </button>
          <button type="button" className="ah-foot-btn" onClick={toggleFullscreen}>
            Toàn màn
          </button>
        </div>
      </footer>

      {savedName && <GameToast title="Đã lưu bộ bài" text={savedName} />}
      {modals}
    </div>
  );
}