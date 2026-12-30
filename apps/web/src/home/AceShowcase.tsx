import { useState } from 'react';
import type { PointerEvent } from 'react';
import { STARTER_CARDS } from '@card-game/game-core';
import type { DeckPreset } from '@card-game/protocol';
import { resolveCustomAceId } from './customDecks';
import type { CustomDeck } from './customDecks';
import {
  HOME_DECKS,
  formatHomeCardEffect,
  getCardArtSrc,
  getCardLevelLabel,
  getCardStarCount,
  getDeckInfo,
} from './homeData';

interface AceShowcaseProps {
  deckId: DeckPreset;
  activeCustomDeck: CustomDeck | null;
  onSelectDeck: (id: DeckPreset) => void;
  onOpenDecks: () => void;
}

export function AceShowcase({
  deckId,
  activeCustomDeck,
  onSelectDeck,
  onOpenDecks,
}: AceShowcaseProps) {
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, mx: 50, my: 32, active: false });
  const preset = getDeckInfo(deckId);
  const aceId = activeCustomDeck ? resolveCustomAceId(activeCustomDeck) : preset.aceId;
  const ace = STARTER_CARDS[aceId];
  const slabKey = activeCustomDeck ? `custom-${activeCustomDeck.id}` : preset.id;
  const title = activeCustomDeck ? activeCustomDeck.name : preset.name;
  const mainCount = activeCustomDeck ? activeCustomDeck.mainIds.length : preset.mainIds.length;
  const extraCount = activeCustomDeck ? activeCustomDeck.extraIds.length : preset.extraIds.length;

  const handleMove = (e: PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    setTilt({
      rx: (0.5 - py) * 11,
      ry: (px - 0.5) * 12,
      mx: px * 100,
      my: py * 100,
      active: true,
    });
  };

  const handleLeave = () => {
    setTilt({ rx: 0, ry: 0, mx: 50, my: 32, active: false });
  };

  const stars = ace ? Math.min(getCardStarCount(ace), 10) : 0;

  return (
    <section className="hub-showcase" aria-label="Bộ bài đang sử dụng">
      <div className="hub-pedestal-ring" aria-hidden="true" />

      <div
        className="hub-slab-stage"
        onPointerMove={handleMove}
        onPointerLeave={handleLeave}
      >
        {ace && (
          <div
            key={slabKey}
            className={`hub-slab ${tilt.active ? 'is-tilting' : ''}`}
            style={{
              ['--rx' as string]: `${tilt.rx.toFixed(2)}deg`,
              ['--ry' as string]: `${tilt.ry.toFixed(2)}deg`,
              ['--mx' as string]: `${tilt.mx.toFixed(1)}%`,
              ['--my' as string]: `${tilt.my.toFixed(1)}%`,
            }}
          >
            <span className="hub-corner hub-corner-tl" aria-hidden="true" />
            <span className="hub-corner hub-corner-tr" aria-hidden="true" />
            <span className="hub-corner hub-corner-bl" aria-hidden="true" />
            <span className="hub-corner hub-corner-br" aria-hidden="true" />

            <div className="hub-slab-inner">
              <div className="hub-slab-head">
                <span className="hub-slab-name">{ace.name}</span>
                <span className="hub-slab-lv">{getCardLevelLabel(ace)}</span>
              </div>

              <div className="hub-slab-stars" aria-hidden="true">
                {Array.from({ length: stars }).map((_, idx) => (
                  <span key={idx} className="hub-star-pip" />
                ))}
              </div>

              <div className="hub-slab-art">
                <img src={getCardArtSrc(ace.id)} alt={ace.name} draggable={false} />
                <div className="hub-slab-sheen" aria-hidden="true" />
              </div>

              <div className="hub-slab-plate">
                <div className="hub-slab-effect">{formatHomeCardEffect(ace)}</div>
                {ace.kind === 'MONSTER' && (
                  <div className="hub-slab-stats">
                    <span>ATK <strong>{ace.attack}</strong></span>
                    <span className="hub-stat-sep">/</span>
                    <span>DEF <strong>{ace.defense}</strong></span>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="hub-deck-caption">
        <div className="hub-deck-eyebrow">
          {activeCustomDeck
            ? 'BỘ TỰ GHÉP · CUSTOM'
            : `BỘ BÀI CHỦ LỰC · ${preset.tag}`}
        </div>
        <div className="hub-deck-title-row">
          <h2 className="hub-deck-title db-title-clamp">{title}</h2>
          <span className="hub-deck-count">
            {mainCount} Main · {extraCount} Extra
          </span>
        </div>

        <div className="hub-deck-tabs" role="group" aria-label="Đổi nhanh bộ bài">
          {HOME_DECKS.map((opt) => {
            const isActive = !activeCustomDeck && opt.id === deckId;
            return (
              <button
                key={opt.id}
                type="button"
                className={`hub-deck-tab ${isActive ? 'is-active' : ''}`}
                aria-pressed={isActive}
                onClick={() => onSelectDeck(opt.id)}
              >
                {opt.name}
              </button>
            );
          })}
          <button type="button" className="hub-deck-tab hub-deck-inspect" onClick={onOpenDecks}>
            Soi bộ →
          </button>
        </div>
      </div>
    </section>
  );
}
