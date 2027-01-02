import type { CSSProperties } from 'react';
import { MatchRewardChip } from '../home/MatchRewardChip';

type Props = {
  win: boolean;
  reason: string;
  selfHp: number;
  oppHp: number;
  oppName: string;
  turns: number;
  onExit: () => void;
};

const SPARKS = Array.from({ length: 14 }, (_, i) => ({
  '--x': `${Math.round(Math.cos((i / 14) * Math.PI * 2) * (150 + (i % 3) * 50))}px`,
  '--y': `${Math.round(Math.sin((i / 14) * Math.PI * 2) * (90 + (i % 2) * 40))}px`,
  '--d': `${(i % 5) * 60}ms`,
}) as CSSProperties);

export function ResultScreen({ win, reason, selfHp, oppHp, oppName, turns, onExit }: Props) {
  return (
    <div className={`res ${win ? 'is-win' : 'is-loss'}`} role="dialog" aria-modal="true" aria-labelledby="res-title">
      <div className="res-panel">
        <div className="res-crest" aria-hidden="true">
          <svg viewBox="0 0 64 64">
            <path d="M32 3L58 18V46L32 61L6 46V18Z" />
            <path d={win ? 'M32 16l5 11 12 1-9 8 3 12-11-7-11 7 3-12-9-8 12-1z' : 'M22 20l10 12-6 6 8 12M42 20l-6 12 6 6'} />
          </svg>
          {win && SPARKS.map((style, i) => <i key={i} style={style} />)}
        </div>
        <h2 id="res-title">{win ? 'Chiến thắng' : 'Thất bại'}</h2>
        <p className="res-reason">{reason}</p>
        <div className="res-score">
          <div>
            <small>Bạn</small>
            <strong>{Math.max(0, selfHp)}</strong>
          </div>
          <span>Lượt {turns}</span>
          <div>
            <small>{oppName}</small>
            <strong>{Math.max(0, oppHp)}</strong>
          </div>
        </div>
        <MatchRewardChip />
        <button type="button" className="res-btn" onClick={onExit}>
          Về sảnh
        </button>
      </div>
    </div>
  );
}
