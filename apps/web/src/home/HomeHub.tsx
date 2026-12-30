import { useEffect, useState } from 'react';
import { STARTER_CARDS } from '@card-game/game-core';
import { useGameStore } from '../store';
import { AceShowcase } from './AceShowcase';
import { CUSTOM_DECKS_STORAGE_KEY, createCustomDeck } from './customDecks';
import { DeckBuilderView } from './DeckBuilderView';
import type { BuilderSeed } from './DeckBuilderView';
import { HexHub } from './HexHub';
import type { HexActionId } from './HexHub';
import { CollectionView, DecksView, EventsView } from './SubViews';
import {
  BotModal,
  HistoryModal,
  PrivateRoomModal,
  QueuedOverlay,
  RulesModal,
  SettingsModal,
  WaitingRoomOverlay,
} from './HomeModals';
import { getDeckInfo } from './homeData';
import './home.css';
import './home-polish.css';
import './deck-builder.css';

type HubPage = 'HOME' | 'DECKS' | 'BUILDER' | 'COLLECTION' | 'EVENTS';
type HubModal = 'NONE' | 'PRIVATE' | 'BOT' | 'RULES' | 'SETTINGS' | 'HISTORY';

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).slice(0, 2);
  return parts.map((p) => p[0]?.toUpperCase() ?? '').join('') || 'D';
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

  const [page, setPage] = useState<HubPage>('HOME');
  const [modal, setModal] = useState<HubModal>('NONE');
  const [builderSeed, setBuilderSeed] = useState<BuilderSeed | null>(null);
  const connected = connection === 'CONNECTED';
  const presetDeck = getDeckInfo(deckId);
  const activeCustomDeck = activeCustomDeckId
    ? customDecks.find((d) => d.id === activeCustomDeckId) ?? null
    : null;
  const activeDeckName = activeCustomDeck ? activeCustomDeck.name : presetDeck.name;
  const activeDeckCount = activeCustomDeck
    ? `${activeCustomDeck.mainIds.length} + ${activeCustomDeck.extraIds.length} Extra`
    : `${presetDeck.mainIds.length} + ${presetDeck.extraIds.length} Extra`;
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

  const toggleFullscreen = () => {
    if (document.fullscreenElement) {
      void document.exitFullscreen().catch(() => {});
    } else {
      void document.documentElement.requestFullscreen?.().catch(() => {});
    }
  };

  const handleHexAction = (id: HexActionId) => {
    switch (id) {
      case 'ARENA':
        joinQueue();
        return;
      case 'DECKS':
        setPage('DECKS');
        return;
      case 'COLLECTION':
        setPage('COLLECTION');
        return;
      case 'EVENTS':
        setPage('EVENTS');
        return;
      case 'PRIVATE':
        setModal('PRIVATE');
        return;
      case 'BOT':
        setModal('BOT');
        return;
      case 'RULES':
        setModal('RULES');
        return;
    }
  };

  const statusText =
    connection === 'CONNECTED'
      ? 'ONLINE'
      : connection === 'CONNECTING'
      ? 'SYNC...'
      : 'OFFLINE';

  return (
    <div className={`hub-root ${page !== 'HOME' ? 'is-subview' : ''}`}>
      <div className="hub-grain" aria-hidden="true" />
      <div className="hub-vignette" aria-hidden="true" />

      <header className="hub-topbar">
        <div className="hub-brand">
          <button
            type="button"
            className="hub-profile-btn"
            onClick={() => setModal('SETTINGS')}
            title="Đổi tên hiển thị"
          >
            <span className="hub-avatar">{initialsOf(playerName)}</span>
            <span className="hub-profile-text">
              <strong>{playerName || 'Duelist'}</strong>
              <span>YUGI H5 · V0.4</span>
            </span>
          </button>
          <span className="hub-topbar-sep" aria-hidden="true" />
          <button
            type="button"
            className="hub-deck-chip"
            onClick={() => setPage('DECKS')}
          >
            <span className="hub-chip-dot" />
            <span className="db-ellipsis">{activeDeckName}</span>
          </button>
        </div>

        <div className="hub-topbar-right">
          <span className={`hub-status ${connected ? 'is-on' : 'is-off'}`}>
            <span className="hub-status-dot" />
            {statusText}
          </span>
          <button type="button" className="hub-top-btn" onClick={() => setModal('RULES')}>
            Luật
          </button>
          <button type="button" className="hub-top-btn" onClick={() => setModal('SETTINGS')}>
            Cài đặt
          </button>
        </div>
      </header>

      {errorMessage && <div className="hub-error-toast">{errorMessage}</div>}

      <main className="hub-stage">
        {page === 'HOME' && (
          <div className="hub-home-grid">
            <AceShowcase
              deckId={deckId}
              activeCustomDeck={activeCustomDeck}
              onSelectDeck={setDeckId}
              onOpenDecks={() => setPage('DECKS')}
            />
            <HexHub
              connected={connected}
              activeDeckName={activeDeckName}
              totalCards={totalCards}
              onAction={handleHexAction}
            />
          </div>
        )}

        {page === 'DECKS' && (
          <DecksView
            deckId={deckId}
            customDecks={customDecks}
            activeCustomDeckId={activeCustomDeckId}
            onSelectPreset={setDeckId}
            onSelectCustom={(id) => setActiveCustomDeck(id)}
            onCreateNew={() => {
              setBuilderSeed({
                name: 'Bộ bài mới',
                aceId: '',
                mainIds: [],
                extraIds: [],
              });
              setPage('BUILDER');
            }}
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
                setBuilderSeed(null);
                setPage('DECKS');
              }
            }}
            onCancel={() => {
              setBuilderSeed(null);
              setPage('DECKS');
            }}
          />
        )}

        {page === 'COLLECTION' && (
          <CollectionView onBack={() => setPage('HOME')} />
        )}

        {page === 'EVENTS' && (
          <EventsView
            onOpenDecks={() => setPage('DECKS')}
            onStartMatch={() => {
              setPage('HOME');
              if (connected) joinQueue();
            }}
            onBack={() => setPage('HOME')}
          />
        )}
      </main>

      <footer className="hub-bottombar">
        <div className="hub-ticker">
          <span className="hub-ticker-dot" />
          <span>
            BẢN V0.4 · {totalCards} lá bài · Deck Builder · Fusion / Xyz / Synchro · 6000 LP
          </span>
        </div>
        <div className="hub-footer-actions">
          <button type="button" className="hub-foot-btn" onClick={() => setModal('HISTORY')}>
            Lịch sử
          </button>
          <button type="button" className="hub-foot-btn" onClick={toggleFullscreen}>
            Toàn màn
          </button>
        </div>
      </footer>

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
          onChangeName={setPlayerName}
          onToggleFullscreen={toggleFullscreen}
          onClose={() => setModal('NONE')}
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
    </div>
  );
}
