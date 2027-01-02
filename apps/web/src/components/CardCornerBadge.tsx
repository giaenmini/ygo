import { getCardBadgeMeta } from './cardAttribute';
import type { CardBadgeSize } from './cardAttribute';
import type { CardDefinition } from '@card-game/game-core';
import './cardAttribute.css';

export function CardCornerBadge({
  def,
  size = 'sm',
}: {
  def: CardDefinition;
  size?: CardBadgeSize;
}) {
  const meta = getCardBadgeMeta(def);
  if (!meta) return null;

  return (
    <span
      className={'cb-badge cb-' + size + ' cb-' + meta.slug}
      title={meta.title}
      aria-label={meta.title}
      role="img"
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">
        {meta.shapes.map((shape, idx) => {
          if (shape.tag === 'path') {
            return (
              <path
                key={idx}
                d={shape.d}
                fill={shape.fill}
                stroke={shape.stroke}
                strokeWidth={shape.strokeWidth}
                strokeLinecap={shape.strokeLinecap}
                strokeLinejoin={shape.strokeLinejoin}
                fillOpacity={shape.fillOpacity}
                opacity={shape.opacity}
              />
            );
          }
          if (shape.tag === 'circle') {
            return (
              <circle
                key={idx}
                cx={shape.cx}
                cy={shape.cy}
                r={shape.r}
                fill={shape.fill}
                stroke={shape.stroke}
                strokeWidth={shape.strokeWidth}
              />
            );
          }
          return (
            <polygon
              key={idx}
              points={shape.points}
              fill={shape.fill}
              stroke={shape.stroke}
              strokeWidth={shape.strokeWidth}
              strokeLinejoin={shape.strokeLinejoin}
              fillOpacity={shape.fillOpacity}
            />
          );
        })}
      </svg>
    </span>
  );
}
