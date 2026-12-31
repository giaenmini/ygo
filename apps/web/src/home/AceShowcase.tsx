import { useMemo, useState } from 'react';
import { STARTER_CARDS } from '@card-game/game-core';
import type { CardDefinition } from '@card-game/game-core';
import type { DeckPreset } from '@card-game/protocol';
import { resolveCustomAceId } from './customDecks';
import type { CustomDeck } from './customDecks';
import { getCardArtSrc, getCardLevelLabel, getDeckInfo } from './homeData';

const HERO_SPRITE_SRC: string | null = '/images/hero-duelist.png';

interface AceShowcaseProps {
  deckId: DeckPreset;
  activeCustomDeck: CustomDeck | null;
}

function pickFlankingCards(
  aceId: string,
  mainIds: readonly string[],
  extraIds: readonly string[]
): { left: CardDefinition | null; right: CardDefinition | null } {
  const seen = new Set<string>([aceId]);
  const pool: CardDefinition[] = [];

  for (const id of [...extraIds, ...mainIds]) {
    if (seen.has(id)) continue;
    const def = STARTER_CARDS[id];
    if (!def) continue;
    seen.add(id);
    pool.push(def);
    if (pool.length >= 2) break;
  }

  return {
    left: pool[0] ?? null,
    right: pool[1] ?? pool[0] ?? null,
  };
}

const HERO_LINES = [
  'Sẵn sàng chưa? Bộ bài đang đợi bạn.',
  'Một lá rút đúng lúc có thể lật cả trận.',
  'Thử bộ bài mới với Bot trước nhé.',
  'Chào mừng trở lại đấu trường.',
];

function HeroSprite({ src }: { src: string }) {
  const [line, setLine] = useState(3);
  return (
    <button type="button" className="gh-hero-talk" onClick={() => setLine((n) => (n + 1) % HERO_LINES.length)}>
      <img src={src} alt="Nhân vật dẫn đường" className="gh-hero-sprite" draggable={false} />
      <span key={line} className="gh-hero-bubble">{HERO_LINES[line]}</span>
    </button>
  );
}

export function AceHeroBackdrop({ deckId, activeCustomDeck }: AceShowcaseProps) {
  const preset = getDeckInfo(deckId);
  const aceId = activeCustomDeck ? resolveCustomAceId(activeCustomDeck) : preset.aceId;
  const ace = STARTER_CARDS[aceId] ?? null;
  const mainIds = activeCustomDeck ? activeCustomDeck.mainIds : preset.mainIds;
  const extraIds = activeCustomDeck ? activeCustomDeck.extraIds : preset.extraIds;

  const wings = useMemo(
    () => pickFlankingCards(aceId, mainIds, extraIds),
    [aceId, mainIds, extraIds]
  );

  return (
    <div className="gh-stage-zone">
      <div className="gh-pedestal-stage">
        <div className="gh-summon-beam" />
        <svg className="gh-summon-ring" viewBox="0 0 360 360">
          <circle cx="180" cy="180" r="168" fill="none" stroke="currentColor" strokeWidth="2.4" strokeDasharray="16 10" />
          <circle cx="180" cy="180" r="142" fill="none" stroke="currentColor" strokeWidth="1.8" />
          <circle cx="180" cy="180" r="106" fill="none" stroke="currentColor" strokeWidth="1.4" strokeDasharray="6 8" />
          <polygon points="180,24 315,258 45,258" fill="none" stroke="currentColor" strokeWidth="1.2" opacity="0.7" />
          <polygon points="180,336 315,102 45,102" fill="none" stroke="currentColor" strokeWidth="1.2" opacity="0.7" />
        </svg>

        {HERO_SPRITE_SRC ? (
          <HeroSprite src={HERO_SPRITE_SRC} />
        ) : (
          ace && (
            <div key={ace.id} className="gh-summon-group">
              {wings.left && (
                <div className="gh-wing-card gh-wing-left">
                  <img src={getCardArtSrc(wings.left.id)} alt="" draggable={false} />
                </div>
              )}
              {wings.right && (
                <div className="gh-wing-card gh-wing-right">
                  <img src={getCardArtSrc(wings.right.id)} alt="" draggable={false} />
                </div>
              )}
              <div className="gh-ace-frame">
                <span className="gh-ace-corner gh-ac-tl" />
                <span className="gh-ace-corner gh-ac-tr" />
                <span className="gh-ace-corner gh-ac-bl" />
                <span className="gh-ace-corner gh-ac-br" />
                <img src={getCardArtSrc(ace.id)} alt="" draggable={false} />
              </div>
            </div>
          )
        )}
      </div>
    </div>
  );
}

export function HeroNameplate({ deckId, activeCustomDeck }: AceShowcaseProps) {
  const preset = getDeckInfo(deckId);
  const aceId = activeCustomDeck ? resolveCustomAceId(activeCustomDeck) : preset.aceId;
  const ace = STARTER_CARDS[aceId] ?? null;
  if (!ace) return null;

  return (
    <div className="gh-hero-plate">
      <span className="gh-hero-name">{ace.name}</span>
      <div className="gh-hero-stats">
        <span>{getCardLevelLabel(ace)}</span>
        {ace.kind === 'MONSTER' && (
          <>
            <span>|</span>
            <span>ATK {ace.attack} / DEF {ace.defense}</span>
          </>
        )}
      </div>
    </div>
  );
}