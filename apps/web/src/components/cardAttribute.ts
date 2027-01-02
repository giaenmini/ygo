import type { CardAttribute, CardDefinition } from '@card-game/game-core';

export type CardBadgeKey = CardAttribute | 'SPELL' | 'FIELD' | 'TRAP';
export type CardBadgeSize = 'xs' | 'sm' | 'md' | 'lg';

export type BadgeShape =
  | {
      tag: 'path';
      d: string;
      fill?: string;
      stroke?: string;
      strokeWidth?: number;
      strokeLinecap?: 'round';
      strokeLinejoin?: 'round';
      fillOpacity?: number;
      opacity?: number;
    }
  | {
      tag: 'circle';
      cx: number;
      cy: number;
      r: number;
      fill?: string;
      stroke?: string;
      strokeWidth?: number;
    }
  | {
      tag: 'polygon';
      points: string;
      fill?: string;
      stroke?: string;
      strokeWidth?: number;
      strokeLinejoin?: 'round';
      fillOpacity?: number;
    };

export interface CardBadgeMeta {
  key: CardBadgeKey;
  slug: string;
  label: string;
  title: string;
  shapes: readonly BadgeShape[];
}

const ATTRIBUTE_LABELS: Record<CardAttribute, string> = {
  LIGHT: 'Ánh Sáng',
  DARK: 'Bóng Tối',
  EARTH: 'Đất',
  WATER: 'Nước',
  FIRE: 'Lửa',
  WIND: 'Gió',
  DIVINE: 'Thần',
};

const BADGE_META: Record<CardBadgeKey, CardBadgeMeta> = {
  LIGHT: {
    key: 'LIGHT',
    slug: 'light',
    label: 'Ánh Sáng',
    title: 'Hệ Ánh Sáng',
    shapes: [
      { tag: 'circle', cx: 12, cy: 12, r: 4.1, fill: 'currentColor' },
      {
        tag: 'path',
        d: 'M12 2.6v2.7M12 18.7v2.7M2.6 12h2.7M18.7 12h2.7M5.35 5.35l1.9 1.9M16.75 16.75l1.9 1.9M18.65 5.35l-1.9 1.9M7.25 16.75l-1.9 1.9',
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: 2.1,
        strokeLinecap: 'round',
      },
    ],
  },
  DARK: {
    key: 'DARK',
    slug: 'dark',
    label: 'Bóng Tối',
    title: 'Hệ Bóng Tối',
    shapes: [
      {
        tag: 'path',
        d: 'M15.4 3.4a8.7 8.7 0 1 0 5.1 14.2A7 7 0 0 1 15.4 3.4z',
        fill: 'currentColor',
      },
      { tag: 'circle', cx: 16.9, cy: 7.7, r: 1.5, fill: 'currentColor' },
    ],
  },
  EARTH: {
    key: 'EARTH',
    slug: 'earth',
    label: 'Đất',
    title: 'Hệ Đất',
    shapes: [
      {
        tag: 'path',
        d: 'M2.9 18.4L9.2 7.2l3.3 5.4 2.3-3.5 6.3 9.3H2.9z',
        fill: 'currentColor',
      },
    ],
  },
  WATER: {
    key: 'WATER',
    slug: 'water',
    label: 'Nước',
    title: 'Hệ Nước',
    shapes: [
      {
        tag: 'path',
        d: 'M12 2.8c3.6 4.8 6.8 8.2 6.8 11.7a6.8 6.8 0 1 1-13.6 0C5.2 11 8.4 7.6 12 2.8z',
        fill: 'currentColor',
      },
      {
        tag: 'path',
        d: 'M9.5 14.3a2.8 2.8 0 0 0 2.6 2.5',
        fill: 'none',
        stroke: 'rgba(255,255,255,0.72)',
        strokeWidth: 1.6,
        strokeLinecap: 'round',
      },
    ],
  },
  FIRE: {
    key: 'FIRE',
    slug: 'fire',
    label: 'Lửa',
    title: 'Hệ Lửa',
    shapes: [
      {
        tag: 'path',
        d: 'M12.9 2.6c.4 3.4-1.5 4.8-1.5 7 0 1.2.9 2.1 2 2.1 1.6 0 2.5-1.5 2.1-3.3 2.1 1.7 3.5 4.1 3.5 6.8a7 7 0 0 1-14 0c0-3.2 2-5.9 4.4-8.2 1.2-1.1 2.7-2.6 3.5-4.4z',
        fill: 'currentColor',
      },
    ],
  },
  WIND: {
    key: 'WIND',
    slug: 'wind',
    label: 'Gió',
    title: 'Hệ Gió',
    shapes: [
      {
        tag: 'path',
        d: 'M3.5 9.2h11.2a2.4 2.4 0 1 0-2.3-3.1',
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: 2.2,
        strokeLinecap: 'round',
      },
      {
        tag: 'path',
        d: 'M3.5 13.8h14a2.4 2.4 0 1 1-2.3 3.1',
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: 2.2,
        strokeLinecap: 'round',
      },
      {
        tag: 'path',
        d: 'M5.5 18.2h4.8',
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: 2.2,
        strokeLinecap: 'round',
      },
    ],
  },
  DIVINE: {
    key: 'DIVINE',
    slug: 'divine',
    label: 'Thần',
    title: 'Hệ Thần',
    shapes: [
      {
        tag: 'path',
        d: 'M12 2.6l2.4 5.8 6.2.6-4.7 4.1 1.4 6.1L12 16l-5.3 3.2 1.4-6.1-4.7-4.1 6.2-.6L12 2.6z',
        fill: 'currentColor',
      },
    ],
  },
  SPELL: {
    key: 'SPELL',
    slug: 'spell',
    label: 'Bài Phép',
    title: 'Bài Phép',
    shapes: [
      {
        tag: 'path',
        d: 'M12 2l2.1 6.2L20 10.3l-5.9 2.1L12 18.6l-2.1-6.2L4 10.3l5.9-2.1L12 2zm5.6 12.2l1 2.8 2.8 1-2.8 1-1 2.8-1-2.8-2.8-1 2.8-1 1-2.8z',
        fill: 'currentColor',
      },
    ],
  },
  FIELD: {
    key: 'FIELD',
    slug: 'field',
    label: 'Phép Sân',
    title: 'Phép Sân',
    shapes: [
      {
        tag: 'circle',
        cx: 12,
        cy: 12,
        r: 7.8,
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: 2,
      },
      {
        tag: 'polygon',
        points: '12,5 15.6,12 12,19 8.4,12',
        fill: 'currentColor',
        fillOpacity: 0.4,
        stroke: 'currentColor',
        strokeWidth: 1.4,
        strokeLinejoin: 'round',
      },
    ],
  },
  TRAP: {
    key: 'TRAP',
    slug: 'trap',
    label: 'Bài Bẫy',
    title: 'Bài Bẫy',
    shapes: [
      {
        tag: 'path',
        d: 'M12 3c4.6 0 8.2 3.3 8.2 7.5 0 4.8-3.8 8.3-8.6 8.3-3.1 0-5.4-2.1-5.4-4.8 0-2.5 1.9-4.3 4.3-4.3 1.9 0 3.2 1.3 3.2 2.9 0 1.4-1 2.4-2.3 2.4',
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: 2.1,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
      },
    ],
  },
};

export function getCardAttributeLabel(attribute?: CardAttribute): string | null {
  if (!attribute) return null;
  return ATTRIBUTE_LABELS[attribute] ?? null;
}

export function resolveCardBadgeKey(def: CardDefinition): CardBadgeKey | null {
  if (def.kind === 'MONSTER') {
    if (def.attribute && def.attribute in BADGE_META) return def.attribute;
    return null;
  }
  if (def.kind === 'TRAP') return 'TRAP';
  if (def.kind === 'SPELL') return def.spellKind === 'FIELD' ? 'FIELD' : 'SPELL';
  return null;
}

export function getCardBadgeMeta(def: CardDefinition): CardBadgeMeta | null {
  const key = resolveCardBadgeKey(def);
  return key ? BADGE_META[key] : null;
}

export function createCardBadgeElement(
  def: CardDefinition,
  size: CardBadgeSize = 'sm'
): HTMLSpanElement | null {
  const meta = getCardBadgeMeta(def);
  if (!meta) return null;

  const span = document.createElement('span');
  span.className = 'cb-badge cb-' + size + ' cb-' + meta.slug;
  span.title = meta.title;
  span.setAttribute('aria-label', meta.title);
  span.setAttribute('role', 'img');

  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');

  for (const shape of meta.shapes) {
    const node = document.createElementNS(ns, shape.tag);
    if (shape.tag === 'path') {
      node.setAttribute('d', shape.d);
      if (shape.fill !== undefined) node.setAttribute('fill', shape.fill);
      if (shape.stroke !== undefined) node.setAttribute('stroke', shape.stroke);
      if (shape.strokeWidth !== undefined) node.setAttribute('stroke-width', String(shape.strokeWidth));
      if (shape.strokeLinecap !== undefined) node.setAttribute('stroke-linecap', shape.strokeLinecap);
      if (shape.strokeLinejoin !== undefined) node.setAttribute('stroke-linejoin', shape.strokeLinejoin);
      if (shape.fillOpacity !== undefined) node.setAttribute('fill-opacity', String(shape.fillOpacity));
      if (shape.opacity !== undefined) node.setAttribute('opacity', String(shape.opacity));
    } else if (shape.tag === 'circle') {
      node.setAttribute('cx', String(shape.cx));
      node.setAttribute('cy', String(shape.cy));
      node.setAttribute('r', String(shape.r));
      if (shape.fill !== undefined) node.setAttribute('fill', shape.fill);
      if (shape.stroke !== undefined) node.setAttribute('stroke', shape.stroke);
      if (shape.strokeWidth !== undefined) node.setAttribute('stroke-width', String(shape.strokeWidth));
    } else {
      node.setAttribute('points', shape.points);
      if (shape.fill !== undefined) node.setAttribute('fill', shape.fill);
      if (shape.stroke !== undefined) node.setAttribute('stroke', shape.stroke);
      if (shape.strokeWidth !== undefined) node.setAttribute('stroke-width', String(shape.strokeWidth));
      if (shape.strokeLinejoin !== undefined) node.setAttribute('stroke-linejoin', shape.strokeLinejoin);
      if (shape.fillOpacity !== undefined) node.setAttribute('fill-opacity', String(shape.fillOpacity));
    }
    svg.appendChild(node);
  }

  span.appendChild(svg);
  return span;
}
